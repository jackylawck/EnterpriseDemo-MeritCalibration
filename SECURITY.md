# Security Policy & Threat Boundaries | 安全政策與技術邊界說明

## 1. Architecture Security Posture | 架構安全設計原則

`EnterpriseDemo-MeritCalibration` is designed as a **zero-backend, client-side governance sandbox** paired with a **macro-free (zero-VBA) Excel template**:

- **Zero Network Egress by Design (設計上不對外傳輸)：** `demo/index.html` enforces a strict Content Security Policy (`default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'`). All calculations execute locally in browser memory with no `fetch()`, `XMLHttpRequest`, analytics trackers, or external CDNs.
- **Zero Persistence by Design (設計上不持久化留存)：** The sandbox does not write to `localStorage`, `sessionStorage`, `IndexedDB`, or cookies. Refreshing the page clears all in-memory state.
- **DOM XSS Mitigation (防範跨站腳本)：** Zero inline `<script>`, zero inline `<style>`, zero `eval()`, and zero `innerHTML` usage; all dynamic UI elements are rendered via safe DOM APIs (`createElement` / `textContent`).
- **CSV Formula Injection Neutralization (防範 CSV 公式注入)：** `sanitizeCsvCell()` prefixes cells starting with `=`, `+`, `-`, `@`, `\t`, or `\r` with a single quote (`'`) before RFC 4180 escaping.
- **Macro-Free Excel Distribution (零 VBA 巨集範本)：** `templates/SME_Merit_Calibration_Template.xlsx` uses native Excel formulas and Workbook Defined Names only—no VBA macros or external data connections.

---

## 2. Explicit Security Boundaries (What This Tool Does NOT Protect Against) | 安全邊界聲明

To avoid over-claiming, users and auditors should note the following out-of-scope threats:

1. **Endpoint & Browser Compromise (終端裝置風險)：** Client-side execution cannot protect against malware, screen capture, or malicious browser extensions already installed on the user's device.
2. **Hosting Header Enforcement (`frame-ancestors`)：** GitHub Pages does not allow custom HTTP response headers; `frame-ancestors 'none'` is ignored inside HTML `<meta>` tags. Organizations self-hosting the sandbox should add `Content-Security-Policy: frame-ancestors 'none'` at the web server / reverse proxy layer.
3. **Spreadsheet File Protection (離線檔案管控)：** Once downloaded and populated with real employee salaries, `.xlsx` and `.csv` files are plain office files unless protected by the adopting organization's SharePoint/M365 sensitivity labels, file encryption, and access controls.
4. **Excel Formula Cache (公式快取重算)：** Generated `.xlsx` files do not pre-store cached calculation values; always open and recalculate in a trusted copy of Microsoft Excel or LibreOffice Calc before distribution.

---

## 3. Reporting a Vulnerability | 安全漏洞回報

- **Do not** open public GitHub issues for suspected security vulnerabilities.
- Please report security issues privately via **GitHub Private Vulnerability Reporting** (Security tab -> *Report a vulnerability*) or contact the repository maintainer directly through their GitHub profile.
- Include reproduction steps, affected file paths, and potential impact. We aim to acknowledge reports within 5 business days.

- **切勿**於公開 GitHub Issue 披露疑似安全漏洞。
- 請透過本專案 **GitHub Security 分頁之 Private Vulnerability Reporting** 功能私密回報，並附上重現步驟與受影響檔案路徑；維護者將於 5 個工作天內初步回覆。
