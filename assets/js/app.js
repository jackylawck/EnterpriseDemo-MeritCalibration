(() => {
  "use strict";

  const DATA = window.MERIT_DATA;
  const ENGINE = window.MERIT_ENGINE;
  if (!DATA || !ENGINE) {
    return;
  }

  const POLICY = DATA.policy;
  const EMPLOYEES = DATA.employees;
  const ORG_CODES = ["A", "B", "C", "D", "E", "F"];
  const RATING_CODES = POLICY.ratingScale.map((r) => r.code);
  const ALLOWED_LANGS = new Set(["zh", "en"]);
  const ALLOWED_CASES = new Set(["s1", "s2", "s3", "s4", "s5"]);

  const params = new URLSearchParams(window.location.search);
  const initialLang = params.get("lang");
  const initialCase = params.get("case");

  // Ephemeral in-memory state only (zero cookies, zero localStorage, zero network egress)
  const state = {
    lang: ALLOWED_LANGS.has(initialLang) ? initialLang : "zh",
    scenario: ALLOWED_CASES.has(initialCase) ? initialCase : "s1",
    deptOrgRatings: {},
    employeeRatings: {},
    specialOverrides: {},
    deptFilter: "ALL",
    latestResult: null
  };

  const el = {
    toggle: document.getElementById("langToggle"),
    metaDesc: document.querySelector('meta[name="description"]'),
    scenarioBtns: Array.from(document.querySelectorAll(".scenario-btn")),
    orgBtnGroup: document.getElementById("orgBtnGroup"),
    simPayroll: document.getElementById("simPayroll"),
    simMonthlyInc: document.getElementById("simMonthlyInc"),
    simAnnualInc: document.getElementById("simAnnualInc"),
    simCeiling: document.getElementById("simCeiling"),
    simUsageText: document.getElementById("simUsageText"),
    simUsageFill: document.getElementById("simUsageFill"),
    simEffStep: document.getElementById("simEffStep"),
    simNomStep: document.getElementById("simNomStep"),
    simBaselineStep: document.getElementById("simBaselineStep"),
    simNeutralStatus: document.getElementById("simNeutralStatus"),
    simPoolSum: document.getElementById("simPoolSum"),
    simPoolNote: document.getElementById("simPoolNote"),
    simTriggers: document.getElementById("simTriggers"),
    simDistChips: document.getElementById("simDistChips"),
    simPlain: document.getElementById("simPlain"),
    simTech: document.getElementById("simTech"),
    btnReset: document.getElementById("btnReset"),
    deptTableBody: document.getElementById("deptTableBody"),
    deptFilter: document.getElementById("deptFilter"),
    empTableBody: document.getElementById("empTableBody"),
    customN: document.getElementById("customN"),
    customSal: document.getElementById("customSal"),
    customOrg: document.getElementById("customOrg"),
    customCap: document.getElementById("customCap"),
    customOutput: document.getElementById("customOutput"),
    btnExportCsv: document.getElementById("btnExportCsv")
  };

  function fmtHKD(amount) {
    const n = Math.round(Number(amount) || 0);
    return `HK$${n.toLocaleString("en-US")}`;
  }

  function fmtPct(ratio) {
    return `${(Number(ratio) * 100).toFixed(2)}%`;
  }

  function clearNode(node) {
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function createEl(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function setPill(node, text, tone) {
    node.textContent = text;
    const toneClass =
      tone === "ok" ? "pill-ok" : tone === "warn" ? "pill-warn" : tone === "fail" ? "pill-fail" : "pill-neutral";
    node.className = `pill ${toneClass}`;
  }

  function syncUrlState() {
    if (!window.history || typeof window.history.replaceState !== "function") {
      return;
    }
    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.set("lang", state.lang);
    nextUrl.searchParams.set("case", state.scenario);
    window.history.replaceState(null, "", nextUrl.toString());
  }

  function loadScenario(scenarioKey) {
    const key = ALLOWED_CASES.has(scenarioKey) ? scenarioKey : "s1";
    const sc = DATA.scenarios[key];
    state.scenario = key;
    state.deptOrgRatings = { ...sc.deptOrgRatings };
    state.employeeRatings = {};
    for (const emp of EMPLOYEES) {
      state.employeeRatings[emp.id] = sc.employeeRatings[emp.id] || POLICY.baselineDefaults.indRating;
    }
    state.specialOverrides = {};
    renderAll();
  }

  function setAllDeptOrg(orgCode) {
    for (const d of POLICY.departments) {
      state.deptOrgRatings[d.dept] = orgCode;
    }
    renderAll();
  }

  function renderDeptFilterOptions() {
    const dict = DATA.i18n[state.lang];
    const currentVal = state.deptFilter;
    clearNode(el.deptFilter);

    const optAll = createEl("option", "", dict.allDeptsOpt);
    optAll.value = "ALL";
    el.deptFilter.appendChild(optAll);

    for (const d of POLICY.departments) {
      const dName = state.lang === "en" ? d.nameEn : d.nameZh;
      const opt = createEl("option", "", `${d.dept} · ${dName} (${d.headcount})`);
      opt.value = d.dept;
      el.deptFilter.appendChild(opt);
    }
    el.deptFilter.value = currentVal;
  }

  function renderOrgButtons() {
    clearNode(el.orgBtnGroup);
    const uniqueOrgs = new Set(Object.values(state.deptOrgRatings));
    const uniformOrg = uniqueOrgs.size === 1 ? [...uniqueOrgs][0] : null;

    for (const code of ORG_CODES) {
      const poolPt = POLICY.groupPoolCapPoints[code];
      const label = state.lang === "en" ? `Org ${code} (+${poolPt}Pt)` : `Org ${code} (池+${poolPt}Pt)`;
      const btn = createEl("button", `org-btn${uniformOrg === code ? " active" : ""}`, label);
      btn.type = "button";
      btn.setAttribute("aria-pressed", String(uniformOrg === code));
      btn.addEventListener("click", () => setAllDeptOrg(code));
      el.orgBtnGroup.appendChild(btn);
    }
  }

  function renderDashboard(res) {
    const dict = DATA.i18n[state.lang];
    const sc = DATA.scenarios[state.scenario][state.lang];

    el.simPayroll.textContent = fmtHKD(res.totalCurrentPayroll);
    el.simMonthlyInc.textContent = `${fmtHKD(res.totalMonthlyIncrement)} (${fmtPct(res.actualIncrementPct)})`;
    el.simAnnualInc.textContent = fmtHKD(res.totalAnnualIncrement);

    const ceilLabel = res.budgetWithinCeiling
      ? `${fmtHKD(res.budgetCeiling)} (${dict.ceilingBuf} ${fmtHKD(res.budgetBuffer)})`
      : `${fmtHKD(res.budgetCeiling)} (${dict.ceilingOver} ${fmtHKD(Math.abs(res.budgetBuffer))})`;
    setPill(el.simCeiling, ceilLabel, res.budgetWithinCeiling ? "ok" : "fail");

    // Discrete CSP-safe progress bar width class (zero inline style writes)
    const rawPct = res.budgetCeiling > 0 ? (res.totalMonthlyIncrement / res.budgetCeiling) * 100 : 0;
    const clampedPct = Math.min(100, Math.max(0, rawPct));
    const bucket = Math.round(clampedPct / 5) * 5;
    el.simUsageText.textContent = `${rawPct.toFixed(1)}%`;
    el.simUsageFill.className = `progress-fill pct-${bucket}${res.budgetWithinCeiling ? "" : " over"}`;

    el.simEffStep.textContent = `${res.effectiveAvgStep.toFixed(2)} Pt`;
    el.simNomStep.textContent = `${res.nominalAvgStep.toFixed(2)} Pt`;
    el.simBaselineStep.textContent = `${res.weightedBaselineStep.toFixed(2)} Pt`;
    setPill(
      el.simNeutralStatus,
      res.budgetNeutral.compliant ? dict.neutralPass : dict.neutralWarn,
      res.budgetNeutral.compliant ? "ok" : "warn"
    );

    el.simPoolSum.textContent = fmtHKD(res.totalPoolCapSum);
    el.simPoolNote.textContent = res.poolExceedsBudgetCeiling ? dict.poolNoteOver : dict.poolNoteWithin;

    // Guardrail trigger feed
    clearNode(el.simTriggers);
    if (res.allTriggers.length === 0) {
      el.simTriggers.appendChild(createEl("li", "trigger-item ok", dict.allGuardrailsPass));
    } else {
      for (const trg of res.allTriggers) {
        const li = createEl("li", `trigger-item ${trg.severity}`);
        const title = state.lang === "en" ? `[${trg.ruleEn}] ` : `【${trg.ruleZh}】`;
        const detail = state.lang === "en" ? trg.detailEn : trg.detailZh;
        li.appendChild(createEl("strong", "", title));
        li.appendChild(document.createTextNode(detail));
        el.simTriggers.appendChild(li);
      }
    }

    // Company distribution chips
    clearNode(el.simDistChips);
    const dc = res.distributionChecks;
    const chipSpecs = [
      { text: `A: ${dc.A.count} (≤${dc.A.maxAllowed})`, status: dc.A.status },
      { text: `B: ${dc.B.count} (≤${dc.B.maxAllowed})`, status: dc.B.status },
      { text: `C: ${dc.C.count} (${(dc.C.share * 100).toFixed(0)}%)`, status: dc.C.status },
      { text: `D: ${dc.D.count} (≤${dc.D.maxAllowed})`, status: dc.D.status },
      { text: `E+F: ${dc.EF.count} (≤${dc.EF.maxAllowed})`, status: dc.EF.status }
    ];
    for (const ch of chipSpecs) {
      el.simDistChips.appendChild(createEl("span", `dist-chip ${ch.status}`, ch.text));
    }

    el.simPlain.textContent = sc.plain;
    el.simTech.textContent = sc.tech;

    el.scenarioBtns.forEach((btn) => {
      const isActive = btn.getAttribute("data-scenario") === state.scenario;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-pressed", String(isActive));
    });
  }

  function renderDeptTable(res) {
    const dict = DATA.i18n[state.lang];
    clearNode(el.deptTableBody);

    for (const d of res.departmentResults) {
      const tr = document.createElement("tr");
      const dLabel = state.lang === "en" ? `${d.dept} · ${d.nameEn}` : `${d.dept} · ${d.nameZh}`;
      tr.appendChild(createEl("td", "", dLabel));
      tr.appendChild(createEl("td", "center", String(d.headcount)));
      tr.appendChild(createEl("td", "", state.lang === "en" ? d.tier.labelEn : d.tier.labelZh));

      const tdOrg = createEl("td", "center");
      const sel = createEl("select", "cell-select");
      sel.setAttribute("aria-label", `${d.dept} Org Rating`);
      for (const code of ORG_CODES) {
        const opt = createEl("option", "", code);
        opt.value = code;
        if (code === d.orgRating) opt.selected = true;
        sel.appendChild(opt);
      }
      sel.addEventListener("change", (ev) => {
        state.deptOrgRatings[d.dept] = ev.target.value;
        renderAll();
      });
      tdOrg.appendChild(sel);
      tr.appendChild(tdOrg);

      tr.appendChild(createEl("td", "num", fmtHKD(d.poolCap)));
      tr.appendChild(createEl("td", "num", fmtHKD(d.actualSpend)));

      const abRule =
        d.tier.tierKey === "tier1"
          ? `A≤${d.tier.aMaxCount} / B≤${d.tier.bMaxCount}`
          : d.tier.tierKey === "tier2"
            ? dict.ruleTier2
            : dict.ruleExempt;
      tr.appendChild(createEl("td", "center", abRule));
      tr.appendChild(createEl("td", "center", `${d.counts.A} / ${d.counts.B}`));

      const tdStatus = document.createElement("td");
      const pill = document.createElement("span");
      setPill(pill, state.lang === "en" ? d.statusTextEn : d.statusTextZh, d.statusType);
      tdStatus.appendChild(pill);
      tr.appendChild(tdStatus);

      el.deptTableBody.appendChild(tr);
    }
  }

  function renderEmpTable(res) {
    clearNode(el.empTableBody);
    const rows =
      state.deptFilter === "ALL"
        ? res.employeeResults
        : res.employeeResults.filter((e) => e.dept === state.deptFilter);

    const ratingLabels = Object.fromEntries(
      POLICY.ratingScale.map((r) => [r.code, state.lang === "en" ? r.labelEn : r.labelZh])
    );

    for (const e of rows) {
      const tr = document.createElement("tr");
      tr.appendChild(createEl("td", "", e.id));
      tr.appendChild(createEl("td", "", state.lang === "en" ? e.enName : `${e.zhName} (${e.enName})`));
      tr.appendChild(createEl("td", "", e.dept));
      tr.appendChild(createEl("td", "center", `${e.rank} / ${e.origPoint ?? "-"}`));
      tr.appendChild(createEl("td", "num", fmtHKD(e.currentSalary)));

      const tdInd = createEl("td", "center");
      const selInd = createEl("select", "cell-select");
      selInd.setAttribute("aria-label", `${e.id} Rating`);
      for (const code of RATING_CODES) {
        const opt = createEl("option", "", ratingLabels[code]);
        opt.value = code;
        if (code === e.indRating) opt.selected = true;
        selInd.appendChild(opt);
      }
      selInd.addEventListener("change", (ev) => {
        state.employeeRatings[e.id] = ev.target.value;
        renderAll();
      });
      tdInd.appendChild(selInd);
      tr.appendChild(tdInd);

      const tdOvr = createEl("td", "center");
      const inp = createEl("input", "cell-input");
      inp.type = "number";
      inp.min = "0";
      inp.max = "10";
      inp.step = "1";
      inp.placeholder = "-";
      inp.setAttribute("aria-label", `${e.id} Override`);
      if (Object.prototype.hasOwnProperty.call(state.specialOverrides, e.id)) {
        inp.value = String(state.specialOverrides[e.id]);
      }
      inp.addEventListener("change", (ev) => {
        const raw = ev.target.value.trim();
        if (raw === "") {
          delete state.specialOverrides[e.id];
        } else {
          state.specialOverrides[e.id] = Number(raw);
        }
        renderAll();
      });
      tdOvr.appendChild(inp);
      tr.appendChild(tdOvr);

      tr.appendChild(createEl("td", "center", `${e.nominalStep} / ${e.effectiveStep}`));
      tr.appendChild(createEl("td", "num", `${fmtHKD(e.newSalary)} (+${fmtHKD(e.monthlyIncrement)})`));

      const tdAlert = document.createElement("td");
      const pill = document.createElement("span");
      setPill(pill, state.lang === "en" ? e.alertEn : e.alertZh, e.alertSeverity);
      tdAlert.appendChild(pill);
      tr.appendChild(tdAlert);

      el.empTableBody.appendChild(tr);
    }
  }

  function renderCustomEstimator() {
    const n = Math.max(1, Number(el.customN.value) || 1);
    const avgSal = Math.max(1000, Number(el.customSal.value) || 25000);
    const org = el.customOrg.value || "C";
    const capPct = Math.max(0, Number(el.customCap.value) || 0) / 100;

    const tier = ENGINE.evaluateTier(n, POLICY);
    const totalPayroll = n * avgSal;
    const monthlyCeiling = ENGINE.excelRoundUpTen(totalPayroll * capPct);
    const baselineStep = ENGINE.getBaselineWeightedStep(org, POLICY);
    const stepPct = POLICY.baselineDefaults.stepIncrementPct;
    const expectedPct = ((1 + stepPct) ** baselineStep) - 1;
    const expectedSpend = ENGINE.excelRoundUpTen(totalPayroll * expectedPct);

    clearNode(el.customOutput);
    const p1 = document.createElement("p");
    const p2 = document.createElement("p");

    if (state.lang === "en") {
      p1.appendChild(createEl("strong", "", `Applicable Governance Tier: ${tier.labelEn} — `));
      const detail =
        tier.tierKey === "tier1"
          ? `Suggested caps: A ≤ ${tier.aMaxCount}, B ≤ ${tier.bMaxCount}, E+F ≤ ${tier.efMaxCount}.`
          : tier.tierKey === "tier2"
            ? `Fixed B-grade cap = ${tier.bMaxCount}; route any A-grade candidate into a 15–20 person cross-team calibration pool.`
            : "Percentage caps exempted; written evidence and skip-level review required for A/B/E/F ratings.";
      p1.appendChild(document.createTextNode(detail));
      p2.textContent = `Est. Monthly Payroll: ${fmtHKD(totalPayroll)} | Target ${(capPct * 100).toFixed(1)}% Monthly Cap: ${fmtHKD(monthlyCeiling)} | Expected Spend under Org ${org} (Weighted Avg ${baselineStep.toFixed(2)} Pt ≈ ${(expectedPct * 100).toFixed(2)}%): ~${fmtHKD(expectedSpend)}/mo (~${fmtHKD(expectedSpend * 12)}/yr).`;
    } else {
      p1.appendChild(createEl("strong", "", `適用小樣本治理分級：${tier.labelZh} — `));
      const detail =
        tier.tierKey === "tier1"
          ? `建議上限：A 級 ≤ ${tier.aMaxCount} 人、B 級 ≤ ${tier.bMaxCount} 人、E+F 合計 ≤ ${tier.efMaxCount} 人。`
          : tier.tierKey === "tier2"
            ? `組內 B 級固定上限 ${tier.bMaxCount} 人；A 級不設獨立配額，須併入 15–20 人跨組校準池競爭。`
            : "豁免百分比限制，完全按客觀分數定級；評為 A/B/E/F 須附實證並經隔級審批。";
      p1.appendChild(document.createTextNode(detail));
      p2.textContent = `估算現時月薪總額：${fmtHKD(totalPayroll)} ｜ 目標 ${(capPct * 100).toFixed(1)}% 月度天花板：${fmtHKD(monthlyCeiling)} ｜ 在 Org ${org} 標準分佈（加權均跳 ${baselineStep.toFixed(2)} Pt ≈ ${(expectedPct * 100).toFixed(2)}%）下，預計月增約 ${fmtHKD(expectedSpend)}（年增約 ${fmtHKD(expectedSpend * 12)}）。`;
    }

    el.customOutput.appendChild(p1);
    el.customOutput.appendChild(p2);
  }

  function renderLanguage() {
    const dict = DATA.i18n[state.lang];
    document.documentElement.lang = state.lang === "zh" ? "zh-HK" : "en";
    document.title = dict.pageTitle;
    if (el.metaDesc) {
      el.metaDesc.setAttribute("content", dict.pageDesc);
    }
    el.toggle.textContent = dict.toggleBtn;

    document.querySelectorAll("[data-i18n]").forEach((node) => {
      const key = node.getAttribute("data-i18n");
      if (Object.prototype.hasOwnProperty.call(dict, key)) {
        node.textContent = dict[key];
      }
    });

    renderDeptFilterOptions();
    renderAll();
    renderCustomEstimator();
  }

  function renderAll() {
    state.latestResult = ENGINE.evaluateCompany(
      EMPLOYEES,
      state.deptOrgRatings,
      state.employeeRatings,
      POLICY,
      state.specialOverrides
    );
    renderOrgButtons();
    renderDashboard(state.latestResult);
    renderDeptTable(state.latestResult);
    renderEmpTable(state.latestResult);
  }

  // Event listeners
  el.toggle.addEventListener("click", () => {
    state.lang = state.lang === "zh" ? "en" : "zh";
    renderLanguage();
    syncUrlState();
  });

  el.scenarioBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.getAttribute("data-scenario");
      if (ALLOWED_CASES.has(next)) {
        loadScenario(next);
        syncUrlState();
      }
    });
  });

  el.btnReset.addEventListener("click", () => {
    state.deptFilter = "ALL";
    el.deptFilter.value = "ALL";
    loadScenario("s1");
    syncUrlState();
  });

  el.deptFilter.addEventListener("change", (ev) => {
    state.deptFilter = ev.target.value;
    renderAll();
  });

  [el.customN, el.customSal, el.customOrg, el.customCap].forEach((inputEl) => {
    inputEl.addEventListener("input", renderCustomEstimator);
    inputEl.addEventListener("change", renderCustomEstimator);
  });

  el.btnExportCsv.addEventListener("click", () => {
    if (!state.latestResult) return;
    const csvContent = ENGINE.buildCsvExport(state.latestResult.employeeResults, state.lang);
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Demo-Form-MC01_${state.scenario}_${state.lang}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  });

  // Boot
  loadScenario(state.scenario);
  renderLanguage();
})();
