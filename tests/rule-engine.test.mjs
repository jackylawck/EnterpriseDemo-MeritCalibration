/**
 * Automated Boundary & Parity Test Suite (Zero External Dependencies — Node.js >= 18 `node:test`)
 *
 * SCOPE NOTE:
 * - Verifies deterministic JS rule logic (`assets/js/rule-engine.js`) and SSOT parameter parity
 *   between `config/policy-params.json` and `assets/js/i18n.js`.
 * - `openpyxl` does not pre-calculate Excel formula cache values; open
 *   `templates/SME_Merit_Calibration_Template.xlsx` in Microsoft Excel or LibreOffice Calc
 *   to verify live spreadsheet recalculation.
 *
 * Run: `npm test` or `node --test tests/rule-engine.test.mjs`
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

const MERIT_DATA = require("../assets/js/i18n.js");
const ENGINE = require("../assets/js/rule-engine.js");

const { policy: POLICY, employees: EMPLOYEES, scenarios: SCENARIOS } = MERIT_DATA;
const rawPolicyJson = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "../config/policy-params.json"), "utf8")
);

test("SSOT parity: assets/js/i18n.js matches config/policy-params.json core parameters", () => {
  assert.equal(POLICY.meta.projectName, rawPolicyJson.meta.projectName);
  assert.equal(POLICY.meta.formReference, rawPolicyJson.meta.formReference);
  assert.equal(POLICY.meta.schemaVersion, rawPolicyJson.meta.schemaVersion);
  assert.deepStrictEqual(POLICY.baselineDefaults, rawPolicyJson.baselineDefaults);
  assert.deepStrictEqual(POLICY.meritMatrix, rawPolicyJson.meritMatrix);
  assert.equal(
    POLICY.roundingRules.budgetNeutralEpsilon,
    rawPolicyJson.roundingRules.budgetNeutralEpsilon
  );

  for (const code of ["A", "B", "C", "D", "E", "F"]) {
    assert.equal(POLICY.groupPoolCapPoints[code], rawPolicyJson.groupPoolCapPoints[code].points);
  }

  assert.equal(EMPLOYEES.length, 45);
  assert.deepStrictEqual(
    POLICY.departments.map((d) => [d.dept, d.headcount]),
    rawPolicyJson.syntheticDepartments.map((d) => [d.dept, d.headcount])
  );
  assert.deepStrictEqual(
    POLICY.ranks.map((r) => [r.rank, r.maxPoint]),
    rawPolicyJson.ranks.map((r) => [r.rank, r.maxPoint])
  );
});

test("Sanitized schemas & workflow artifacts parse cleanly with demo placeholders", () => {
  const policySchema = JSON.parse(
    fs.readFileSync(path.resolve(__dirname, "../schemas/policy-params.schema.json"), "utf8")
  );
  const rosterSchema = JSON.parse(
    fs.readFileSync(path.resolve(__dirname, "../schemas/employee-roster.schema.json"), "utf8")
  );
  const approvalFlow = JSON.parse(
    fs.readFileSync(path.resolve(__dirname, "../flows/lightweight-approval-flow.sample.json"), "utf8")
  );

  assert.equal(policySchema.type, "object");
  assert.deepStrictEqual(rosterSchema.items.properties.dept.enum, ["OPS", "BIZ", "TECH", "FIN", "CS", "ADM"]);
  assert.equal(approvalFlow.formReference, "Demo-Form-MC01");
  assert.match(approvalFlow.demoEnvironmentPlaceholders.tenantSiteUrl, /^https:\/\/demo-tenant\.sharepoint\.com/);
});

test("Small-sample tier boundary transitions: N=4 -> N=5 and N=9 -> N=10", () => {
  const t4 = ENGINE.evaluateTier(4, POLICY);
  const t5 = ENGINE.evaluateTier(5, POLICY);
  const t9 = ENGINE.evaluateTier(9, POLICY);
  const t10 = ENGINE.evaluateTier(10, POLICY);

  assert.equal(t4.tierKey, "tier3");
  assert.equal(t4.pctExempt, true);
  assert.deepStrictEqual(t4.substantiationRequired, ["A", "B", "E", "F"]);

  assert.equal(t5.tierKey, "tier2");
  assert.equal(t5.aMaxCount, 0);
  assert.equal(t5.bMaxCount, 1);
  assert.equal(t5.aPoolRouting, true);

  assert.equal(t9.tierKey, "tier2");
  assert.equal(t9.aMaxCount, 0);
  assert.equal(t9.bMaxCount, 1);

  assert.equal(t10.tierKey, "tier1");
  assert.equal(t10.aMaxCount, 1); // ROUND(10 * 0.05, 0) = 1
  assert.equal(t10.bMaxCount, 2); // ROUND(10 * 0.20, 0) = 2
  assert.equal(t10.efMaxCount, 1); // ROUND(10 * 0.10, 0) = 1
});

test("Rank Pay Cap enforcement: EMP-005 (R5 Pt 100) caps effective step at 0 while nominal step is 1", () => {
  const emp005 = EMPLOYEES.find((e) => e.id === "EMP-005");
  assert.ok(emp005);
  assert.equal(emp005.dept, "OPS");
  assert.equal(emp005.rank, "R5");
  assert.equal(emp005.origPoint, 100);

  const cap = ENGINE.applyRankCap(emp005.origPoint, 1, emp005.rank, POLICY);
  assert.equal(cap.maxPoint, 100);
  assert.equal(cap.newPoint, 100);
  assert.equal(cap.effectiveStep, 0);
  assert.equal(cap.cappedOverflowPoints, 1);
  assert.equal(cap.isCapped, true);

  const salaryTable = ENGINE.buildSalaryPointTable(POLICY);
  const merit = ENGINE.calculateEmployeeMerit(emp005, "C", "C", 15, POLICY, salaryTable);
  assert.equal(merit.nominalStep, 1);
  assert.equal(merit.effectiveStep, 0);
  assert.equal(merit.monthlyIncrement, 0);
  assert.match(merit.alertZh, /已達Rank頂點\(超出1Pt建議轉獎金\)/);
});

test("Ungraded '-' geometric fallback rounding matches Excel ROUND(..., -1)", () => {
  const emp028 = EMPLOYEES.find((e) => e.id === "EMP-028");
  assert.ok(emp028);
  assert.equal(emp028.dept, "TECH");
  assert.equal(emp028.origPoint, null);
  assert.equal(emp028.currentSalary, 36000);

  const salaryTable = ENGINE.buildSalaryPointTable(POLICY);
  const expectedBySteps = {
    0: 36000,
    1: 36540,
    2: 37090,
    3: 37640,
    4: 38210,
    5: 38780
  };

  for (const [stepStr, expectedSal] of Object.entries(expectedBySteps)) {
    const step = Number(stepStr);
    const res = ENGINE.calculateEmployeeMerit(emp028, "C", "C", 7, POLICY, salaryTable, step);
    assert.equal(res.newSalary, expectedSal, `Step ${step} should round to ${expectedSal}`);
    assert.equal(res.effectiveStep, step);
  }
});

test("Group pool cap ROUNDUP(..., -1) boundary behavior & float epsilon safety", () => {
  assert.equal(ENGINE.excelRoundUpTen(0), 0);
  assert.equal(ENGINE.excelRoundUpTen(15380), 15380);
  assert.equal(ENGINE.excelRoundUpTen(15380.000000000002), 15380);
  assert.equal(ENGINE.excelRoundUpTen(15380.01), 15390);
  assert.equal(ENGINE.excelRoundUpTen(15381), 15390);
  assert.equal(ENGINE.excelRound(15 * 0.05, 0), 1);
  assert.equal(ENGINE.excelRound(45 * 0.10, 0), 5); // Half away from zero (4.5 -> 5)
});

test("Case 1 baseline (Org=C x Ind=C) matches exact Excel calculation figures", () => {
  const s1 = SCENARIOS.s1;
  const result = ENGINE.evaluateCompany(EMPLOYEES, s1.deptOrgRatings, s1.employeeRatings, POLICY);

  assert.equal(result.totalHeadcount, 45);
  assert.equal(result.totalCurrentPayroll, 1448490);
  assert.equal(result.budgetCeiling, 57940);
  assert.equal(result.totalPoolCapSum, 64120);
  assert.equal(result.poolExceedsBudgetCeiling, true);
  assert.equal(result.totalMonthlyIncrement, 21060);
  assert.equal(result.totalAnnualIncrement, 252720);
  assert.equal(result.budgetBuffer, 36880);
  assert.equal(result.budgetWithinCeiling, true);
  assert.equal(Number(result.nominalAvgStep.toFixed(2)), 1.00);
  assert.equal(Number(result.effectiveAvgStep.toFixed(2)), 0.98);
  assert.equal(result.budgetNeutral.compliant, true);
});

test("Case 2 Tier 3 substantiation catches both high (A) and low (E-only) extreme ratings in ADM (N=3)", () => {
  const s2 = SCENARIOS.s2;
  const result = ENGINE.evaluateCompany(EMPLOYEES, s2.deptOrgRatings, s2.employeeRatings, POLICY);
  const adm = result.departmentResults.find((d) => d.dept === "ADM");

  assert.equal(adm.headcount, 3);
  assert.equal(adm.statusTextZh, "Tier 3 極端評級(須附實證)");
  assert.equal(adm.substantiationCount, 2);

  // Verify E-only (zero A/B) still triggers Tier 3 substantiation
  const eOnly = ENGINE.evaluateCompany(EMPLOYEES, s2.deptOrgRatings, { "EMP-045": "E" }, POLICY);
  const admEOnly = eOnly.departmentResults.find((d) => d.dept === "ADM");
  assert.equal(admEOnly.counts.A, 0);
  assert.equal(admEOnly.counts.B, 0);
  assert.equal(admEOnly.substantiationCount, 1);
  assert.equal(admEOnly.statusTextZh, "Tier 3 極端評級(須附實證)");
});

test("Case 3 Tier 2 guardrails: FIN (N=6) blocks B>1 breach AND emits A-grade routing prompt", () => {
  const s3 = SCENARIOS.s3;
  const result = ENGINE.evaluateCompany(EMPLOYEES, s3.deptOrgRatings, s3.employeeRatings, POLICY);
  const fin = result.departmentResults.find((d) => d.dept === "FIN");

  assert.equal(fin.headcount, 6);
  assert.equal(fin.statusType, "fail");
  assert.equal(fin.statusTextZh, "Tier 2 超出B級上限(最多1人)");
  assert.equal(fin.triggers.length, 2);

  // A-only in Tier 2 produces routing prompt (warn), not a breach
  const aOnly = ENGINE.evaluateCompany(EMPLOYEES, s3.deptOrgRatings, { "EMP-032": "A" }, POLICY);
  const finAOnly = aOnly.departmentResults.find((d) => d.dept === "FIN");
  assert.equal(finAOnly.statusType, "warn");
  assert.equal(finAOnly.statusTextZh, "Tier 2 A級路由提示(須入跨組池裁決)");
});

test("Case 5 budget neutrality strict boundary (nominal 1.0667 > 1.05, effective 1.0444 <= 1.05)", () => {
  const orgCBaseline = ENGINE.getBaselineWeightedStep("C", POLICY);
  assert.equal(Number(orgCBaseline.toFixed(2)), 1.05);

  assert.equal(ENGINE.checkBudgetNeutral(1.05 + 1e-10, orgCBaseline, POLICY).compliant, true);
  assert.equal(ENGINE.checkBudgetNeutral(1.05 + 1e-6, orgCBaseline, POLICY).compliant, false);

  const s5 = SCENARIOS.s5;
  const result = ENGINE.evaluateCompany(EMPLOYEES, s5.deptOrgRatings, s5.employeeRatings, POLICY);

  assert.equal(result.allDistPass, true);
  assert.equal(result.budgetWithinCeiling, true);
  assert.ok(result.nominalAvgStep > orgCBaseline);
  assert.ok(result.effectiveAvgStep <= orgCBaseline);
  assert.equal(result.budgetNeutral.compliant, true);
});

test("CSV Formula Injection neutralization prefixes = + - @ tab triggers with single quote", () => {
  assert.equal(ENGINE.sanitizeCsvCell("=SUM(A1:A10)"), "'=SUM(A1:A10)");
  assert.equal(ENGINE.sanitizeCsvCell("+cmd|' /C calc'!A0"), "'+cmd|' /C calc'!A0");
  assert.equal(ENGINE.sanitizeCsvCell("-1+1"), "'-1+1");
  assert.equal(ENGINE.sanitizeCsvCell("@SUM(1+1)"), "'@SUM(1+1)");
  assert.equal(ENGINE.sanitizeCsvCell("\t=1+1"), "'\t=1+1");
  assert.equal(ENGINE.sanitizeCsvCell("Normal Name"), "Normal Name");
  assert.equal(ENGINE.sanitizeCsvCell("Smith, John"), '"Smith, John"');
  assert.equal(ENGINE.sanitizeCsvCell('=HYPERLINK("http://evil","x")'), '"\'=HYPERLINK(""http://evil"",""x"")"');

  const s1 = SCENARIOS.s1;
  const result = ENGINE.evaluateCompany(EMPLOYEES, s1.deptOrgRatings, s1.employeeRatings, POLICY);
  const csvZh = ENGINE.buildCsvExport(result.employeeResults, "zh");
  assert.ok(csvZh.startsWith("\uFEFF職員編號,"));
  assert.ok(csvZh.includes("EMP-028,湯偉明 (Brian Tong),TECH,專案顧問(非薪點制),'-,"));
});

test("2D Merit Matrix strictly decreases across Org A-F and Ind A-F", () => {
  assert.equal(ENGINE.applyMeritMatrix("A", "A", POLICY), 5);
  assert.equal(ENGINE.applyMeritMatrix("C", "C", POLICY), 1);
  assert.equal(ENGINE.applyMeritMatrix("E", "A", POLICY), 1);
  assert.equal(ENGINE.applyMeritMatrix("E", "B", POLICY), 0);
  assert.equal(ENGINE.applyMeritMatrix("F", "A", POLICY), 0);
  assert.equal(ENGINE.applyMeritMatrix("C", "C", POLICY, 3), 3);
});
