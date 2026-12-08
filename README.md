# EnterpriseDemo-MeritCalibration

**Two-Dimensional Merit Matrix & Small-Sample Governance Reference Implementation**

**二維績效調薪校準系統（中小企輕量零授權參考實作）**

* **Interactive Sandbox (GitHub Pages):** `https://jackylawck.github.io/EnterpriseDemo-MeritCalibration/`
* **Standard Excel Template:** [`templates/SME_Merit_Calibration_Template.xlsx`](templates/SME_Merit_Calibration_Template.xlsx)
* **Reference Form Code:** `Demo-Form-MC01` | **Schema Version:** `v1.2.0`
* **System Nature:** 100% Deterministic Rule-Based Engine (**Zero AI / ML / LLM**)
* **Privacy & Security Posture:** Zero-egress, zero-persistence by design; all calculations execute locally in browser memory or offline spreadsheets (`default-src 'none'` / `connect-src 'none'`).

## 1. Executive Summary & Problem Statement | 業務背景與架構定位

### English

Small and medium enterprises (typically under 100 headcount) face three recurring governance challenges during annual merit reviews:

1. **Financial Rigidity of Single-Axis Reviews:** Linking pay increases solely to individual appraisal scores risks rigid payroll expansion when business performance softens, whereas flat across-the-board raises fail to differentiate top contributors.
2. **Small-Sample Quota Distortion:** Most SME departments consist of 3 to 9 staff. Directly enforcing standard percentage distribution caps (e.g., an A-grade ceiling of 5%) produces fractional slot deficits (such as 0.3 slots), undermining rating credibility and procedural fairness.
3. **Maintenance Overhead of Heavyweight Systems:** Deploying dedicated cloud databases or complex row-level permission architectures for sub-100 teams introduces disproportionate maintenance overhead. During live calibration sessions, leadership and HR require a transparent, immediately verifiable calculation model.

To balance policy discipline with operational practicality, this repository provides a **lightweight, dual-track reference implementation**:

* **Interactive Decision Sandbox (`index.html`):** Zero login and zero data upload. Pre-loaded with a **45-person synthetic SME case (6 generic departments: 15 / 9 / 7 / 6 / 5 / 3 staff)**, enabling stakeholders to test Organization Ratings (`A–F`), inspect small-sample guardrails, and verify budget neutrality in the browser.
* **Macro-Free Governance Excel Template (`templates/SME_Merit_Calibration_Template.xlsx`):** Built exclusively with native Excel formulas (Workbook Defined Name dropdowns, two-dimensional `INDEX/MATCH`, Rank Pay Cap clamping, geometric fallback rounding for ungraded roles, and conditional formatting).
* **Single Source of Truth (SSOT):** All rating thresholds, step matrices, and small-sample rules are centrally maintained in [`config/policy-params.json`](config/policy-params.json), keeping the spreadsheet, web sandbox, and automated unit tests aligned.

### 繁體中文

中小型企業（編制通常在 100 人以下）在執行年度績效調薪時，普遍面臨三項管理與治理挑戰：

1. **單一維度掛鉤的財務剛性：** 調薪幅度若僅與個人績效掛鉤，在營運承壓時容易造成固定薪酬成本剛性膨脹；若改採齊頭式調整，則難以體現高績效骨幹的報酬差異化。
2. **小樣本團隊的配額失真：** 中小企多由 3 至 9 人的小型業務或支援團隊組成，若直接套用百分比強制分佈（如 A 級上限 5%），會產生「不足 1 個名額」的計算僵局，影響評核公信力與程序公平。
3. **重型系統的維護門檻：** 為百人以下組織建置獨立的雲端資料庫或複雜權限隔離系統，往往帶來過高的維護成本與操作阻力；管理層與人力資源部門在實際校準會議中，更需要透明、即時可驗證的試算載體。

為兼顧制度嚴謹度與實務落地效率，本專案採取務實的「輕量雙軌」參考實作（Architectural Restraint）：

* **互動決策沙盒（`index.html`）：** 零登入、零資料上傳。內建 **45 人虛擬中小企案例（6 個通用部門：15 / 9 / 7 / 6 / 5 / 3 人）**，支援即時切換組織績效（Org A–F）與預設情境，呈現加薪池收放與小樣本規則護欄。
* **無 VBA 治理級 Excel 範本（`templates/SME_Merit_Calibration_Template.xlsx`）：** 純原生 Excel 公式（活頁簿命名範圍下拉選單、二維 `INDEX/MATCH`、職級頂點封頂、非薪點制幾何估算與紅綠燈條件格式），開箱即用。
* **單一事實來源（SSOT）：** 所有評級門檻、二維矩陣與小樣本規則統一維護於 [`config/policy-params.json`](config/policy-params.json)，確保試算表、網頁沙盒與自動化單元測試口徑一致。

## 2. Core Governance & Control Design | 核心規則與內控設計

| Governance Pillar<br>治理支柱 | Operational Purpose<br>管理與業務目標 | Deterministic Rule & Technical Implementation<br>底層規則與工程實作 |
| :--- | :--- | :--- |
| **2D Merit Matrix (Scheme B)**<br>二維績效連動矩陣 | Scale individual step progression by both organizational performance (`A–F`) and individual rating (`A–F`), expanding pools in strong years and protecting baseline budgets in lean cycles. | `meritMatrix` (strictly decreasing by 1 point per tier across Org `A–F` × Ind `A–F`) + native Excel `INDEX/MATCH` |
| **Constrained Distribution**<br>上限封頂＋中段浮動 | Cap extreme top (`A ≤ 5%`, `B ≤ 20%`) and bottom (`E+F ≤ 10%`) shares while allowing the core `C` band to float (`40–75%`), preventing artificial forced-ranking distortion. | `distributionChecks` + company-wide policy threshold indicators |
| **3-Tier Small-Sample Rules**<br>小樣本三級治理規則 | • **Tier 1 ($N \ge 10$):** Standard percentage caps.<br>• **Tier 2 ($5 \le N \le 9$):** Fixed B-grade cap of 1; A-grade candidates route to a 15–20 person cross-team calibration pool (**routing prompt**, not a breach).<br>• **Tier 3 ($N \le 4$):** Percentage caps exempted; extreme ratings (`A/B/E/F`) require written substantiation and skip-level review. | `evaluateTier(N)` + department status summary formula scanning row-level substantiation flags (`A/B/E/F`) |
| **Dual-Track Budget Neutrality**<br>預算中性雙重防線 | Track both the `4.0%` payroll ceiling and post-cap effective average steps, clamping salaries at Rank maximum points and flagging overflow steps for lump-sum bonus review. | Distinguishes nominal matrix steps (`Col P`) from post-cap effective steps (`Col AA`); enforces `AA <= Baseline + ε` |
| **Graceful Fallback & Sanitization**<br>平滑降級與防注入 | Estimate ungraded specialists via geometric progression rounded to tens, and neutralize spreadsheet formula triggers during CSV export. | `ROUND(Salary × (1+1.5%)^Pt, -1)` + `sanitizeCsvCell()` quote-prefixing `= + - @ \t \r` |

## 3. Repository Structure | 專案目錄結構

```text
EnterpriseDemo-MeritCalibration/
├── index.html                                  # Root interactive sandbox (Strict CSP, EN/ZH toggle, JSON-LD SEO)
├── assets/
│   ├── css/style.css                           # Self-contained enterprise stylesheet (zero external CDNs)
│   └── js/
│       ├── i18n.js                             # Deep-frozen (Object.freeze) bilingual dictionary, 45-staff data & SSOT config
│       ├── rule-engine.js                      # Pure deterministic rule engine + CSV formula-injection sanitizer
│       └── app.js                              # UI controller (safe DOM APIs, URL query state sync)
├── config/
│   └── policy-params.json                      # Single Source of Truth (SSOT) policy parameters (v1.2.0)
├── schemas/
│   ├── policy-params.schema.json               # JSON Schema data contract for policy parameters
│   └── employee-roster.schema.json             # JSON Schema data contract for de-identified employee rosters
├── flows/
│   ├── calibration-decision-flow.md            # End-to-end decision flowchart & human-in-the-loop checkpoints
│   └── lightweight-approval-flow.sample.json   # Optional sanitized M365 approval & read-only PDF archive blueprint
├── scripts/
│   └── build_template.py                       # Reproducible builder generating the macro-free .xlsx from JSON
├── templates/
│   └── SME_Merit_Calibration_Template.xlsx     # Ready-to-use 45-staff synthetic template (Demo-Form-MC01)
├── tests/
│   └── rule-engine.test.mjs                    # Zero-dependency Node.js (`node:test`) boundary & parity test suite
├── docs/
│   └── GOVERNANCE_AND_APPLICABILITY.md         # Regulatory applicability matrix, Non-AI determination & shared responsibility
├── SECURITY.md                                 # Security posture controls & static hosting boundaries
├── LICENSE                                     # MIT License
└── package.json

```

## 4. Build & Automated Verification | 本機建置與自動化驗證

When updating policy parameters, modify **`config/policy-params.json`** only, then rebuild and run the test suite:

修改任何政策參數時，僅須調整 **`config/policy-params.json`**，再執行下列指令重新生成範本並驗證：

```bash
# 1. Regenerate the de-identified Excel template (requires Python 3 & openpyxl)
python3 scripts/build_template.py

# 2. Run the zero-dependency boundary & parity test suite (requires Node.js >= 18)
npm test

```

### Technical Notes | 技術備註

* **Excel Formula Recalculation:** `scripts/build_template.py` writes native Excel formulas, Workbook Defined Names (`RatingLabels`), and conditional formatting rules via `openpyxl` without pre-calculating cached values. Open `.xlsx` in Microsoft Excel or LibreOffice Calc to automatically recalculate all cells.
* **Unit Test Scope:** `tests/rule-engine.test.mjs` verifies the deterministic JavaScript rule engine and SSOT parameter parity (`N=4→5`, `N=9→10`, Rank Pay Cap clamping, ungraded `ROUND(..., -1)`, pool `ROUNDUP(..., -1)`, budget-neutral `ε` bounds, and CSV injection sanitization), rather than uncached `.xlsx` cell values.

## 5. Regulatory Scope, Security & Legal Boundaries | 法規適用邊界、資安與免責聲明

* **Strictly Non-AI Deterministic Scope:** This project contains **no AI, machine learning, or LLM inference**. AI-specific frameworks—including the **EU AI Act** (excluded under Article 3(1) & Recital 12), **ISO/IEC 42001:2023**, and **PRC CAC generative/algorithmic regulations**—are explicitly **Not Applicable (N/A)**.
* **Reference Implementation Only (Anti-Overclaiming):** International management system standards (such as ISO/IEC 27001 and ISO/IEC 27701) certify an organization's management system and operational controls, not standalone open-source code. This repository supports technical control hygiene only and does not confer legal or ISO certification.
* **Adopter Privacy & Labour Responsibility:** The public repository contains synthetic placeholder data only. Organizations populating the template with real employee data act as Data Users / Controllers under applicable privacy statutes (e.g., **Hong Kong PDPO Cap. 486**, **GDPR**, **PRC PIPL**) and local employment laws.
* **Supporting Governance Documents:**
* Regulatory Applicability Matrix & Shared Responsibility: [`docs/GOVERNANCE_AND_APPLICABILITY.md`](https://www.google.com/search?q=docs/GOVERNANCE_AND_APPLICABILITY.md)
* Security Controls & Static Hosting Boundaries: [`SECURITY.md`](SECURITY.md)
* Open-Source License & Non-Reliance Disclaimer: [`LICENSE`](https://www.google.com/search?q=LICENSE)



```[cite: 1]

---

### 操作步驟與確認方式

<Steps>
  <Step title="貼上內容至編輯器">
    在瀏覽器的 GitHub 頁面中，點擊第 `1` 行 `Enter file contents here` 的位置，按 `Ctrl + V`（Mac 為 `Cmd + V`）貼上剛才複製的內容[cite: 2]。
    *Verification:* 編輯框內出現完整文字，且不再顯示灰色的 `Enter file contents here` 提示字樣。
  </Step>
  <Step title="切換預覽檢查排版">
    點擊編輯器左上角的 **Preview** 分頁按鈕[cite: 2]。
    *Verification:* 確認第 2 節的「核心規則與內控設計」完整顯示為三欄式表格，且數學符號（如 $N \ge 10$）與超連結皆正常呈現。
  </Step>
  <Step title="提交變更 (Commit)">
    確認無誤後，點擊右上角綠色的 **Commit changes...** 按鈕，並在彈出視窗中再次點擊 **Commit changes** 儲存至 `main` 分支[cite: 2]。
    *Verification:* 頁面自動跳轉回儲存庫首頁，下方能直接看到渲染完成的雙語 README 說明文件。
  </Step>
</Steps>

