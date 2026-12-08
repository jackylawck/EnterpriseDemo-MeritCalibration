# Calibration Decision Flow & Control Checkpoints
# 二維績效調薪校準決策流程與內控節點（Demo-Form-MC01）

> **Architecture Scope / 架構定位：** 本流程示範適用於 100 人以下中小企之輕量化雙軌模式——**計算與校準保留於本機無 VBA 試算表／純前端沙盒，選配 Microsoft 365 標準簽核僅處理最終核准與唯讀歸檔**，不建置重型 SharePoint 薪酬主資料庫。

## 1. End-to-End Deterministic Decision Flow (Mermaid)

```mermaid
flowchart TD
    S1["1. 基準參數鎖定 (HR Admin)<br/>config/policy-params.json → Demo-Form-MC01<br/>預設 Org=C × Ind=C 基準線"] --> S2["2. 主管提交初評與實證<br/>個人評級 A–F（純人工評估，無 AI 評分）"]
    S2 --> T{"3. 小樣本三級規則判定<br/>依部門人數 N"}

    T -- "Tier 1: N ≥ 10<br/>(例: OPS 15人)" --> R1["套用標準百分比上限<br/>A ≤ 5% · B ≤ 20% · E+F ≤ 10%"]
    T -- "Tier 2: 5 ≤ N ≤ 9<br/>(例: BIZ/TECH/FIN/CS)" --> R2["B 級固定人數上限 = 1<br/>A 級觸發跨組校準池路由提示"]
    T -- "Tier 3: N ≤ 4<br/>(例: ADM 3人)" --> R3["豁免百分比限制<br/>極端評級 A/B/E/F 強制實證與隔級覆核"]

    R1 --> G1{"4. 確定性規則檢核<br/>組池上限 · 頂點封頂 · 比例門檻"}
    R2 --> G1
    R3 --> G1

    G1 -- "超出門檻 / 待路由裁決" --> CAL["5. 跨組校準會議 (Human-in-the-Loop)<br/>部門主管 + HR 協調配額調撥與實證審查"]
    CAL --> G1
    G1 -- "規則檢核通過" --> B1{"6. 預算中性與天花板覆核<br/>實際生效均跳(AA) ≤ 基準線 且 總額 ≤ 4.0%"}

    B1 -- "超出預算目標" --> CAL
    B1 -- "符合預算目標" --> APP["7. 選配 M365 輕量電子核准<br/>Standard Approvals → 轉存唯讀 PDF 歸檔"]

```

## 2. Control Checkpoints & Human-in-the-Loop Responsibilities

| 階段 | 控制目標（人話說明） | 確定性執行機制（底層實作） | 人工問責角色（Human-in-the-Loop） |
| --- | --- | --- | --- |
| **Stage 1** | 防止各組各自改動計分或加薪表 | SSOT `config/policy-params.json` 統一驅動 `.xlsx` 與 JS 規則引擎 | HR Admin 鎖定年度矩陣與目標天花板 |
| **Stage 3** | 避免小團隊因人數太少計出不公平名額 | `evaluateTier(N)` 自動切換 Tier 1 / Tier 2 / Tier 3 護欄 | 部門主管為極端評級提交客觀績效實證 |
| **Stage 4** | 處理頂點封頂及非薪點制員工 | `MIN(RankCap, Pt + Step)` 計算 `AA` 生效跳點；非薪點制採幾何進十位估算 | HR 覆核已達頂點員工之一次性獎金方案 |
| **Stage 6** | 守住公司整體薪酬預算紅線 | 檢核總月增支出 `<= 4.0%` 天花板，且封頂後平均跳點 `AA <= Baseline + ε` | 財務與管理層審視全年固定成本影響 |
| **Stage 7** | 確保最終定案留有可追溯核准紀錄（選配） | `lightweight-approval-flow.sample.json`（僅用標準 M365 連接器） | `director@companydemo.com` 核准並歸檔唯讀 PDF |
