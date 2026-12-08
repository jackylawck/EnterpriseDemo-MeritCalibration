# Governance, Regulatory Applicability & Scope Boundary Statement
# 管治框架、法規適用性聲明與責任邊界說明

**Project / 專案名稱：** `EnterpriseDemo-MeritCalibration` (二維績效調薪校準系統)  
**Version / 版本：** `v1.1.0`  
**System Nature / 系統性質：** 100% Deterministic Rule-Based Reference Implementation & Client-Side Sandbox (**Zero AI / ML / LLM**)  
**系統定位：** 100% 確定性規則參考實作與純前端決策沙盒（**不含任何人工智能、機器學習或大語言模型元件**）

---

## 1. Executive Summary & Anti-Overclaiming Position | 核心立場與反過度定性聲明

1. **No AI Component (Zero-AI Architecture):** All calculations in this repository rely exclusively on transparent, human-defined arithmetic formulas, lookup matrices (`INDEX/MATCH`), and deterministic boundary assertions defined in `config/policy-params.json`. No probabilistic inference, machine learning, or autonomous decision-making is used.
2. **Reference Prototype, Not Organizational Certification:** International management system standards (such as ISO/IEC 27001, ISO/IEC 27701, and ISO/IEC 42001) certify an **organization's management system and operational controls**, not standalone open-source code. This repository is strictly a **reference implementation** that supports specific technical hygiene practices; adopting it alone does not confer legal or ISO certification.
3. **Synthetic Data Only:** All 45 employee records, salary scales, and department structures included in this repository are fully de-identified and synthetic.

1. **零人工智能架構（Zero-AI）：** 本專案所有運算完全建基於公開透明、由人類預先界定之算術公式、二維查表矩陣及確定性邊界規則（定義於 `config/policy-params.json`），不包含任何概率推理、機器學習訓練或自主決策邏輯。
2. **參考原型，非機構認證：** 國際管理體系標準（如 ISO/IEC 27001、ISO/IEC 27701、ISO/IEC 42001）之認證對象為「組織的整體管理體系與營運實踐」，而非單一開源程式碼。本專案僅為**支援特定技術內控實務之參考實作**，下載或使用本專案本身並不代表自動取得合規或 ISO 認證。
3. **全合成示範數據：** 本專案內建之 45 名員工、薪級點表與部門架構均為完全去敏化之虛擬基準數據，不含任何真實個人資料。

---

## 2. Regulatory & Standards Applicability Matrix | 全球法規與國際標準適用性評估

| Framework / Regulation<br>法規或標準 | Status for Public Repo<br>開源範本適用狀態 | Status When Deployed with Real Payroll Data<br>企業載入真實數據落地時 | Rationale & Scope Boundary<br>適用性依據與邊界說明 |
| :--- | :---: | :---: | :--- |
| **EU AI Act**<br>*(Regulation (EU) 2024/1689)* | **Not Applicable (N/A)**<br>不適用 | **Not Applicable (N/A)**<br>*(Unless modified to add AI)* | Under **Article 3(1) & Recital 12**, software based solely on rules defined by natural persons to automatically execute operations is excluded from the definition of an "AI system." Although **Annex III §4(b)** classifies *AI systems* used in HR promotion/performance evaluation as High-Risk, keeping this workflow 100% deterministic deliberately avoids AI regulatory risk. **Trigger condition:** If an adopter integrates an LLM or ML scoring model downstream, High-Risk obligations may apply.<br>依歐盟《人工智能法》第 3(1) 條及序言第 12 條，僅依人類定義之確定性規則執行運算的傳統軟件不屬於「AI 系統」。刻意採用零 AI 確定性規則，正是為避開附錄 III 第 4(b) 條對 HR 領域高風險 AI 的合規負擔；僅當部署方自行接入 LLM/ML 評分模組時方會觸發相關義務。 |
| **ISO/IEC 42001:2023**<br>*(AI Management System)* | **Not Applicable (N/A)**<br>不適用 | **Not Applicable (N/A)**<br>不適用 | No AI system is developed, provided, or used within this project. No AI Impact Assessment (AIIA) or Model Card is required.<br>本專案未開發、提供或使用任何 AI 系統，故不適用 ISO/IEC 42001，亦無須編製模型卡或 AI 影響評估。 |
| **CAC Regulations (PRC)**<br>*(國家網信辦：《生成式人工智能服務管理暫行辦法》、《算法推薦管理規定》、《深度合成管理規定》)* | **Not Applicable (N/A)**<br>不適用 | **Not Applicable (N/A)**<br>不適用 | This project is neither a public-facing generative AI service, nor an internet algorithmic recommendation service, nor a deep synthesis tool.<br>本專案非面向公眾之生成式 AI、非互聯網算法推薦服務、亦非深度合成技術，上述規定均不適用。 |
| **Hong Kong PDPO**<br>*(Cap. 486 香港個人資料（私隱）條例)* | **N/A to Synthetic Repo**<br>合成範本不涉及真個資 | **Applicable to Adopter**<br>部署企業須遵守 | Once an adopting Hong Kong employer populates the Excel template with real staff payroll/appraisal records, the employer acts as the **Data User** and must comply with **DPP1–DPP6** (purpose limitation, accuracy, retention limits, spreadsheet access security, and data access/correction rights).<br>當香港企業以真實員工薪酬與評核資料填寫範本時，企業作為「資料使用者」須自行遵守六項保障資料原則（DPP1–DPP6），妥善管控檔案存取權限與保留期限。 |
| **GDPR**<br>*(Regulation (EU) 2016/679)* | **N/A to Synthetic Repo**<br>合成範本不涉及真個資 | **Conditionally Applicable**<br>*(If EU/EEA staff involved)* | If processing personal data of EU/EEA employees, the adopting employer is the **Data Controller** (Art. 5 principles, Art. 6 lawful basis, Art. 32 security). Regarding **Art. 22 (Automated Decision-Making)**, this governance design mandates human-in-the-loop manager rating, calibration sessions, and executive sign-off—decisions are **not solely automated**.<br>若涉及歐盟／歐洲經濟區員工，採用企業作為資料控制者須遵守第 5、6、32 條要求。本制度強制引入主管初評、跨組校準會議與管理層核准（Human-in-the-Loop），不構成第 22 條所指「純自動化決策」。 |
| **PRC PIPL**<br>*(中華人民共和國個人信息保護法)* | **N/A to Synthetic Repo**<br>合成範本不涉及真個資 | **Conditionally Applicable**<br>*(If PRC staff / cross-border)* | If processing Mainland China employee data, the adopting employer must satisfy lawful HR management necessity (**Art. 13(2)**) and applicable cross-border transfer requirements (**Art. 38–40**) if payroll sheets are transmitted outside Mainland China.<br>若涉及中國內地員工，採用企業須符合第 13(2) 條人力資源管理必需之合法性基礎；若涉及跨境傳輸至香港或海外總部，須另行遵循第 38–40 條跨境合規路徑。 |
| **ISO/IEC 27001:2022 & ISO/IEC 27701**<br>*(InfoSec & Privacy Management)* | **Control-Mapped (Supportive Only)**<br>僅支援部分技術控制項 | **Organizational Responsibility**<br>由部署方納入體系管控 | The demo and template support technical hygiene aligned with selected controls (e.g., data minimization, zero-egress client-side execution via CSP, input/CSV injection sanitization, deterministic auditability). Full ISMS/PIMS compliance depends on the adopting firm's endpoint security, access control, backup, and retention policies.<br>本工具於設計層面支援資料最小化、零對外傳輸（CSP）、防 CSV 公式注入與確定性可重現運算；惟完整資訊安全與私隱管理仍取決於企業自身的終端加密、檔案權限隔離與留存政策。 |
| **Employment & Anti-Discrimination Laws**<br>*(e.g., HK Cap. 57, SDO, DDO, FSDO, RDO)* | **Out of Software Scope**<br>屬企業管治責任 | **Applicable to Adopter**<br>部署企業須遵守 | Merit ratings, Pay Cap treatment (e.g., lump-sum bonus conversion), and small-sample substantiation must be applied consistently and without unlawful discrimination under local labour statutes.<br>評核定級、頂點封頂處理及小樣本實證覆核，須由企業按當地僱傭條例及反歧視法例公平執行。 |

---

## 3. Shared Responsibility Model | 責任劃分邊界（開源作者 vs. 採用企業）

| Control Layer / 控制層級 | Maintainer Responsibility (This Repo)<br>本開源專案作者責任 | Adopter Responsibility (Using Real Data)<br>採用企業（部署真實數據時）責任 |
| :--- | :--- | :--- |
| **Rule Logic & Determinism** | Maintain transparent SSOT parameters (`config/policy-params.json`), pure calculation logic, and unit tests (`tests/`). | Validate that matrix weights, rounding rules, and salary caps match internal HR policy and employment contracts. |
| **Data Privacy & Storage** | Ship zero real PII; enforce strict browser CSP (`connect-src 'none'`) so the public sandbox transmits no data. | Restrict access to populated `.xlsx`/`.csv` files (password protection, folder ACLs, encryption, retention disposal). |
| **Human Oversight & Fairness** | Embed deterministic small-sample guardrails (Tier 1–3) and Pay Cap alerts. | Conduct calibration sessions, document objective substantiation for extreme ratings, and obtain formal management sign-off. |
| **Legal & Tax Compliance** | Provide reference methodology only. | Ensure statutory compliance with local labour, payroll, tax, and data protection laws. |

---

## 4. Non-Reliance & Legal Disclaimer | 非專業意見與免責聲明

- **English:** This repository, including its methodology, spreadsheets, scripts, and interactive sandbox, is provided strictly for educational, architectural demonstration, and general informational purposes. It does **not** constitute legal, employment, tax, accounting, or regulated compensation consulting advice. No attorney-client, fiduciary, or advisory relationship is created by accessing or using this repository. Adopting organizations bear sole responsibility for reviewing, customizing, validating, and ensuring legal compliance before applying any template or rule logic to actual employee compensation decisions.
- **繁體中文：** 本專案所載之方法論、試算表範本、程式碼及互動沙盒僅供教學示範、系統架構參考與一般資訊交流用途，**並不構成任何法律意見、僱傭合規諮詢、稅務建議或受規管薪酬顧問服務**。瀏覽、下載或修改本專案內容並不與作者建立任何顧問、受託或法律代理關係。任何機構在將本範本或運算邏輯應用於真實員工調薪決策前，均須自行審核、測試並確保符合當地適用法例及內部僱傭合約規定，並自行承擔全部責任。
