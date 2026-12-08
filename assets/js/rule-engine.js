(() => {
  "use strict";

  const CSV_DANGEROUS_PREFIXES = ["=", "+", "-", "@", "\t", "\r"];

  /**
   * Exact Excel ROUND(value, ndigits) semantics (half away from zero).
   */
  function excelRound(value, ndigits = 0) {
    const num = Number(value);
    if (!Number.isFinite(num)) return 0;
    const sign = num < 0 ? -1 : 1;
    const abs = Math.abs(num);
    if (ndigits >= 0) {
      const factor = 10 ** ndigits;
      const scaled = Number.parseFloat((abs * factor).toPrecision(12));
      return (sign * Math.floor(scaled + 0.5)) / factor;
    }
    const factor = 10 ** (-ndigits);
    const scaled = Number.parseFloat((abs / factor).toPrecision(12));
    return sign * Math.floor(scaled + 0.5) * factor;
  }

  /**
   * Exact Excel ROUNDUP(value, -1) semantics with float-noise epsilon guard.
   */
  function excelRoundUpTen(value, epsilon = 1e-9) {
    const num = Number(value);
    if (!Number.isFinite(num) || num <= 0) return 0;
    return Math.ceil((num - epsilon) / 10) * 10;
  }

  /**
   * Resolve group pool cap points (supports both flat number and { points } object).
   */
  function getPoolCapPoints(orgRating, policy) {
    const entry = policy.groupPoolCapPoints && policy.groupPoolCapPoints[orgRating];
    if (typeof entry === "number") return entry;
    if (entry && typeof entry.points === "number") return entry.points;
    return 0;
  }

  /**
   * Build illustrative Salary Point Table (Point 1..N) from SSOT policy.
   */
  function buildSalaryPointTable(policy) {
    const { basePointSalaryHKD, stepIncrementPct, totalSalaryPoints } = policy.baselineDefaults;
    const table = new Map();
    for (let pt = 1; pt <= totalSalaryPoints; pt += 1) {
      table.set(pt, excelRound(basePointSalaryHKD * ((1 + stepIncrementPct) ** (pt - 1)), -1));
    }
    return table;
  }

  /**
   * Evaluate 3-Tier Small-Sample Governance rules from headcount N.
   */
  function evaluateTier(headcount, policy) {
    const n = Number(headcount);
    const { tier1, tier2, tier3 } = policy.smallSampleGovernance;
    if (n >= tier1.minSize) {
      return {
        tierKey: "tier1",
        code: "Tier 1",
        labelZh: `Tier 1 (N≥${tier1.minSize} 標準比例)`,
        labelEn: `Tier 1 (N≥${tier1.minSize} Standard %)`,
        aMaxCount: excelRound(n * tier1.aMaxPct, 0),
        bMaxCount: excelRound(n * tier1.bMaxPct, 0),
        efMaxCount: excelRound(n * tier1.efMaxPct, 0),
        pctExempt: false,
        aPoolRouting: false,
        substantiationRequired: [...tier1.substantiationRequired]
      };
    }
    if (n >= tier2.minSize && n <= tier2.maxSize) {
      return {
        tierKey: "tier2",
        code: "Tier 2",
        labelZh: `Tier 2 (${tier2.minSize}–${tier2.maxSize}人小組)`,
        labelEn: `Tier 2 (${tier2.minSize}–${tier2.maxSize} Team)`,
        aMaxCount: tier2.aMaxInTeam,
        bMaxCount: tier2.bMaxInTeam,
        efMaxCount: null,
        pctExempt: false,
        aPoolRouting: Boolean(tier2.aPoolRouting),
        substantiationRequired: [...tier2.substantiationRequired]
      };
    }
    return {
      tierKey: "tier3",
      code: "Tier 3",
      labelZh: `Tier 3 (N≤${tier3.maxSize}微型組)`,
      labelEn: `Tier 3 (N≤${tier3.maxSize} Micro)`,
      aMaxCount: null,
      bMaxCount: null,
      efMaxCount: null,
      pctExempt: Boolean(tier3.pctExempt),
      aPoolRouting: false,
      substantiationRequired: [...tier3.substantiationRequired]
    };
  }

  /**
   * Lookup 2D Merit Matrix nominal step points (with optional executive override).
   */
  function applyMeritMatrix(orgRating, indRating, policy, specialOverride = null) {
    if (
      specialOverride !== null &&
      specialOverride !== undefined &&
      specialOverride !== "" &&
      Number.isFinite(Number(specialOverride))
    ) {
      return Number(specialOverride);
    }
    if (!orgRating || !indRating) return 0;
    const row = policy.meritMatrix[indRating];
    if (!row || typeof row[orgRating] !== "number") return 0;
    return row[orgRating];
  }

  /**
   * Enforce Rank Top Point Cap (Pay Cap / Red-Circle protection).
   */
  function applyRankCap(origPoint, nominalStep, rankCode, policy) {
    const rankObj = policy.ranks.find((r) => r.rank === rankCode);
    const maxPoint = rankObj ? rankObj.maxPoint : policy.baselineDefaults.totalSalaryPoints;

    if (
      origPoint === null ||
      origPoint === undefined ||
      origPoint === "-" ||
      !Number.isFinite(Number(origPoint))
    ) {
      return {
        maxPoint,
        newPoint: null,
        effectiveStep: nominalStep,
        cappedOverflowPoints: 0,
        isCapped: false
      };
    }

    const basePt = Number(origPoint);
    const uncappedPt = basePt + nominalStep;
    const newPoint = Math.min(maxPoint, uncappedPt);
    const effectiveStep = newPoint - basePt;
    const cappedOverflowPoints = Math.max(0, uncappedPt - maxPoint);

    return {
      maxPoint,
      newPoint,
      effectiveStep,
      cappedOverflowPoints,
      isCapped: cappedOverflowPoints > 0
    };
  }

  /**
   * Compute a single employee's merit increment, pool allowance, and row-level prompt.
   */
  function calculateEmployeeMerit(emp, orgRating, indRating, deptHeadcount, policy, salaryTable, specialOverride = null) {
    const stepPct = policy.baselineDefaults.stepIncrementPct;
    const nominalStep = applyMeritMatrix(orgRating, indRating, policy, specialOverride);
    const capResult = applyRankCap(emp.origPoint, nominalStep, emp.rank, policy);

    let newSalary = emp.currentSalary;
    if (nominalStep !== 0) {
      if (capResult.newPoint !== null) {
        newSalary = salaryTable.get(capResult.newPoint) ?? emp.currentSalary;
      } else {
        // Ungraded geometric fallback with exact Excel ROUND(..., -1)
        newSalary = excelRound(emp.currentSalary * ((1 + stepPct) ** nominalStep), -1);
      }
    }
    const monthlyIncrement = newSalary - emp.currentSalary;
    const incrementPct = emp.currentSalary > 0 ? monthlyIncrement / emp.currentSalary : 0;

    // Individual theoretical group pool allowance
    const poolPoints = getPoolCapPoints(orgRating, policy);
    let poolAllowance = 0;
    if (poolPoints > 0) {
      if (emp.origPoint !== null && emp.origPoint !== undefined && emp.origPoint !== "-") {
        const poolPt = Math.min(capResult.maxPoint, Number(emp.origPoint) + poolPoints);
        const poolSal = salaryTable.get(poolPt) ?? emp.currentSalary;
        poolAllowance = poolSal - emp.currentSalary;
      } else {
        poolAllowance = excelRound(emp.currentSalary * ((1 + stepPct) ** poolPoints), -1) - emp.currentSalary;
      }
    }

    const tier = evaluateTier(deptHeadcount, policy);
    let alertZh = "正常";
    let alertEn = "Normal";
    let alertSeverity = "ok";

    if (capResult.isCapped) {
      alertZh = `已達Rank頂點(超出${capResult.cappedOverflowPoints}Pt建議轉獎金)`;
      alertEn = `Pay Cap (+${capResult.cappedOverflowPoints}Pt -> Lump-Sum)`;
      alertSeverity = "warn";
    } else if (tier.tierKey === "tier3" && tier.substantiationRequired.includes(indRating)) {
      alertZh = "微型組極端評級(須附實證)";
      alertEn = "Micro-Team Extreme (Evidence Req.)";
      alertSeverity = "warn";
    } else if (tier.tierKey === "tier2" && indRating === "A") {
      alertZh = "小組A級路由提示(須入跨組校準池)";
      alertEn = "Tier 2 A-Grade -> Cross-Team Pool";
      alertSeverity = "warn";
    }

    return {
      ...emp,
      orgRating,
      indRating,
      specialOverride,
      nominalStep,
      effectiveStep: capResult.effectiveStep,
      rankMaxPoint: capResult.maxPoint,
      newPoint: capResult.newPoint,
      newSalary,
      monthlyIncrement,
      incrementPct,
      poolAllowance,
      isCapped: capResult.isCapped,
      cappedOverflowPoints: capResult.cappedOverflowPoints,
      governanceAlert: alertZh,
      alertZh,
      alertEn,
      alertSeverity
    };
  }

  /**
   * Evaluate department-level pool cap, small-sample tier, and guardrail triggers.
   */
  function evaluateDepartment(deptMeta, memberResults, orgRating, policy) {
    const deptCode = deptMeta.dept;
    const headcount = memberResults.length;
    const tier = evaluateTier(headcount, policy);
    const currentPayroll = memberResults.reduce((acc, m) => acc + m.currentSalary, 0);
    const rawPoolSum = memberResults.reduce((acc, m) => acc + m.poolAllowance, 0);
    const poolCap = excelRoundUpTen(rawPoolSum, policy.roundingRules.budgetNeutralEpsilon);
    const actualSpend = memberResults.reduce((acc, m) => acc + m.monthlyIncrement, 0);
    const poolBuffer = poolCap - actualSpend;
    const poolCompliant = actualSpend <= poolCap;

    const counts = { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0 };
    for (const m of memberResults) {
      if (Object.prototype.hasOwnProperty.call(counts, m.indRating)) {
        counts[m.indRating] += 1;
      }
    }

    const substantiationCount = memberResults.filter((m) => m.alertZh.includes("實證")).length;
    const cappedCount = memberResults.filter((m) => m.isCapped).length;

    let statusTextZh = "規則檢核通過";
    let statusTextEn = "Rule Check Passed";
    let statusType = "ok"; // "ok" | "warn" | "fail"
    const triggers = [];

    if (!poolCompliant) {
      statusTextZh = "超出組池上限";
      statusTextEn = "Exceeds Pool Cap";
      statusType = "fail";
      triggers.push({
        severity: "fail",
        ruleZh: "組別加薪池封頂",
        ruleEn: "Department Pool Cap",
        detailZh: `${deptCode} 實際月加薪 HK$${actualSpend.toLocaleString("en-US")} 超出組池上限 HK$${poolCap.toLocaleString("en-US")}。`,
        detailEn: `${deptCode} actual monthly increase (HK$${actualSpend.toLocaleString("en-US")}) exceeds pool cap (HK$${poolCap.toLocaleString("en-US")}).`
      });
    } else if (tier.tierKey === "tier1" && (counts.A > tier.aMaxCount || counts.B > tier.bMaxCount)) {
      statusTextZh = "Tier 1 超出A/B比例上限";
      statusTextEn = "Tier 1 Exceeds A/B Cap";
      statusType = "fail";
      triggers.push({
        severity: "fail",
        ruleZh: "Tier 1 標準百分比上限",
        ruleEn: "Tier 1 Standard % Cap",
        detailZh: `${deptCode}（${headcount}人）上限為 A≤${tier.aMaxCount}、B≤${tier.bMaxCount}；目前為 A=${counts.A}、B=${counts.B}。`,
        detailEn: `${deptCode} (${headcount} staff) cap is A≤${tier.aMaxCount}, B≤${tier.bMaxCount}; current is A=${counts.A}, B=${counts.B}.`
      });
    } else if (tier.tierKey === "tier2" && counts.B > tier.bMaxCount) {
      statusTextZh = `Tier 2 超出B級上限(最多${tier.bMaxCount}人)`;
      statusTextEn = `Tier 2 Exceeds B Cap (Max ${tier.bMaxCount})`;
      statusType = "fail";
      triggers.push({
        severity: "fail",
        ruleZh: "Tier 2 小組 B 級固定上限",
        ruleEn: "Tier 2 Fixed B-Grade Cap",
        detailZh: `${deptCode}（${headcount}人屬 5–9 人小組）組內 B 級上限固定為 ${tier.bMaxCount} 人，目前為 ${counts.B} 人，已被護欄攔截。`,
        detailEn: `${deptCode} (${headcount} staff, Tier 2) caps B-grades at ${tier.bMaxCount}; current count (${counts.B}) is blocked.`
      });
      if (counts.A > tier.aMaxCount) {
        triggers.push({
          severity: "warn",
          ruleZh: "Tier 2 A 級跨組校準池路由",
          ruleEn: "Tier 2 A-Grade Pool Routing",
          detailZh: `${deptCode} 有 ${counts.A} 名 A 級人選；5–9 人小組須將 A 級轉入 15–20 人跨組校準池統籌競爭（屬路由提示，非違規）。`,
          detailEn: `${deptCode} has ${counts.A} A-grade candidate(s); route into a 15–20 person cross-team calibration pool (routing prompt, not a breach).`
        });
      }
    } else if (tier.tierKey === "tier2" && counts.A > tier.aMaxCount) {
      statusTextZh = "Tier 2 A級路由提示(須入跨組池裁決)";
      statusTextEn = "Tier 2 A-Grade Routing (-> Pool)";
      statusType = "warn";
      triggers.push({
        severity: "warn",
        ruleZh: "Tier 2 A 級跨組校準池路由",
        ruleEn: "Tier 2 A-Grade Pool Routing",
        detailZh: `${deptCode}（${headcount}人）出現 ${counts.A} 名 A 級人選，須轉入 15–20 人跨組校準池統籌裁決（此為路由提示，並非違規）。`,
        detailEn: `${deptCode} (${headcount} staff) has ${counts.A} A-grade candidate(s) routed to the cross-team calibration pool (routing prompt, not a breach).`
      });
    } else if (tier.tierKey === "tier3" && substantiationCount > 0) {
      statusTextZh = "Tier 3 極端評級(須附實證)";
      statusTextEn = "Tier 3 Extreme (Evidence Req.)";
      statusType = "warn";
      const flagged = memberResults
        .filter((m) => m.alertZh.includes("實證"))
        .map((m) => `${m.id}(${m.indRating})`)
        .join(", ");
      triggers.push({
        severity: "warn",
        ruleZh: "Tier 3 微型組實證覆核",
        ruleEn: "Tier 3 Micro-Team Substantiation",
        detailZh: `${deptCode}（${headcount}人屬 ≤4 人微型組）豁免百分比限制，但 ${flagged} 屬極端評級（A/B/E/F），須附客觀實證並經隔級審批。`,
        detailEn: `${deptCode} (${headcount} staff, Tier 3) is percentage-exempt, but ${flagged} require written evidence and skip-level review.`
      });
    }

    if (cappedCount > 0) {
      const cappedList = memberResults
        .filter((m) => m.isCapped)
        .map((m) => `${m.id}(+${m.cappedOverflowPoints}Pt)`)
        .join(", ");
      triggers.push({
        severity: "warn",
        ruleZh: "Rank 頂點封頂保護 (Pay Cap)",
        ruleEn: "Rank Pay Cap Protection",
        detailZh: `${deptCode} 內 ${cappedList} 已達職級薪點上限，新薪自動封頂，超出跳點建議轉發一次性績效獎金。`,
        detailEn: `${deptCode} staff ${cappedList} reached Rank max point; base salary is capped and overflow steps are flagged for lump-sum bonus.`
      });
    }

    return {
      dept: deptCode,
      nameZh: deptMeta.nameZh || deptMeta.deptName || deptCode,
      nameEn: deptMeta.nameEn || deptMeta.deptName || deptCode,
      headcount,
      orgRating,
      tier,
      currentPayroll,
      poolCap,
      actualSpend,
      poolBuffer,
      poolCompliant,
      counts,
      substantiationCount,
      cappedCount,
      statusText: statusTextZh,
      statusTextZh,
      statusTextEn,
      statusType,
      triggers
    };
  }

  /**
   * Compute baseline weighted average step for a given Org Rating.
   */
  function getBaselineWeightedStep(orgRating, policy) {
    return policy.ratingScale.reduce((acc, r) => {
      const step = policy.meritMatrix[r.code] ? policy.meritMatrix[r.code][orgRating] || 0 : 0;
      return acc + r.baselineWeight * step;
    }, 0);
  }

  /**
   * Strict budget-neutral check with epsilon guard.
   */
  function checkBudgetNeutral(effectiveAvgStep, baselineWeightedStep, policy) {
    const eps = policy.roundingRules.budgetNeutralEpsilon;
    const diff = effectiveAvgStep - baselineWeightedStep;
    return {
      effectiveAvgStep,
      baselineWeightedStep,
      diff,
      compliant: effectiveAvgStep <= baselineWeightedStep + eps
    };
  }

  /**
   * Evaluate full company payroll, department pools, distribution thresholds, and neutrality.
   */
  function evaluateCompany(employees, deptOrgRatings, employeeRatings, policy, specialOverrides = {}) {
    const salaryTable = buildSalaryPointTable(policy);
    const deptCatalog = policy.departments || policy.syntheticDepartments || [];
    const deptMetaMap = new Map(deptCatalog.map((d) => [d.dept, d]));
    const deptGroups = new Map();

    for (const emp of employees) {
      if (!deptGroups.has(emp.dept)) {
        const meta = deptMetaMap.get(emp.dept) || { dept: emp.dept, nameZh: emp.dept, nameEn: emp.dept };
        deptGroups.set(emp.dept, { meta, members: [] });
      }
      deptGroups.get(emp.dept).members.push(emp);
    }

    const employeeResults = [];
    const departmentResults = [];

    for (const [deptCode, group] of deptGroups.entries()) {
      const orgRating = deptOrgRatings[deptCode] || policy.baselineDefaults.orgRating;
      const headcount = group.members.length;
      const memberResults = group.members.map((emp) => {
        const indRating = employeeRatings[emp.id] || policy.baselineDefaults.indRating;
        const override = Object.prototype.hasOwnProperty.call(specialOverrides, emp.id)
          ? specialOverrides[emp.id]
          : null;
        return calculateEmployeeMerit(emp, orgRating, indRating, headcount, policy, salaryTable, override);
      });
      employeeResults.push(...memberResults);
      departmentResults.push(evaluateDepartment(group.meta, memberResults, orgRating, policy));
    }

    const totalHeadcount = employeeResults.length;
    const totalCurrentPayroll = employeeResults.reduce((acc, e) => acc + e.currentSalary, 0);
    const totalNewPayroll = employeeResults.reduce((acc, e) => acc + e.newSalary, 0);
    const totalMonthlyIncrement = totalNewPayroll - totalCurrentPayroll;
    const totalAnnualIncrement = totalMonthlyIncrement * 12;
    const actualIncrementPct = totalCurrentPayroll > 0 ? totalMonthlyIncrement / totalCurrentPayroll : 0;

    const budgetCeiling = excelRoundUpTen(
      totalCurrentPayroll * policy.baselineDefaults.companyBudgetCapPct,
      policy.roundingRules.budgetNeutralEpsilon
    );
    const budgetBuffer = budgetCeiling - totalMonthlyIncrement;
    const budgetWithinCeiling = totalMonthlyIncrement <= budgetCeiling;

    const totalPoolCapSum = departmentResults.reduce((acc, d) => acc + d.poolCap, 0);
    const poolExceedsBudgetCeiling = totalPoolCapSum > budgetCeiling;

    const nominalAvgStep = totalHeadcount > 0
      ? employeeResults.reduce((acc, e) => acc + e.nominalStep, 0) / totalHeadcount
      : 0;
    const effectiveAvgStep = totalHeadcount > 0
      ? employeeResults.reduce((acc, e) => acc + e.effectiveStep, 0) / totalHeadcount
      : 0;

    const weightedBaselineStep = totalHeadcount > 0
      ? departmentResults.reduce((acc, d) => acc + d.headcount * getBaselineWeightedStep(d.orgRating, policy), 0) / totalHeadcount
      : getBaselineWeightedStep(policy.baselineDefaults.orgRating, policy);

    const budgetNeutral = checkBudgetNeutral(effectiveAvgStep, weightedBaselineStep, policy);

    const distCounts = { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0 };
    for (const e of employeeResults) {
      if (Object.prototype.hasOwnProperty.call(distCounts, e.indRating)) {
        distCounts[e.indRating] += 1;
      }
    }

    const ratingMap = Object.fromEntries(policy.ratingScale.map((r) => [r.code, r]));
    const distributionChecks = {
      A: {
        count: distCounts.A,
        share: totalHeadcount > 0 ? distCounts.A / totalHeadcount : 0,
        maxAllowed: excelRound(totalHeadcount * ratingMap.A.maxShare, 0),
        status: distCounts.A <= excelRound(totalHeadcount * ratingMap.A.maxShare, 0) ? "ok" : "fail"
      },
      B: {
        count: distCounts.B,
        share: totalHeadcount > 0 ? distCounts.B / totalHeadcount : 0,
        maxAllowed: excelRound(totalHeadcount * ratingMap.B.maxShare, 0),
        status: distCounts.B <= excelRound(totalHeadcount * ratingMap.B.maxShare, 0) ? "ok" : "fail"
      },
      C: {
        count: distCounts.C,
        share: totalHeadcount > 0 ? distCounts.C / totalHeadcount : 0,
        status:
          totalHeadcount > 0 &&
          distCounts.C / totalHeadcount >= ratingMap.C.minHealthyShare &&
          distCounts.C / totalHeadcount <= ratingMap.C.maxHealthyShare
            ? "ok"
            : "warn"
      },
      D: {
        count: distCounts.D,
        share: totalHeadcount > 0 ? distCounts.D / totalHeadcount : 0,
        maxAllowed: excelRound(totalHeadcount * ratingMap.D.maxShare, 0),
        status: distCounts.D <= excelRound(totalHeadcount * ratingMap.D.maxShare, 0) ? "ok" : "warn"
      },
      EF: {
        count: distCounts.E + distCounts.F,
        share: totalHeadcount > 0 ? (distCounts.E + distCounts.F) / totalHeadcount : 0,
        maxAllowed: excelRound(totalHeadcount * ratingMap.E.combinedMaxShare, 0),
        status: distCounts.E + distCounts.F <= excelRound(totalHeadcount * ratingMap.E.combinedMaxShare, 0) ? "ok" : "fail"
      }
    };

    const allDistPass = Object.values(distributionChecks).every((c) => c.status === "ok");
    const allDeptsPass = departmentResults.every((d) => d.statusType === "ok");
    const allTriggers = departmentResults.flatMap((d) => d.triggers);

    return {
      totalHeadcount,
      totalCurrentPayroll,
      totalNewPayroll,
      totalMonthlyIncrement,
      totalAnnualIncrement,
      actualIncrementPct,
      budgetCeiling,
      budgetBuffer,
      budgetWithinCeiling,
      totalPoolCapSum,
      poolExceedsBudgetCeiling,
      nominalAvgStep,
      effectiveAvgStep,
      weightedBaselineStep,
      budgetNeutral,
      distCounts,
      distributionChecks,
      allDistPass,
      allDeptsPass,
      allTriggers,
      departmentResults,
      employeeResults
    };
  }

  /**
   * Neutralize CSV Formula Injection (Excel / LibreOffice DDE & formula triggers).
   */
  function sanitizeCsvCell(rawValue) {
    if (rawValue === null || rawValue === undefined) return "";
    let str = String(rawValue);
    if (str.length > 0 && CSV_DANGEROUS_PREFIXES.includes(str[0])) {
      str = `'${str}`;
    }
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  /**
   * Export evaluated employee rows as UTF-8 BOM CSV with formula-injection protection.
   */
  function buildCsvExport(employeeResults, lang = "zh") {
    const headers =
      lang === "en"
        ? [
            "EmployeeID", "Name", "Department", "Title", "Rank", "OrigPoint",
            "CurrentSalary(HKD)", "OrgRating", "IndRating", "NominalStep",
            "EffectiveStep(AA)", "NewPoint", "NewSalary(HKD)", "MonthlyIncrease(HKD)",
            "IncreasePct", "GovernancePrompt"
          ]
        : [
            "職員編號", "姓名", "部門", "職位", "職級", "原POINT",
            "現時月薪(HK$)", "組別績效", "個人績效", "矩陣實跳Pt",
            "封頂後生效Pt(AA)", "新POINT", "調整後新月薪(HK$)", "每月實加(HK$)",
            "實加幅度", "規則與封頂提示"
          ];

    const rows = [headers.map(sanitizeCsvCell).join(",")];
    for (const e of employeeResults) {
      const row = [
        e.id,
        lang === "en" ? e.enName : `${e.zhName} (${e.enName})`,
        e.dept,
        lang === "en" ? (e.titleEn || e.title) : (e.titleZh || e.title),
        e.rank,
        e.origPoint ?? "-",
        e.currentSalary,
        e.orgRating,
        e.indRating,
        e.nominalStep,
        e.effectiveStep,
        e.newPoint ?? "-",
        e.newSalary,
        e.monthlyIncrement,
        `${(e.incrementPct * 100).toFixed(2)}%`,
        lang === "en" ? e.alertEn : e.alertZh
      ];
      rows.push(row.map(sanitizeCsvCell).join(","));
    }
    return `\uFEFF${rows.join("\r\n")}`;
  }

  const MERIT_ENGINE = Object.freeze({
    excelRound,
    excelRoundUpTen,
    buildSalaryPointTable,
    evaluateTier,
    applyMeritMatrix,
    applyRankCap,
    calculateEmployeeMerit,
    evaluateDepartment,
    getBaselineWeightedStep,
    checkBudgetNeutral,
    evaluateCompany,
    sanitizeCsvCell,
    buildCsvExport
  });

  if (typeof module !== "undefined" && module.exports) {
    module.exports = MERIT_ENGINE;
  }
  if (typeof globalThis !== "undefined" && !Object.prototype.hasOwnProperty.call(globalThis, "MERIT_ENGINE")) {
    Object.defineProperty(globalThis, "MERIT_ENGINE", {
      value: MERIT_ENGINE,
      writable: false,
      configurable: false
    });
  }
})();
