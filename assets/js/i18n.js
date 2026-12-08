(() => {
  "use strict";

  function deepFreeze(obj) {
    if (obj && typeof obj === "object" && !Object.isFrozen(obj)) {
      Object.freeze(obj);
      Object.keys(obj).forEach((key) => deepFreeze(obj[key]));
    }
    return obj;
  }

  const POLICY = {
    meta: {
      projectName: "EnterpriseDemo-MeritCalibration",
      formReference: "Demo-Form-MC01",
      schemaVersion: "1.2.0"
    },
    baselineDefaults: {
      orgRating: "C",
      indRating: "C",
      companyBudgetCapPct: 0.04,
      basePointSalaryHKD: 10000,
      stepIncrementPct: 0.015,
      totalSalaryPoints: 160
    },
    ratingScale: [
      { code: "A", labelZh: "A (>90–100分)", labelEn: "A (>90–100)", maxShare: 0.05, baselineWeight: 0.05 },
      { code: "B", labelZh: "B (>80–90分)", labelEn: "B (>80–90)", maxShare: 0.20, baselineWeight: 0.20 },
      { code: "C", labelZh: "C (>70–80分)", labelEn: "C (>70–80)", minHealthyShare: 0.40, maxHealthyShare: 0.75, baselineWeight: 0.50 },
      { code: "D", labelZh: "D (>50–70分)", labelEn: "D (>50–70)", maxShare: 0.15, baselineWeight: 0.15 },
      { code: "E", labelZh: "E (30–50分)", labelEn: "E (30–50)", combinedMaxShare: 0.10, baselineWeight: 0.07 },
      { code: "F", labelZh: "F (<30分)", labelEn: "F (<30)", combinedMaxShare: 0.10, baselineWeight: 0.03 }
    ],
    groupPoolCapPoints: { A: 5, B: 4, C: 3, D: 2, E: 0, F: 0 },
    meritMatrix: {
      A: { A: 5, B: 4, C: 3, D: 2, E: 1, F: 0 },
      B: { A: 4, B: 3, C: 2, D: 1, E: 0, F: 0 },
      C: { A: 3, B: 2, C: 1, D: 0, E: 0, F: 0 },
      D: { A: 2, B: 1, C: 0, D: 0, E: 0, F: 0 },
      E: { A: 1, B: 0, C: 0, D: 0, E: 0, F: 0 },
      F: { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0 }
    },
    smallSampleGovernance: {
      tier1: { minSize: 10, aMaxPct: 0.05, bMaxPct: 0.20, efMaxPct: 0.10, substantiationRequired: [] },
      tier2: { minSize: 5, maxSize: 9, aMaxInTeam: 0, aPoolRouting: true, bMaxInTeam: 1, substantiationRequired: ["A"] },
      tier3: { minSize: 1, maxSize: 4, pctExempt: true, substantiationRequired: ["A", "B", "E", "F"] }
    },
    ranks: [
      { rank: "R1", maxPoint: 40 },
      { rank: "R2", maxPoint: 52 },
      { rank: "R3", maxPoint: 64 },
      { rank: "R4", maxPoint: 85 },
      { rank: "R5", maxPoint: 100 },
      { rank: "R6", maxPoint: 115 },
      { rank: "R7", maxPoint: 130 },
      { rank: "R8", maxPoint: 145 },
      { rank: "R9", maxPoint: 160 }
    ],
    roundingRules: {
      budgetNeutralEpsilon: 1e-9
    },
    departments: [
      { dept: "OPS", nameZh: "營運部", nameEn: "Operations", headcount: 15 },
      { dept: "BIZ", nameZh: "業務發展部", nameEn: "Business Dev", headcount: 9 },
      { dept: "TECH", nameZh: "技術交付部", nameEn: "Tech Delivery", headcount: 7 },
      { dept: "FIN", nameZh: "財務控制部", nameEn: "Finance & Control", headcount: 6 },
      { dept: "CS", nameZh: "客戶服務部", nameEn: "Customer Success", headcount: 5 },
      { dept: "ADM", nameZh: "行政支援部", nameEn: "Admin Support", headcount: 3 }
    ]
  };

  // 45 fully de-identified synthetic employees (1:1 synced with Excel template)
  const SYNTHETIC_EMPLOYEES = [
    // OPS (15) — Tier 1
    { id: "EMP-001", enName: "Alex Chan", zhName: "陳子軒", dept: "OPS", titleZh: "高級經理", titleEn: "Senior Manager", rank: "R9", grade: "G14", origPoint: 136, currentSalary: 74630 },
    { id: "EMP-002", enName: "Bella Wong", zhName: "黃詠琳", dept: "OPS", titleZh: "經理", titleEn: "Manager", rank: "R8", grade: "G12", origPoint: 116, currentSalary: 55410 },
    { id: "EMP-003", enName: "Chris Lee", zhName: "李俊傑", dept: "OPS", titleZh: "經理", titleEn: "Manager", rank: "R8", grade: "G12", origPoint: 112, currentSalary: 52210 },
    { id: "EMP-004", enName: "Doris Lam", zhName: "林嘉欣", dept: "OPS", titleZh: "助理經理", titleEn: "Assistant Manager", rank: "R7", grade: "G11", origPoint: 102, currentSalary: 44990 },
    { id: "EMP-005", enName: "Eric Ng", zhName: "吳浩然", dept: "OPS", titleZh: "主管", titleEn: "Supervisor", rank: "R5", grade: "G10", origPoint: 100, currentSalary: 43670 },
    { id: "EMP-006", enName: "Fiona Ho", zhName: "何思敏", dept: "OPS", titleZh: "助理經理", titleEn: "Assistant Manager", rank: "R7", grade: "G11", origPoint: 98, currentSalary: 42380 },
    { id: "EMP-007", enName: "Gary Cheung", zhName: "張偉文", dept: "OPS", titleZh: "高級主管", titleEn: "Senior Supervisor", rank: "R6", grade: "G10", origPoint: 90, currentSalary: 37630 },
    { id: "EMP-008", enName: "Hazel Lau", zhName: "劉芷晴", dept: "OPS", titleZh: "高級主管", titleEn: "Senior Supervisor", rank: "R6", grade: "G10", origPoint: 86, currentSalary: 35450 },
    { id: "EMP-009", enName: "Ivan Yip", zhName: "葉家明", dept: "OPS", titleZh: "主管", titleEn: "Supervisor", rank: "R5", grade: "G9", origPoint: 78, currentSalary: 31470 },
    { id: "EMP-010", enName: "Jenny Tse", zhName: "謝婉儀", dept: "OPS", titleZh: "主管", titleEn: "Supervisor", rank: "R5", grade: "G8", origPoint: 72, currentSalary: 28780 },
    { id: "EMP-011", enName: "Kevin Poon", zhName: "潘志豪", dept: "OPS", titleZh: "助理主管", titleEn: "Asst. Supervisor", rank: "R4", grade: "G7", origPoint: 62, currentSalary: 24800 },
    { id: "EMP-012", enName: "Lydia Tang", zhName: "鄧佩珊", dept: "OPS", titleZh: "助理主管", titleEn: "Asst. Supervisor", rank: "R4", grade: "G7", origPoint: 58, currentSalary: 23360 },
    { id: "EMP-013", enName: "Marcus Chow", zhName: "周柏宇", dept: "OPS", titleZh: "高級助理", titleEn: "Senior Assistant", rank: "R3", grade: "G6", origPoint: 48, currentSalary: 20130 },
    { id: "EMP-014", enName: "Natalie Fong", zhName: "方曉彤", dept: "OPS", titleZh: "助理", titleEn: "Assistant", rank: "R2", grade: "G5", origPoint: 38, currentSalary: 17350 },
    { id: "EMP-015", enName: "Oscar Hui", zhName: "許朗晴", dept: "OPS", titleZh: "助理", titleEn: "Assistant", rank: "R2", grade: "G4", origPoint: 28, currentSalary: 14950 },

    // BIZ (9) — Tier 2 Upper Boundary
    { id: "EMP-016", enName: "Patrick Mak", zhName: "麥建華", dept: "BIZ", titleZh: "高級經理", titleEn: "Senior Manager", rank: "R9", grade: "G13", origPoint: 124, currentSalary: 62420 },
    { id: "EMP-017", enName: "Queenie Siu", zhName: "蕭雅文", dept: "BIZ", titleZh: "助理經理", titleEn: "Assistant Manager", rank: "R7", grade: "G11", origPoint: 104, currentSalary: 46340 },
    { id: "EMP-018", enName: "Raymond Cheng", zhName: "鄭國強", dept: "BIZ", titleZh: "高級主管", titleEn: "Senior Supervisor", rank: "R6", grade: "G10", origPoint: 88, currentSalary: 36520 },
    { id: "EMP-019", enName: "Stella Yeung", zhName: "楊美琪", dept: "BIZ", titleZh: "高級主管", titleEn: "Senior Supervisor", rank: "R6", grade: "G10", origPoint: 82, currentSalary: 33400 },
    { id: "EMP-020", enName: "Terence Kwok", zhName: "郭文傑", dept: "BIZ", titleZh: "主管", titleEn: "Supervisor", rank: "R5", grade: "G8", origPoint: 70, currentSalary: 27940 },
    { id: "EMP-021", enName: "Ursula Lai", zhName: "黎穎詩", dept: "BIZ", titleZh: "助理主管", titleEn: "Asst. Supervisor", rank: "R4", grade: "G7", origPoint: 60, currentSalary: 24070 },
    { id: "EMP-022", enName: "Victor Tsui", zhName: "徐志偉", dept: "BIZ", titleZh: "高級助理", titleEn: "Senior Assistant", rank: "R3", grade: "G6", origPoint: 46, currentSalary: 19540 },
    { id: "EMP-023", enName: "Wendy So", zhName: "蘇敏儀", dept: "BIZ", titleZh: "助理", titleEn: "Assistant", rank: "R2", grade: "G5", origPoint: 35, currentSalary: 16590 },
    { id: "EMP-024", enName: "Xavier Tam", zhName: "譚家樂", dept: "BIZ", titleZh: "助理", titleEn: "Assistant", rank: "R2", grade: "G4", origPoint: 26, currentSalary: 14510 },

    // TECH (7) — Tier 2 Middle (includes ungraded '-' specialist EMP-028)
    { id: "EMP-025", enName: "Yvonne Ma", zhName: "馬嘉麗", dept: "TECH", titleZh: "經理", titleEn: "Manager", rank: "R8", grade: "G12", origPoint: 114, currentSalary: 53790 },
    { id: "EMP-026", enName: "Zack Leung", zhName: "梁家豪", dept: "TECH", titleZh: "助理經理", titleEn: "Assistant Manager", rank: "R7", grade: "G10", origPoint: 96, currentSalary: 41140 },
    { id: "EMP-027", enName: "Amber Ip", zhName: "葉紫欣", dept: "TECH", titleZh: "高級主管", titleEn: "Senior Supervisor", rank: "R6", grade: "G9", origPoint: 80, currentSalary: 32420 },
    { id: "EMP-028", enName: "Brian Tong", zhName: "湯偉明", dept: "TECH", titleZh: "專案顧問(非薪點制)", titleEn: "Specialist (Ungraded)", rank: "-", grade: "-", origPoint: null, currentSalary: 36000 },
    { id: "EMP-029", enName: "Chloe Yu", zhName: "余凱晴", dept: "TECH", titleZh: "主管", titleEn: "Supervisor", rank: "R5", grade: "G8", origPoint: 68, currentSalary: 27120 },
    { id: "EMP-030", enName: "Daniel Chu", zhName: "朱浩文", dept: "TECH", titleZh: "助理主管", titleEn: "Asst. Supervisor", rank: "R4", grade: "G6", origPoint: 54, currentSalary: 22010 },
    { id: "EMP-031", enName: "Elaine Chiu", zhName: "趙慧敏", dept: "TECH", titleZh: "高級助理", titleEn: "Senior Assistant", rank: "R3", grade: "G5", origPoint: 42, currentSalary: 18410 },

    // FIN (6) — Tier 2 Middle
    { id: "EMP-032", enName: "Frankie Shek", zhName: "石家輝", dept: "FIN", titleZh: "助理經理", titleEn: "Assistant Manager", rank: "R7", grade: "G11", origPoint: 100, currentSalary: 43670 },
    { id: "EMP-033", enName: "Grace Yau", zhName: "丘詠詩", dept: "FIN", titleZh: "高級主管", titleEn: "Senior Supervisor", rank: "R6", grade: "G9", origPoint: 84, currentSalary: 34410 },
    { id: "EMP-034", enName: "Henry Li", zhName: "李志強", dept: "FIN", titleZh: "主管", titleEn: "Supervisor", rank: "R5", grade: "G8", origPoint: 72, currentSalary: 28780 },
    { id: "EMP-035", enName: "Iris Chung", zhName: "鍾淑芬", dept: "FIN", titleZh: "助理主管", titleEn: "Asst. Supervisor", rank: "R4", grade: "G7", origPoint: 60, currentSalary: 24070 },
    { id: "EMP-036", enName: "Jason To", zhName: "杜嘉明", dept: "FIN", titleZh: "助理主管", titleEn: "Asst. Supervisor", rank: "R4", grade: "G6", origPoint: 52, currentSalary: 21370 },
    { id: "EMP-037", enName: "Karen Mo", zhName: "莫曉嵐", dept: "FIN", titleZh: "高級助理", titleEn: "Senior Assistant", rank: "R3", grade: "G5", origPoint: 40, currentSalary: 17870 },

    // CS (5) — Tier 2 Lower Boundary
    { id: "EMP-038", enName: "Leo Yuen", zhName: "袁子健", dept: "CS", titleZh: "助理經理", titleEn: "Assistant Manager", rank: "R7", grade: "G11", origPoint: 98, currentSalary: 42380 },
    { id: "EMP-039", enName: "Mandy Ching", zhName: "程美玲", dept: "CS", titleZh: "高級主管", titleEn: "Senior Supervisor", rank: "R6", grade: "G9", origPoint: 82, currentSalary: 33400 },
    { id: "EMP-040", enName: "Nelson Wan", zhName: "溫國棟", dept: "CS", titleZh: "主管", titleEn: "Supervisor", rank: "R5", grade: "G8", origPoint: 68, currentSalary: 27120 },
    { id: "EMP-041", enName: "Olivia Kam", zhName: "甘詩雅", dept: "CS", titleZh: "助理主管", titleEn: "Asst. Supervisor", rank: "R4", grade: "G6", origPoint: 55, currentSalary: 22340 },
    { id: "EMP-042", enName: "Peter Tuen", zhName: "段志宏", dept: "CS", titleZh: "高級助理", titleEn: "Senior Assistant", rank: "R3", grade: "G5", origPoint: 44, currentSalary: 18970 },

    // ADM (3) — Tier 3
    { id: "EMP-043", enName: "Rachel Law", zhName: "羅敏兒", dept: "ADM", titleZh: "高級主管", titleEn: "Senior Supervisor", rank: "R6", grade: "G10", origPoint: 86, currentSalary: 35450 },
    { id: "EMP-044", enName: "Samuel Sin", zhName: "冼家俊", dept: "ADM", titleZh: "助理主管", titleEn: "Asst. Supervisor", rank: "R4", grade: "G7", origPoint: 58, currentSalary: 23360 },
    { id: "EMP-045", enName: "Tracy Fok", zhName: "霍穎欣", dept: "ADM", titleZh: "助理", titleEn: "Assistant", rank: "R2", grade: "G5", origPoint: 32, currentSalary: 15870 }
  ];

  const SCENARIOS = {
    s1: {
      deptOrgRatings: { OPS: "C", BIZ: "C", TECH: "C", FIN: "C", CS: "C", ADM: "C" },
      employeeRatings: {},
      zh: {
        plain: "在未開始評分前，全表先鎖定「組別 C × 個人 C」作財務基準：老闆一眼就見到常態加薪每月只需 HK$21,060（佔總薪 1.45%），距離 4.0% 天花板尚餘 HK$36,880 緩衝。",
        tech: "EMP-005 已處於 R5 頂點 (Pt 100)，矩陣名義跳 1 點但封頂後實跳 0 點，故全公司名義均跳 (P) 為 1.00 Pt，實際生效均跳 (AA) 為 0.98 Pt；EMP-028 非薪點制則自動觸發幾何進十位估算。"
      },
      en: {
        plain: "Before ratings begin, locking the sheet at Org C × Ind C gives leadership a clear cost anchor: baseline raises cost HK$21,060/month (1.45%), leaving a HK$36,880 buffer below the 4.0% ceiling.",
        tech: "EMP-005 sits at the R5 Pay Cap (Pt 100), yielding 1 nominal step but 0 effective steps (Company Nominal Avg = 1.00 Pt vs. Effective AA = 0.98 Pt); ungraded EMP-028 uses geometric ROUND(..., -1)."
      }
    },
    s2: {
      deptOrgRatings: { OPS: "C", BIZ: "C", TECH: "C", FIN: "C", CS: "C", ADM: "C" },
      employeeRatings: { "EMP-043": "A", "EMP-045": "E" },
      zh: {
        plain: "行政支援部（ADM）只有 3 個人，按傳統百分比永遠計不出 A 或 E 級名額。Tier 3 規則豁免其百分比限制，同時要求主管為這 2 位極端評級員工補交客觀實證，兼顧公平與防濫用。",
        tech: "N=3 落入 Tier 3 (N≤4)：規則引擎放行比例上限，並同步掃描高（A/B）與低（E/F）極端等級，向部門匯總表與行級提示觸發「須附實證與隔級覆核」護欄。"
      },
      en: {
        plain: "Admin Support (ADM) has only 3 staff—traditional percentage caps would freeze out top or low ratings. Tier 3 exempts percentage caps while mandating objective substantiation for both A and E ratings.",
        tech: "N=3 triggers Tier 3 (N≤4): percentage caps are bypassed, while substantiation checks scan all extreme grades (A, B, E, F) and flag both EMP-043 (A) and EMP-045 (E) for skip-level review."
      }
    },
    s3: {
      deptOrgRatings: { OPS: "C", BIZ: "C", TECH: "C", FIN: "C", CS: "C", ADM: "C" },
      employeeRatings: { "EMP-032": "A", "EMP-033": "B", "EMP-034": "B" },
      zh: {
        plain: "財務控制部（FIN，6 人）嘗試同時批 1 個 A 級及 2 個 B 級。系統即時攔截 B 級超限（5–9 人小組最多只可批 1 個 B），並將 A 級標示為「跨組校準池路由提示」，交由大池統籌競爭。",
        tech: "N=6 屬 Tier 2 (5–9人)：引擎嚴格區分「硬性超限（B>1 亮紅燈）」與「路由提示（A 級轉入 15–20 人跨組校準池，屬流程提示而非違規）」，避免小部門評分通膨。"
      },
      en: {
        plain: "Finance & Control (FIN, 6 staff) attempts to grant 1 A and 2 B ratings. Guardrails immediately block B>1 (fixed cap of 1 for 5–9 staff) and route the A candidate into a cross-team calibration pool.",
        tech: "N=6 invokes Tier 2 (5–9 staff): distinguishes hard cap breaches (B > 1, red alert) from governance routing prompts (A-grade routed to a 15–20 person calibration pool, amber prompt)."
      }
    },
    s4: {
      deptOrgRatings: { OPS: "C", BIZ: "C", TECH: "C", FIN: "C", CS: "C", ADM: "C" },
      employeeRatings: {
        "EMP-001": "A", "EMP-005": "A",
        "EMP-002": "B", "EMP-003": "B", "EMP-004": "B", "EMP-006": "B"
      },
      zh: {
        plain: "營運部（OPS，15 人）屬大組，標準上限為 A≤1 人、B≤3 人。這裡刻意超批至 2 個 A 及 4 個 B，系統立即亮起比例超限警示；其中 EMP-005 已達 R5 頂點，自動封頂並建議將超出的 3 點轉發一次性獎金。",
        tech: "N=15 屬 Tier 1 (N≥10)：ROUND(15×5%)=1、ROUND(15×20%)=3。EMP-005 (Pt 100) 獲批 A 級 (+3 Pt) 時，MIN(100, 103)=100，自動封頂並輸出「超出 3 Pt 建議轉獎金」提示。"
      },
      en: {
        plain: "Operations (OPS, 15 staff) follows standard percentage caps (A≤1, B≤3). Over-allocating 2 A and 4 B ratings triggers a Tier 1 breach; meanwhile capped EMP-005 freezes at Pt 100 with a lump-sum bonus alert.",
        tech: "N=15 applies Tier 1 (N≥10): ROUND(15×5%)=1, ROUND(15×20%)=3. For EMP-005 (R5 top Pt 100) rated A (+3 Pt), Pay Cap clamps new point to 100 and flags 3 overflow points for lump-sum conversion."
      }
    },
    s5: {
      deptOrgRatings: { OPS: "C", BIZ: "C", TECH: "C", FIN: "C", CS: "C", ADM: "C" },
      employeeRatings: {
        "EMP-001": "A", "EMP-002": "B", "EMP-003": "B", "EMP-004": "B",
        "EMP-013": "D", "EMP-014": "D", "EMP-015": "E",
        "EMP-016": "B", "EMP-023": "D", "EMP-024": "E",
        "EMP-025": "B", "EMP-031": "D",
        "EMP-032": "B", "EMP-037": "D",
        "EMP-038": "B", "EMP-042": "E",
        "EMP-043": "A", "EMP-044": "B", "EMP-045": "F"
      },
      zh: {
        plain: "模擬跨組校準後的均衡結果：全公司 A 級 2 人（4.4%）、B 級 8 人（17.8%）、C 級 25 人（55.6%）、D 級 6 人（13.3%）、E+F 級 4 人（8.9%）。高績效者獲實質差異化加薪，而總支出僅佔總薪 1.93%，完全守住預算紅線。",
        tech: "展示「雙軌跳點」精髓：雖然全公司矩陣名義均跳 (P) 為 1.07 Pt（略高於 1.05），但計入 EMP-005 職級頂點封頂後，實際生效均跳 (AA) 為 1.04 Pt ≤ 1.05 Pt，嚴格通過預算中性檢核。"
      },
      en: {
        plain: "Simulates a post-calibration distribution: 2 A (4.4%), 8 B (17.8%), 25 C (55.6%), 6 D (13.3%), and 4 E+F (8.9%). Top performers earn clear pay differentiation while total payroll rises just 1.93%.",
        tech: "Demonstrates dual-track step control: nominal matrix average (Col P) is 1.07 Pt, yet after enforcing EMP-005's Pay Cap, effective average (Col AA) is 1.04 Pt <= 1.05 Pt, passing strict budget neutrality."
      }
    }
  };

  const I18N = {
    zh: {
      pageTitle: "中小企二維績效調薪校準系統 | EnterpriseDemo-MeritCalibration",
      pageDesc:
        "無需額外授權、純規則驅動（非 AI）的中小企二維績效調薪與小樣本治理參考實作。結合組織×個人跳點矩陣、三級小樣本護欄、頂點封頂與預算中性儀表板，附互動決策沙盒與無 VBA Excel 範本。",
      toggleBtn: "English",
      brandTitle: "二維績效調薪校準系統",
      eyebrow: "中小企薪酬管治・非 AI 確定性參考實作（Demo-Form-MC01）",
      heroTitle: "30 秒看懂：45 人中小企如何在不超預算前提下，做到公平且拉開差距的績效調薪",
      heroLead:
        "中小企做年度調薪，最常卡在「市道差點控成本」同「細部門得幾個人點計百分比」。本參考實作無需買額外軟件、亦不含任何 AI 推論，透過「公司表現 × 個人表現」跳點矩陣、按人數分級的小樣本護欄與無 VBA Excel 範本，讓管理層與 HR 即場推演每一筆加薪。",
      chipArch: "中小企輕量方案・零額外授權",
      chipControl: "Control-Mapped: ISO 27001 / 27701",
      chipNonAi: "確定性規則引擎・非 AI",
      chipCsp: "Strict CSP・零對外傳輸",
      painTitle: "中小企年度調薪的常見痛點",
      pain1: "只看個人分數加薪，業績轉差時人工成本居高不下；改用齊頭式加薪，又留不住高績效骨幹。",
      pain2: "3 至 8 人小團隊硬套「A 級最多 5%」，計出「0.3 個名額」引起主管拗數與員工質疑不公。",
      pain3: "已達職級頂點或非薪點制員工難以統一計算，往往到最後一刻才發現總額超出預算天花板。",
      solTitle: "本參考架構的應對機制",
      sol1: "雙維度動態收放：個人實跳薪點同時掛鉤「組別業績（A–F）」與「個人評級（A–F）」，好景多獎、淡市保底。",
      sol2: "小樣本三級規則：10 人以上用標準比例；5–9 人設 B 級上限 1 人並將 A 級送入跨組池；4 人以下免比例但極端評級須附實證。",
      sol3: "預算雙重防線：同步追蹤「4.0% 總額天花板」與「封頂後實際平均跳點（AA 欄）」，未簽批前即見超支預警。",
      simTitle: "互動決策沙盒：45 人虛擬中小企調薪與護欄驗證",
      simSub:
        "無需輸入任何公司資料。點選下列五項預設情境或切換全公司組織績效（Org A–F），即時觀察加薪池收放、小樣本規則攔截與預算緩衝（純瀏覽器本地運算，零資料傳輸）。",
      btnS1: "情境 1：基準全員 C 級",
      btnS2: "情境 2：3 人微型組極端評級",
      btnS3: "情境 3：6 人小組超限＋A 級入池",
      btnS4: "情境 4：15 人大組超限＋頂點封頂",
      btnS5: "情境 5：校準達標均衡分佈",
      lblOrgSwitch: "一鍵測試全公司組織績效（Org Rating）：",
      panelBudget: "1. 全公司預算與成本摘要",
      lblPayroll: "現時月薪總額（45 人）",
      lblMonthlyInc: "實際每月加薪總額",
      lblAnnualInc: "全年新增固定薪酬（×12）",
      lblCeiling: "4.0% 預算天花板／結餘",
      lblUsage: "天花板使用率",
      panelSteps: "2. 預算中性與組池水位",
      lblEffStep: "封頂後實際均跳 (AA)",
      lblNomStep: "矩陣名義均跳 (P)",
      lblBaselineStep: "標準分佈基準線",
      lblNeutralStatus: "預算中性檢核",
      lblPoolSum: "組別池理論總上限",
      panelGuardrails: "3. 確定性規則護欄輸出",
      lblPlainTakeaway: "白話管理重點：",
      lblTechTakeaway: "規則引擎與審計機制：",
      workbenchTitle: "進階互動試算與中小企即用範本",
      detDeptTitle: "1. 六個通用部門即時監控矩陣（可獨立微調各部門 Org Rating）",
      detDeptDesc: "刻意涵蓋 15 / 9 / 7 / 6 / 5 / 3 人三級邊界，直接切換單一部門表現即可見組池與小樣本規則變化。",
      btnReset: "重設基準 (Org=C × Ind=C)",
      thDept: "部門",
      thHeadcount: "人數",
      thTier: "規則分級",
      thOrg: "組別績效",
      thPoolCap: "組池上限",
      thActualSpend: "實際月加薪",
      thAbRule: "A / B 規則",
      thAbActual: "實評 A / B",
      thStatus: "檢核狀態",
      detEmpTitle: "2. 45 名虛擬員工逐人明細表（含 EMP-005 頂點封頂與 EMP-028 非薪點制示範）",
      lblDeptFilter: "篩選部門：",
      empHint: "可直接修改個人評級 A–F 或填入特批跳點，即時連動上方儀表板。",
      thEmpId: "編號",
      thEmpName: "姓名",
      thDeptShort: "部門",
      thRankPt: "職級／原Pt",
      thCurSal: "現時月薪",
      thIndRating: "個人績效",
      thOverride: "特批Pt",
      thSteps: "名義／生效Pt",
      thNewSal: "新月薪／月增",
      thRowAlert: "規則提示",
      detToolTitle: "3. 想拿回公司用？自訂團隊規模快速試算與範本下載",
      detToolDesc: "輸入貴公司某個部門的約略人數、平均月薪與目標預算比例，於瀏覽器本地即時估算適用小樣本分級與月度預算天花板（絕不上傳）。",
      lblCustomN: "團隊人數 (N)",
      lblCustomSal: "平均月薪 (HK$)",
      lblCustomOrg: "預期組別績效",
      lblCustomCap: "目標預算天花板 (%)",
      btnDownloadXlsx: "下載去敏化 SME Excel 範本 (.xlsx)",
      btnExportCsv: "匯出目前試算結果 (.csv · 防公式注入)",
      xlsxRecalcNote:
        "備註：.xlsx 範本由 Python 讀取 SSOT JSON 自動生成並寫入原生公式（零 VBA 巨集），不預存公式快取，請使用 Microsoft Excel 或 LibreOffice Calc 打開以自動重算。",
      deepTitle: "技術架構、法規適用性與資安邊界",
      det1Title: "1. 脫敏技術藍圖與管治文件（Schemas, Flows, Config & Governance）",
      det1Desc: "所有企業識別、員工資料與內部表單編號均已清洗為通用 Demo 佔位符，完整保留可驗證的資料合約與計算規則：",
      linkPolicy: "單一事實來源（SSOT）政策參數與二維跳點矩陣",
      linkPolicySchema: "政策參數 JSON Schema 資料合約",
      linkRosterSchema: "去敏化員工名冊 JSON Schema 資料合約",
      linkFlow: "選配 M365 輕量簽核與唯讀歸檔脫敏藍圖",
      linkGovDoc: "全球法規適用性評估、非 AI 判定與責任邊界文件",
      linkSecDoc: "資安防護配置與靜態代管平台邊界聲明",
      det2Title: "2. 國際標準與法規適用性矩陣",
      det2Disclaimer:
        "本專案為純確定性、非 AI 之技術參考實作（Reference Implementation），並非已獲認證之管理體系。以下客觀列明各項中外標準與法規之控制目標對齊參考與明確不適用範圍：",
      thFramework: "法規／標準",
      thApplicability: "適用定性",
      thRationale: "控制目標對齊與責任邊界說明",
      fw1Name: "ISO/IEC 27001:2022（資訊安全）",
      fw1Status: "控制目標對齊參考",
      fw1Note:
        "技術設計支援資料最小化、零對外傳輸（CSP）與防 CSV 公式注入；認證屬於組織整體 ISMS 範疇，採用方須自行落實終端加密、檔案權限隔離與備份管控。",
      fw2Name: "ISO/IEC 27701 / 香港 PDPO / GDPR / 中國內地個保法",
      fw2Status: "設計支援／部署端適用",
      fw2Note:
        "本靜態展示頁僅含虛擬資料且不收集個資；企業將範本用於真實員工調薪時，採用方（Data User / Controller）須遵守當地個資原則與跨境規定。本流程強制人工評核、跨組校準與簽批，不構成 GDPR 第 22 條純自動化決策。",
      fw3Name: "EU AI Act / ISO/IEC 42001:2023",
      fw3Status: "明確不適用（非 AI）",
      fw3Note:
        "全流程屬確定性算術公式與查表矩陣，不含機器學習或 LLM 推論，依 EU AI Act 第 3(1) 條及序言第 12 條排除於 AI 系統定義之外；僅於日後二次開發接入 AI 評分模組時始須重估高風險義務。",
      fw4Name: "國家網信辦（CAC）生成式 AI／算法規定",
      fw4Status: "明確不適用（Out of Scope）",
      fw4Note:
        "不含生成式 AI、深度合成或互聯網算法推薦，亦非面向公眾服務；若涉及內地員工薪酬跨境傳輸，由採用企業另行評估《個人信息保護法》路徑。",
      det3Title: "3. 展示頁資安防護與代管平台邊界（Security Posture）",
      sec1: "嚴格內容安全政策（CSP）：設定 default-src 'none' 並顯式封鎖 connect-src、object-src 與 media-src，無 unsafe-inline，亦無任何外部 CDN、字體或追蹤請求。",
      sec2: "無持久化狀態與 DOM 防護：不設 Cookie、localStorage 或 sessionStorage；字典與規則引擎經深層凍結（Object.freeze）唯讀，全站僅使用 textContent 與安全 DOM API，無 innerHTML 注入面。",
      sec3: "CSV 公式注入防護與代管邊界：匯出 CSV 自動將 = + - @ 開頭欄位加上單引號轉義；GitHub Pages 不支援自訂 HTTP 回應標頭（如 frame-ancestors），故不在 <meta> 宣告無效指令，企業內網自建部署時應於反向代理層補齊。",
      footerLeft: "© 2026 EnterpriseDemo-MeritCalibration • Sanitized Non-AI Reference Implementation (v1.2.0) • MIT License",
      footerDisclaimer:
        "免責聲明：本專案為中小企薪酬管治與規則工程示範而設之脫敏參考實作（Enterprise Demo），所有員工、薪點與部門均為虛擬佔位符，不構成法律、僱傭、稅務或審計意見。",
      footerLink: "查看 GitHub 原始碼與管治文件",
      // Dynamic runtime strings
      allDeptsOpt: "全部部門（45 人）",
      poolNoteOver: "註：6 個部門理論加薪池總水位高於 4.0% 天花板，屬各組理論封頂水位；實際預算以「實際月加薪」及「AA 封頂後均跳」雙重檢核為準。",
      poolNoteWithin: "組池理論水位低於 4.0% 預算天花板，整體財務空間充裕。",
      neutralPass: "符合基準",
      neutralWarn: "高於基準",
      ceilingBuf: "餘",
      ceilingOver: "超",
      allGuardrailsPass: "全部確定性護欄均無異常或待處理提示。",
      ruleExempt: "豁免 (極端需實證)",
      ruleTier2: "A入池 / B≤1"
    },
    en: {
      pageTitle: "SME 2D Merit Matrix & Calibration | EnterpriseDemo-MeritCalibration",
      pageDesc:
        "Zero-extra-license, strictly non-AI SME two-dimensional merit matrix and small-sample governance reference implementation with interactive sandbox and macro-free Excel template.",
      toggleBtn: "繁體中文",
      brandTitle: "2D Merit Calibration System",
      eyebrow: "SME Compensation Governance • Deterministic Non-AI Reference (Demo-Form-MC01)",
      heroTitle: "In 30 Seconds: How a 45-Person SME Delivers Fair, Differentiated Pay Raises Within Budget",
      heroLead:
        "Annual pay reviews in SMEs often stumble on controlling payroll in lean years and applying percentage quotas to small teams. Built with zero extra software licenses and zero AI inference, this reference pairs an Organization × Individual step matrix with 3-tier small-sample guardrails and a macro-free Excel template.",
      chipArch: "SME Lightweight • Zero Extra License",
      chipControl: "Control-Mapped: ISO 27001 / 27701",
      chipNonAi: "Deterministic Rules • Non-AI",
      chipCsp: "Strict CSP • Zero Network Egress",
      painTitle: "Common SME Pay-Review Challenges",
      pain1: "Linking raises only to individual scores risks rigid payroll inflation in downturns, while flat raises fail to retain top contributors.",
      pain2: "Applying a strict 5% A-grade cap to a 3–8 person team produces fractional slots (e.g., 0.3), sparking disputes and perceived unfairness.",
      pain3: "Pay-capped senior staff and ungraded specialists are easily miscalculated, causing late-stage budget overruns.",
      solTitle: "Governance Mechanisms in This Reference",
      sol1: "Two-Dimensional Scaling: Actual step progression links Organization Rating (A–F) with Individual Rating (A–F) so pools expand in strong years and tighten automatically in lean years.",
      sol2: "3-Tier Small-Sample Rules: Teams ≥10 use standard caps; teams of 5–9 cap B-grades at 1 and route A-grades to a cross-team calibration pool; teams ≤4 are cap-exempt with mandatory substantiation for extreme grades.",
      sol3: "Dual Budget Guardrails: Tracks both the 4.0% payroll ceiling and post-cap effective average steps (Col AA) before executive sign-off.",
      simTitle: "Interactive Decision Sandbox: 45-Person Synthetic SME & Guardrail Verification",
      simSub:
        "No data entry required. Pick any preset scenario below or switch company-wide Organization Rating (A–F) to inspect pool scaling, small-sample guardrails, and budget buffer (100% local browser execution).",
      btnS1: "Case 1: Baseline All-C",
      btnS2: "Case 2: 3-Person Micro-Team Extremes",
      btnS3: "Case 3: 6-Person B-Cap & A-Pool",
      btnS4: "Case 4: 15-Person Breach & Pay Cap",
      btnS5: "Case 5: Calibrated Distribution",
      lblOrgSwitch: "Test Company-Wide Org Rating:",
      panelBudget: "1. Company Payroll & Budget Summary",
      lblPayroll: "Current Monthly Payroll (45)",
      lblMonthlyInc: "Actual Monthly Increase",
      lblAnnualInc: "Annualized Fixed Cost (×12)",
      lblCeiling: "4.0% Ceiling / Buffer",
      lblUsage: "Ceiling Utilization",
      panelSteps: "2. Budget Neutrality & Pool Watermark",
      lblEffStep: "Effective Avg Step (Col AA)",
      lblNomStep: "Nominal Matrix Avg (Col P)",
      lblBaselineStep: "Standard Weighted Baseline",
      lblNeutralStatus: "Budget-Neutral Check",
      lblPoolSum: "Theoretical Dept Pool Sum",
      panelGuardrails: "3. Deterministic Rule Guardrails",
      lblPlainTakeaway: "Plain-Language Management Takeaway:",
      lblTechTakeaway: "Rule Engine & Audit Mechanics:",
      workbenchTitle: "Interactive Workbench & Take-Home SME Template",
      detDeptTitle: "1. Six Generic Departments Monitor (Adjust Individual Dept Org Ratings)",
      detDeptDesc: "Deliberately spans 15 / 9 / 7 / 6 / 5 / 3 headcount boundaries across Tiers 1–3. Adjust any department's Org Rating to see live pool impacts.",
      btnReset: "Reset Baseline (Org=C × Ind=C)",
      thDept: "Dept",
      thHeadcount: "Staff",
      thTier: "Governance Tier",
      thOrg: "Org",
      thPoolCap: "Pool Cap",
      thActualSpend: "Actual Inc.",
      thAbRule: "A / B Rule",
      thAbActual: "Actual A / B",
      thStatus: "Rule Status",
      detEmpTitle: "2. 45 Synthetic Staff Roster (Includes EMP-005 Pay Cap & EMP-028 Ungraded Fallback)",
      lblDeptFilter: "Filter Dept:",
      empHint: "Edit any individual rating (A–F) or enter an override step to recalculate live.",
      thEmpId: "ID",
      thEmpName: "Name",
      thDeptShort: "Dept",
      thRankPt: "Rank / Pt",
      thCurSal: "Current Pay",
      thIndRating: "Ind. Rating",
      thOverride: "Override",
      thSteps: "Nom / Eff Pt",
      thNewSal: "New Pay / Inc.",
      thRowAlert: "Rule Prompt",
      detToolTitle: "3. Taking It Back to Your Company? Quick Team Estimator & Template Download",
      detToolDesc: "Enter your own team size, average monthly pay, and target budget cap to preview applicable small-sample rules locally (zero upload).",
      lblCustomN: "Team Headcount (N)",
      lblCustomSal: "Avg Monthly Pay (HK$)",
      lblCustomOrg: "Expected Org Rating",
      lblCustomCap: "Target Budget Cap (%)",
      btnDownloadXlsx: "Download Sanitized SME Excel Template (.xlsx)",
      btnExportCsv: "Export Current View (.csv • Formula-Safe)",
      xlsxRecalcNote:
        "Note: The macro-free .xlsx is generated from SSOT JSON with native Excel formulas (no cached values); open in Microsoft Excel or LibreOffice Calc to auto-recalculate.",
      deepTitle: "Technical Architecture, Regulatory Applicability & Security Boundaries",
      det1Title: "1. Sanitized Blueprints & Governance Docs (Schemas, Flows, Config & Governance)",
      det1Desc: "All organizational identities, employee records, and form codes are replaced with generic Demo placeholders while preserving verifiable contracts and formulas:",
      linkPolicy: "Single Source of Truth (SSOT) policy parameters and 2D merit matrix",
      linkPolicySchema: "JSON Schema data contract for policy parameters",
      linkRosterSchema: "JSON Schema data contract for de-identified employee rosters",
      linkFlow: "Optional sanitized M365 lightweight approval & PDF archiving blueprint",
      linkGovDoc: "Global regulatory applicability assessment, Non-AI determination & shared responsibility",
      linkSecDoc: "Security posture controls and static hosting platform boundaries",
      det2Title: "2. International Standards & Regulatory Applicability Matrix",
      det2Disclaimer:
        "This repository is a deterministic, strictly Non-AI technical Reference Implementation—not a certified organizational management system. Control alignments and explicit out-of-scope boundaries are listed below:",
      thFramework: "Framework / Statute",
      thApplicability: "Applicability",
      thRationale: "Control Alignment & Responsibility Boundaries",
      fw1Name: "ISO/IEC 27001:2022 (Information Security)",
      fw1Status: "Control-Mapped Reference",
      fw1Note:
        "Supports data minimization, zero-egress browser execution (CSP), and CSV injection neutralization. Certification applies to an organization's ISMS; adopters remain responsible for endpoint encryption, access controls, and backups.",
      fw2Name: "ISO/IEC 27701 / HK PDPO / GDPR / PRC PIPL",
      fw2Status: "Design Support / Adopter Scope",
      fw2Note:
        "This static page holds synthetic data only and collects no PII. When populated with real staff data, adopting employers act as Data Users / Controllers under local privacy laws. Mandatory human rating, calibration, and sign-off avoid GDPR Art. 22 solely automated decisions.",
      fw3Name: "EU AI Act / ISO/IEC 42001:2023",
      fw3Status: "Explicitly Not Applicable (Non-AI)",
      fw3Note:
        "100% deterministic arithmetic and lookup matrices with zero ML/LLM inference, excluded from the AI system definition under EU AI Act Art. 3(1) & Recital 12. Re-assessment is needed only if derivative builds add AI scoring.",
      fw4Name: "China CAC GenAI / Algorithm Rules",
      fw4Status: "Explicitly Not Applicable (Out of Scope)",
      fw4Note:
        "Contains no generative AI, deep synthesis, or public algorithmic recommendation. Cross-border payroll transfers involving Mainland China remain subject to adopter PIPL compliance.",
      det3Title: "3. Static Demo Security Posture & Hosting Platform Boundaries",
      sec1: "Strict Content Security Policy (CSP): Enforces default-src 'none' with explicit connect-src, object-src, and media-src blocks, zero unsafe-inline, and zero external CDNs or trackers.",
      sec2: "Stateless & DOM-Hardened: Sets no cookies or web storage; dictionaries and engine APIs are deeply frozen via Object.freeze; UI renders strictly through textContent and safe DOM APIs without innerHTML or inline style writes.",
      sec3: "CSV Injection Defense & Hosting Boundary: CSV exports quote-prefix =, +, -, @ triggers. GitHub Pages does not allow custom HTTP headers (e.g., frame-ancestors), so ineffective <meta> directives are omitted; self-hosted deployments should set them at the reverse proxy.",
      footerLeft: "© 2026 EnterpriseDemo-MeritCalibration • Sanitized Non-AI Reference Implementation (v1.2.0) • MIT License",
      footerDisclaimer:
        "Disclaimer: This repository is a sanitized Enterprise Demo built for SME compensation governance and deterministic rule engineering demonstration. All names, pay points, and departments are synthetic placeholders and do not constitute legal, employment, tax, or audit advice.",
      footerLink: "View GitHub Repository & Governance Docs",
      // Dynamic runtime strings
      allDeptsOpt: "All Departments (45 Staff)",
      poolNoteOver: "Note: Sum of theoretical dept pools exceeds the 4.0% ceiling; actual budget discipline is governed by Actual Monthly Increase and post-cap Effective Avg Step (AA).",
      poolNoteWithin: "Theoretical department pool sum sits within the 4.0% budget ceiling.",
      neutralPass: "Within Baseline",
      neutralWarn: "Above Baseline",
      ceilingBuf: "Buf",
      ceilingOver: "Over",
      allGuardrailsPass: "All deterministic guardrails passed with zero breaches or pending prompts.",
      ruleExempt: "Exempt (Substantiate Extremes)",
      ruleTier2: "A→Pool / B≤1"
    }
  };

  const MERIT_DATA = deepFreeze({
    policy: POLICY,
    employees: SYNTHETIC_EMPLOYEES,
    scenarios: SCENARIOS,
    i18n: I18N
  });

  if (typeof module !== "undefined" && module.exports) {
    module.exports = MERIT_DATA;
  }
  if (typeof globalThis !== "undefined" && !Object.prototype.hasOwnProperty.call(globalThis, "MERIT_DATA")) {
    Object.defineProperty(globalThis, "MERIT_DATA", {
      value: MERIT_DATA,
      writable: false,
      configurable: false
    });
  }
})();
