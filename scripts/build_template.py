import json
import math
import os
from decimal import Decimal, ROUND_HALF_UP
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.workbook.defined_name import DefinedName
from openpyxl.formatting.rule import CellIsRule, FormulaRule
from openpyxl.chart import BarChart, Reference


def excel_round(value, ndigits=0):
    """Exact Excel ROUND semantics (half away from zero)."""
    d = Decimal(str(value))
    if ndigits >= 0:
        quant = Decimal("1").scaleb(-ndigits)
        res = d.quantize(quant, rounding=ROUND_HALF_UP)
        return float(res) if ndigits > 0 else int(res)
    else:
        factor = Decimal("10") ** (-ndigits)
        res = (d / factor).quantize(Decimal("1"), rounding=ROUND_HALF_UP) * factor
        return int(res)


def load_policy(path="config/policy-params.json"):
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def build_synthetic_employees():
    """
    45 de-identified synthetic employees across 6 generic SME departments:
    OPS (15), BIZ (9), TECH (7), FIN (6), CS (5), ADM (3).
    Includes 1 employee at Rank top point (EMP-005) and 1 ungraded '-' specialist (EMP-028)
    to demonstrate Pay Cap protection and geometric fallback rounding.
    """
    return [
        # OPS: 15 people (Tier 1: N >= 10)
        ("EMP-001", "Alex Chan", "陳子軒", "OPS", "營運部", "高級經理", "R9", "G14", 136),
        ("EMP-002", "Bella Wong", "黃詠琳", "OPS", "營運部", "經理", "R8", "G12", 116),
        ("EMP-003", "Chris Lee", "李俊傑", "OPS", "營運部", "經理", "R8", "G12", 112),
        ("EMP-004", "Doris Lam", "林嘉欣", "OPS", "營運部", "助理經理", "R7", "G11", 102),
        ("EMP-005", "Eric Ng", "吳浩然", "OPS", "營運部", "管理", "R5", "G10", 100),  # At R5 top point (100)
        ("EMP-006", "Fiona Ho", "何思敏", "OPS", "營運部", "助理經理", "R7", "G11", 98),
        ("EMP-007", "Gary Cheung", "張偉文", "OPS", "營運部", "高級管理", "R6", "G10", 90),
        ("EMP-008", "Hazel Lau", "劉芷晴", "OPS", "營運部", "高級管理", "R6", "G10", 86),
        ("EMP-009", "Ivan Yip", "葉家明", "OPS", "營運部", "管理", "R5", "G9", 78),
        ("EMP-010", "Jenny Tse", "謝婉儀", "OPS", "營運部", "管理", "R5", "G8", 72),
        ("EMP-011", "Kevin Poon", "潘志豪", "OPS", "營運部", "助理管理", "R4", "G7", 62),
        ("EMP-012", "Lydia Tang", "鄧佩珊", "OPS", "營運部", "助理管理", "R4", "G7", 58),
        ("EMP-013", "Marcus Chow", "周柏宇", "OPS", "營運部", "高級助理", "R3", "G6", 48),
        ("EMP-014", "Natalie Fong", "方曉彤", "OPS", "營運部", "助理", "R2", "G5", 38),
        ("EMP-015", "Oscar Hui", "許朗晴", "OPS", "營運部", "助理", "R2", "G4", 28),

        # BIZ: 9 people (Tier 2 upper boundary: 5 <= N <= 9)
        ("EMP-016", "Patrick Mak", "麥建華", "BIZ", "業務發展部", "高級經理", "R9", "G13", 124),
        ("EMP-017", "Queenie Siu", "蕭雅文", "BIZ", "業務發展部", "助理經理", "R7", "G11", 104),
        ("EMP-018", "Raymond Cheng", "鄭國強", "BIZ", "業務發展部", "高級管理", "R6", "G10", 88),
        ("EMP-019", "Stella Yeung", "楊美琪", "BIZ", "業務發展部", "高級管理", "R6", "G10", 82),
        ("EMP-020", "Terence Kwok", "郭文傑", "BIZ", "業務發展部", "管理", "R5", "G8", 70),
        ("EMP-021", "Ursula Lai", "黎穎詩", "BIZ", "業務發展部", "助理管理", "R4", "G7", 60),
        ("EMP-022", "Victor Tsui", "徐志偉", "BIZ", "業務發展部", "高級助理", "R3", "G6", 46),
        ("EMP-023", "Wendy So", "蘇敏儀", "BIZ", "業務發展部", "助理", "R2", "G5", 35),
        ("EMP-024", "Xavier Tam", "譚家樂", "BIZ", "業務發展部", "助理", "R2", "G4", 26),

        # TECH: 7 people (Tier 2 middle; includes 1 ungraded '-' specialist)
        ("EMP-025", "Yvonne Ma", "馬嘉麗", "TECH", "技術交付部", "經理", "R8", "G12", 114),
        ("EMP-026", "Zack Leung", "梁家豪", "TECH", "技術交付部", "助理經理", "R7", "G10", 96),
        ("EMP-027", "Amber Ip", "葉紫欣", "TECH", "技術交付部", "高級管理", "R6", "G9", 80),
        ("EMP-028", "Brian Tong", "湯偉明", "TECH", "技術交付部", "專案顧問(非薪點制)", "-", "-", "-"),
        ("EMP-029", "Chloe Yu", "余凱晴", "TECH", "技術交付部", "管理", "R5", "G8", 68),
        ("EMP-030", "Daniel Chu", "朱浩文", "TECH", "技術交付部", "助理管理", "R4", "G6", 54),
        ("EMP-031", "Elaine Chiu", "趙慧敏", "TECH", "技術交付部", "高級助理", "R3", "G5", 42),

        # FIN: 6 people (Tier 2 middle)
        ("EMP-032", "Frankie Shek", "石家輝", "FIN", "財務控制部", "助理經理", "R7", "G11", 100),
        ("EMP-033", "Grace Yau", "丘詠詩", "FIN", "財務控制部", "高級管理", "R6", "G9", 84),
        ("EMP-034", "Henry Li", "李志強", "FIN", "財務控制部", "管理", "R5", "G8", 72),
        ("EMP-035", "Iris Chung", "鍾淑芬", "FIN", "財務控制部", "助理管理", "R4", "G7", 60),
        ("EMP-036", "Jason To", "杜嘉明", "FIN", "財務控制部", "助理管理", "R4", "G6", 52),
        ("EMP-037", "Karen Mo", "莫曉嵐", "FIN", "財務控制部", "高級助理", "R3", "G5", 40),

        # CS: 5 people (Tier 2 lower boundary)
        ("EMP-038", "Leo Yuen", "袁子健", "CS", "客戶服務部", "助理經理", "R7", "G11", 98),
        ("EMP-039", "Mandy Ching", "程美玲", "CS", "客戶服務部", "高級管理", "R6", "G9", 82),
        ("EMP-040", "Nelson Wan", "溫國棟", "CS", "客戶服務部", "管理", "R5", "G8", 68),
        ("EMP-041", "Olivia Kam", "甘詩雅", "CS", "客戶服務部", "助理管理", "R4", "G6", 55),
        ("EMP-042", "Peter Tuen", "段志宏", "CS", "客戶服務部", "高級助理", "R3", "G5", 44),

        # ADM: 3 people (Tier 3: N <= 4 percentage cap exempted, extreme ratings require substantiation)
        ("EMP-043", "Rachel Law", "羅敏兒", "ADM", "行政支援部", "高級管理", "R6", "G10", 86),
        ("EMP-044", "Samuel Sin", "冼家俊", "ADM", "行政支援部", "助理管理", "R4", "G7", 58),
        ("EMP-045", "Tracy Fok", "霍穎欣", "ADM", "行政支援部", "助理", "R2", "G5", 32),
    ]


def compute_department_blocks(employees, policy):
    """Derive contiguous department row blocks and verify headcount alignment with policy JSON."""
    expected = {d["dept"]: d["headcount"] for d in policy["syntheticDepartments"]}
    blocks = []
    idx = 0
    while idx < len(employees):
        dept = employees[idx][3]
        start_idx = idx
        while idx < len(employees) and employees[idx][3] == dept:
            idx += 1
        end_idx = idx - 1
        count = end_idx - start_idx + 1
        assert expected.get(dept) == count, f"Headcount mismatch for {dept}: expected {expected.get(dept)}, got {count}"
        blocks.append((dept, 4 + start_idx, 4 + end_idx))
    assert len(blocks) == len(expected), "Department count mismatch against policy-params.json"
    return blocks


def build_point_salary_map(policy):
    defaults = policy["baselineDefaults"]
    base_sal = defaults["basePointSalaryHKD"]
    step_pct = defaults["stepIncrementPct"]
    total_pts = defaults["totalSalaryPoints"]
    return {
        pt: excel_round(base_sal * ((1 + step_pct) ** (pt - 1)), -1)
        for pt in range(1, total_pts + 1)
    }


def export_frontend_ssot_modules(policy, employees, point_salary_map, demo_js_dir="demo/js"):
    """
    Generate ES modules from config/policy-params.json so the GitHub Pages sandbox
    maintains 100% SSOT parity while enforcing strict CSP `connect-src 'none'` (zero fetch calls).
    """
    os.makedirs(demo_js_dir, exist_ok=True)

    policy_js_path = os.path.join(demo_js_dir, "policy-data.generated.js")
    with open(policy_js_path, "w", encoding="utf-8") as f:
        f.write("// AUTO-GENERATED FROM config/policy-params.json BY scripts/build_template.py\n")
        f.write("// DO NOT EDIT MANUALLY — Edit config/policy-params.json and re-run build_template.py.\n\n")
        f.write("export const POLICY_PARAMS = ")
        f.write(json.dumps(policy, ensure_ascii=False, indent=2))
        f.write(";\n")

    emp_records = []
    for emp_id, en_name, zh_name, dept, dept_name, title, rank, grade, orig_pt in employees:
        cur_sal = point_salary_map[orig_pt] if isinstance(orig_pt, int) else 36000
        emp_records.append({
            "id": emp_id,
            "enName": en_name,
            "zhName": zh_name,
            "dept": dept,
            "deptName": dept_name,
            "title": title,
            "rank": rank,
            "grade": grade,
            "origPoint": orig_pt if isinstance(orig_pt, int) else None,
            "currentSalary": cur_sal
        })

    synth_js_path = os.path.join(demo_js_dir, "synthetic-data.generated.js")
    with open(synth_js_path, "w", encoding="utf-8") as f:
        f.write("// AUTO-GENERATED BY scripts/build_template.py — 1:1 synced with Excel template.\n\n")
        f.write("export const SYNTHETIC_EMPLOYEES = ")
        f.write(json.dumps(emp_records, ensure_ascii=False, indent=2))
        f.write(";\n")

    print(f"Synced SSOT JS modules: {policy_js_path}, {synth_js_path}")


def build_workbook(policy, output_path="templates/SME_Merit_Calibration_Template.xlsx", demo_js_dir="demo/js"):
    os.makedirs(os.path.dirname(output_path) or ".", exist_ok=True)
    wb = openpyxl.Workbook()
    wb.remove(wb.active)

    meta = policy["meta"]
    form_ref = meta.get("formReference", "Demo-Form-MC01")
    defaults = policy["baselineDefaults"]
    base_sal = defaults["basePointSalaryHKD"]
    step_pct = defaults["stepIncrementPct"]
    total_pts = defaults["totalSalaryPoints"]
    budget_cap_pct = defaults["companyBudgetCapPct"]
    default_org = defaults["orgRating"]
    default_ind = defaults["indRating"]

    rating_scale = policy["ratingScale"]
    rating_map = {r["code"]: r for r in rating_scale}
    rating_row_map = {r["code"]: 16 + idx for idx, r in enumerate(rating_scale)}
    row_a = rating_row_map["A"]
    row_b = rating_row_map["B"]
    default_ind_label = rating_map[default_ind]["label"]

    a_max_share = rating_map["A"]["maxShare"]
    b_max_share = rating_map["B"]["maxShare"]
    c_min_share = rating_map["C"]["minHealthyShare"]
    c_max_share = rating_map["C"]["maxHealthyShare"]
    d_max_share = rating_map["D"]["maxShare"]
    ef_max_share = rating_map["E"]["combinedMaxShare"]

    ssg = policy["smallSampleGovernance"]
    t1_min = ssg["tier1"]["minSize"]
    t1_a_pct = ssg["tier1"]["aMaxPct"]
    t1_b_pct = ssg["tier1"]["bMaxPct"]

    t2_min = ssg["tier2"]["minSize"]
    t2_max = ssg["tier2"]["maxSize"]
    t2_a_max = ssg["tier2"]["aMaxInTeam"]
    t2_b_max = ssg["tier2"]["bMaxInTeam"]

    t3_max = ssg["tier3"]["maxSize"]
    t3_sub_reqs = ssg["tier3"]["substantiationRequired"]

    epsilon = policy["roundingRules"]["budgetNeutralEpsilon"]

    employees = build_synthetic_employees()
    dept_blocks = compute_department_blocks(employees, policy)
    point_salary_map = build_point_salary_map(policy)

    if demo_js_dir:
        export_frontend_ssot_modules(policy, employees, point_salary_map, demo_js_dir=demo_js_dir)

    num_emps = len(employees)
    first_emp_row = 4
    last_emp_row = first_emp_row + num_emps - 1
    tot_emp_row = last_emp_row + 1
    num_depts = len(dept_blocks)

    # Palette
    NAVY_HEADER = PatternFill("solid", fgColor="1E3A5F")
    SLATE_SUBHEADER = PatternFill("solid", fgColor="2C5282")
    SOFT_BLUE_BG = PatternFill("solid", fgColor="EDF2F7")
    ZEBRA_BG = PatternFill("solid", fgColor="F8FAFC")
    WHITE_BG = PatternFill("solid", fgColor="FFFFFF")
    INPUT_BG = PatternFill("solid", fgColor="FFFBEB")
    SUMMARY_BG = PatternFill("solid", fgColor="E2E8F0")
    GREEN_PASS = PatternFill("solid", fgColor="DCFCE7")
    RED_ALERT = PatternFill("solid", fgColor="FEE2E2")
    AMBER_WARN = PatternFill("solid", fgColor="FEF3C7")

    FONT_TITLE = Font(name="Calibri", size=14, bold=True, color="1E3A5F")
    FONT_SUBTITLE = Font(name="Calibri", size=10, italic=False, color="334155")
    FONT_SEC_HDR = Font(name="Calibri", size=11, bold=True, color="1E3A5F")
    FONT_TBL_HDR = Font(name="Calibri", size=10, bold=True, color="FFFFFF")
    FONT_BODY = Font(name="Calibri", size=10, bold=False, color="1E293B")
    FONT_BOLD = Font(name="Calibri", size=10, bold=True, color="0F172A")
    FONT_INPUT = Font(name="Calibri", size=10, bold=True, color="1D4ED8")
    FONT_GREEN = Font(name="Calibri", size=10, bold=True, color="166534")
    FONT_RED = Font(name="Calibri", size=10, bold=True, color="991B1B")
    FONT_AMBER = Font(name="Calibri", size=10, bold=True, color="92400E")

    thin_side = Side(border_style="thin", color="CBD5E1")
    med_navy = Side(border_style="medium", color="1E3A5F")
    double_bottom = Side(border_style="double", color="1E3A5F")

    BORDER_DATA = Border(left=thin_side, right=thin_side, top=thin_side, bottom=thin_side)
    BORDER_HDR = Border(left=thin_side, right=thin_side, top=med_navy, bottom=med_navy)
    BORDER_TOTAL = Border(left=thin_side, right=thin_side, top=thin_side, bottom=double_bottom)

    ALIGN_CENTER = Alignment(horizontal="center", vertical="center", wrap_text=True)
    ALIGN_LEFT = Alignment(horizontal="left", vertical="center", wrap_text=True)
    ALIGN_RIGHT = Alignment(horizontal="right", vertical="center", wrap_text=True)

    ws_main = wb.create_sheet("月薪人員調薪方案")
    ws_dash = wb.create_sheet("組別績效加薪對應表")
    ws_pts = wb.create_sheet("SalaryPointTable")

    wb.defined_names.add(DefinedName("RatingLabels", attr_text="'組別績效加薪對應表'!$A$16:$A$21"))
    wb.defined_names.add(DefinedName("OrgRatings", attr_text="'組別績效加薪對應表'!$A$5:$A$10"))

    for ws in [ws_main, ws_dash, ws_pts]:
        ws.views.sheetView[0].showGridLines = True

    # =========================================================================
    # SHEET 3: SalaryPointTable
    # =========================================================================
    ws_pts["A1"] = f"[{form_ref}] 薪酬系統標準薪級表（去敏化示範基準 Illustrative Benchmark Scale — P1 至 P{total_pts}）"
    ws_pts["A1"].font = FONT_TITLE
    ws_pts.row_dimensions[1].height = 26

    ws_pts["A2"] = f"參數來源：config/policy-params.json v{meta['schemaVersion']}（起始點 P1 = HK${base_sal:,}，每點幾何遞增 {step_pct*100:.2f}%，進位至十位）"
    ws_pts["A2"].font = FONT_SUBTITLE

    for idx, h in enumerate(["Point", "標準月薪 (HKD)"], start=1):
        c = ws_pts.cell(3, idx, h)
        c.font = FONT_TBL_HDR
        c.fill = NAVY_HEADER
        c.alignment = ALIGN_CENTER
        c.border = BORDER_HDR

    pts_headers_right = ["RANK", "職級名稱", "最低 Grade", "最高 Grade", "最低 Point", "最高 Point (頂點)", "最低月薪 (HKD)", "最高月薪 (HKD)"]
    for idx, h in enumerate(pts_headers_right, start=4):
        c = ws_pts.cell(3, idx, h)
        c.font = FONT_TBL_HDR
        c.fill = NAVY_HEADER
        c.alignment = ALIGN_CENTER
        c.border = BORDER_HDR
    ws_pts.row_dimensions[3].height = 24

    for pt in range(1, total_pts + 1):
        r = 3 + pt
        c_pt = ws_pts.cell(r, 1, pt)
        c_sal = ws_pts.cell(r, 2, point_salary_map[pt])
        c_pt.font = FONT_BODY
        c_sal.font = FONT_BODY
        c_pt.alignment = ALIGN_CENTER
        c_sal.alignment = ALIGN_RIGHT
        c_sal.number_format = "#,##0"
        fill = ZEBRA_BG if pt % 2 == 0 else WHITE_BG
        c_pt.fill = fill
        c_sal.fill = fill
        c_pt.border = BORDER_DATA
        c_sal.border = BORDER_DATA

    ranks = policy["ranks"]
    last_rank_row = 3 + len(ranks)
    for idx, rk in enumerate(ranks):
        r = 4 + idx
        vals = [rk["rank"], rk["title"], rk["minGrade"], rk["maxGrade"], rk["minPoint"], rk["maxPoint"]]
        for c_i, v in enumerate(vals, start=4):
            cell = ws_pts.cell(r, c_i, v)
            cell.font = FONT_BOLD if c_i in (4, 9) else FONT_BODY
            cell.alignment = ALIGN_LEFT if c_i == 5 else ALIGN_CENTER
            cell.border = BORDER_DATA
            cell.fill = SOFT_BLUE_BG if idx % 2 == 1 else WHITE_BG
        c_min_s = ws_pts.cell(r, 10, f"=INDEX($B$4:$B${3+total_pts},MATCH(H{r},$A$4:$A${3+total_pts},0))")
        c_max_s = ws_pts.cell(r, 11, f"=INDEX($B$4:$B${3+total_pts},MATCH(I{r},$A$4:$A${3+total_pts},0))")
        for c_s in (c_min_s, c_max_s):
            c_s.font = FONT_BODY
            c_s.alignment = ALIGN_RIGHT
            c_s.number_format = "#,##0"
            c_s.border = BORDER_DATA
            c_s.fill = SOFT_BLUE_BG if idx % 2 == 1 else WHITE_BG

    ws_pts.freeze_panes = "A4"

    # =========================================================================
    # SHEET 2: 組別績效加薪對應表
    # =========================================================================
    ws_dash["A1"] = f"[{form_ref}] 二維績效調薪規則對照表、小樣本檢核及預算儀表板（{num_emps}人合成基準版）"
    ws_dash["A1"].font = FONT_TITLE
    ws_dash.row_dimensions[1].height = 26

    ws_dash["A2"] = f"單一事實來源（SSOT）：參數由 config/policy-params.json (v{meta['schemaVersion']}) 注入；僅供內部政策試算參考，不構成法定或認證聲明。預設 Org={default_org} × Ind={default_ind}。"
    ws_dash["A2"].font = FONT_SUBTITLE

    ws_dash["A3"] = "一、組別績效加薪池對應表（Group Performance Pool Caps）"
    ws_dash["A3"].font = FONT_SEC_HDR
    ws_dash.row_dimensions[3].height = 22

    s1_headers = {
        1: "組別績效\n(評級)",
        2: "組別池上限\n(Points)",
        3: "平均加幅 %",
        4: "建議佔比參考",
        5: "組別評核定位與加薪池控管說明（總得分區間）",
        11: "目前評定\n組數",
        12: "組數佔比"
    }
    ws_dash.merge_cells("E4:J4")
    for col_idx in range(1, 13):
        cell = ws_dash.cell(4, col_idx)
        if col_idx in s1_headers:
            cell.value = s1_headers[col_idx]
        cell.font = FONT_TBL_HDR
        cell.fill = NAVY_HEADER
        cell.alignment = ALIGN_CENTER
        cell.border = BORDER_HDR
    ws_dash.row_dimensions[4].height = 26

    org_codes = ["A", "B", "C", "D", "E", "F"]
    for idx, code in enumerate(org_codes):
        r = 5 + idx
        info = policy["groupPoolCapPoints"][code]
        ws_dash.merge_cells(start_row=r, start_column=5, end_row=r, end_column=10)
        ws_dash.cell(r, 1, code).alignment = ALIGN_CENTER
        ws_dash.cell(r, 1).font = FONT_BOLD
        ws_dash.cell(r, 2, info["points"]).alignment = ALIGN_CENTER
        ws_dash.cell(r, 2).font = FONT_BOLD
        c_pct = ws_dash.cell(r, 3, f"=((1+$C$13)^B{r})-1")
        c_pct.alignment = ALIGN_RIGHT
        c_pct.number_format = "0.00%"
        c_pct.font = FONT_BODY
        ws_dash.cell(r, 4, info["shareRef"]).alignment = ALIGN_CENTER
        ws_dash.cell(r, 4).font = FONT_BODY
        ws_dash.cell(r, 5, info["desc"]).alignment = ALIGN_LEFT
        ws_dash.cell(r, 5).font = FONT_BODY

        c_cnt = ws_dash.cell(r, 11, f"=COUNTIF('月薪人員調薪方案'!$M$4:$M${last_emp_row},A{r})")
        c_cnt.alignment = ALIGN_CENTER
        c_cnt.font = FONT_BOLD
        c_cnt.number_format = "0"

        c_shr = ws_dash.cell(r, 12, f"=IF($K$11>0,K{r}/$K$11,0)")
        c_shr.alignment = ALIGN_RIGHT
        c_shr.font = FONT_BODY
        c_shr.number_format = "0.0%"

        row_fill = ZEBRA_BG if idx % 2 == 1 else WHITE_BG
        for c_i in range(1, 13):
            ws_dash.cell(r, c_i).fill = row_fill
            ws_dash.cell(r, c_i).border = BORDER_DATA
        ws_dash.row_dimensions[r].height = 21

    ws_dash.merge_cells("E11:J11")
    ws_dash.cell(11, 1, "合計").alignment = ALIGN_CENTER
    ws_dash.cell(11, 2, "-").alignment = ALIGN_CENTER
    ws_dash.cell(11, 3, "-").alignment = ALIGN_CENTER
    ws_dash.cell(11, 4, "100%").alignment = ALIGN_CENTER
    ws_dash.cell(11, 5, f"共 {num_depts} 個通用示範部門（涵蓋 Tier 1 大組、Tier 2 小組及 Tier 3 微型組）").alignment = ALIGN_LEFT
    ws_dash.cell(11, 11, "=SUM(K5:K10)").number_format = "0"
    ws_dash.cell(11, 11).alignment = ALIGN_CENTER
    ws_dash.cell(11, 12, "=SUM(L5:L10)").number_format = "0.0%"
    ws_dash.cell(11, 12).alignment = ALIGN_RIGHT
    for c_i in range(1, 13):
        ws_dash.cell(11, c_i).font = FONT_BOLD
        ws_dash.cell(11, c_i).fill = SUMMARY_BG
        ws_dash.cell(11, c_i).border = BORDER_TOTAL

    ws_dash["A13"] = "示範薪級表每跳 1 Point 平均增幅："
    ws_dash["A13"].font = FONT_BOLD
    ws_dash.merge_cells("A13:B13")
    ws_dash["C13"] = step_pct
    ws_dash["C13"].font = FONT_INPUT
    ws_dash["C13"].fill = INPUT_BG
    ws_dash["C13"].number_format = "0.00%"
    ws_dash["C13"].alignment = ALIGN_CENTER
    ws_dash["C13"].border = BORDER_DATA
    ws_dash.merge_cells("D13:L13")
    ws_dash["D13"] = "（同步自 config/policy-params.json，供換算各級大概加幅 % 及無薪級點人員之幾何級數估算）"
    ws_dash["D13"].font = FONT_SUBTITLE

    ws_dash["A14"] = "二、個人績效實跳 Point 二維對應矩陣（方案 B 嚴格遞減）及全公司比例政策檢核"
    ws_dash["A14"].font = FONT_SEC_HDR
    ws_dash.row_dimensions[14].height = 22

    s2_headers = [
        "個人績效\n(評級與總得分區間)",
        "建議人數\n佔比參考",
        "組別 C 基準下\n大概加幅 %",
        "A", "B", "C", "D", "E", "F",
        "目前評定\n人數",
        "實際人數\n佔比",
        "全公司比例政策\n檢核燈號"
    ]
    for col_idx, h in enumerate(s2_headers, start=1):
        c = ws_dash.cell(15, col_idx, h)
        c.font = FONT_TBL_HDR
        c.fill = SLATE_SUBHEADER if 4 <= col_idx <= 9 else NAVY_HEADER
        c.alignment = ALIGN_CENTER
        c.border = BORDER_HDR
    ws_dash.row_dimensions[15].height = 28

    for idx, r_info in enumerate(rating_scale):
        r = 16 + idx
        code = r_info["code"]
        ws_dash.cell(r, 1, r_info["label"]).alignment = ALIGN_LEFT
        ws_dash.cell(r, 1).font = FONT_BOLD
        ws_dash.cell(r, 2, r_info["ruleDescription"]).alignment = ALIGN_CENTER
        ws_dash.cell(r, 2).font = FONT_BODY
        c_avg = ws_dash.cell(r, 3, f"=((1+$C$13)^F{r})-1")
        c_avg.alignment = ALIGN_RIGHT
        c_avg.number_format = "0.00%"
        c_avg.font = FONT_BODY

        for o_idx, o_code in enumerate(org_codes):
            c_m = ws_dash.cell(r, 4 + o_idx, policy["meritMatrix"][code][o_code])
            c_m.alignment = ALIGN_CENTER
            c_m.font = FONT_BOLD if o_code == default_org else FONT_BODY
            c_m.number_format = "0"

        c_cnt = ws_dash.cell(r, 10, f"=COUNTIF('月薪人員調薪方案'!$N$4:$N${last_emp_row},A{r})")
        c_cnt.alignment = ALIGN_CENTER
        c_cnt.font = FONT_BOLD
        c_cnt.number_format = "0"

        c_shr = ws_dash.cell(r, 11, f"=IF($J$22>0,J{r}/$J$22,0)")
        c_shr.alignment = ALIGN_RIGHT
        c_shr.font = FONT_BODY
        c_shr.number_format = "0.0%"

        if code == "A":
            chk_f = f'=IF(J{r}<=ROUND($J$22*{a_max_share},0),"符合上限 (≤{a_max_share*100:.0f}%)","超出上限 (>{a_max_share*100:.0f}%)")'
        elif code == "B":
            chk_f = f'=IF(J{r}<=ROUND($J$22*{b_max_share},0),"符合上限 (≤{b_max_share*100:.0f}%)","超出上限 (>{b_max_share*100:.0f}%)")'
        elif code == "C":
            chk_f = f'=IF(AND(K{r}>={c_min_share},K{r}<={c_max_share}),"合理浮動區","偏離基準區")'
        elif code == "D":
            chk_f = f'=IF(J{r}<=ROUND($J$22*{d_max_share},0),"符合參考 (≤{d_max_share*100:.0f}%)","偏高 (>{d_max_share*100:.0f}%)")'
        else:
            row_e = rating_row_map["E"]
            row_f = rating_row_map["F"]
            chk_f = f'=IF((J{row_e}+J{row_f})<=ROUND($J$22*{ef_max_share},0),"E+F 符合 (≤{ef_max_share*100:.0f}%)","E+F 超出 (>{ef_max_share*100:.0f}%)")'

        c_chk = ws_dash.cell(r, 12, chk_f)
        c_chk.alignment = ALIGN_CENTER
        c_chk.font = FONT_BOLD

        row_fill = ZEBRA_BG if idx % 2 == 1 else WHITE_BG
        for c_i in range(1, 13):
            ws_dash.cell(r, c_i).fill = SOFT_BLUE_BG if c_i == 6 else row_fill
            ws_dash.cell(r, c_i).border = BORDER_DATA
        ws_dash.row_dimensions[r].height = 21

    ws_dash.cell(22, 1, "已評分合計 / 標準分佈加權平均跳點").alignment = ALIGN_LEFT
    ws_dash.cell(22, 2, "100%").alignment = ALIGN_CENTER
    c_b_pct = ws_dash.cell(22, 3, "=((1+$C$13)^F22)-1")
    c_b_pct.alignment = ALIGN_RIGHT
    c_b_pct.number_format = "0.00%"

    for o_idx in range(6):
        col_let = get_column_letter(4 + o_idx)
        terms = [f"{r_info['baselineWeight']}*{col_let}{16+r_i}" for r_i, r_info in enumerate(rating_scale)]
        c_w = ws_dash.cell(22, 4 + o_idx, "=" + "+".join(terms))
        c_w.alignment = ALIGN_CENTER
        c_w.number_format = "0.00"

    c_tot_n = ws_dash.cell(22, 10, "=SUM(J16:J21)")
    c_tot_n.alignment = ALIGN_CENTER
    c_tot_n.number_format = "0"

    c_tot_s = ws_dash.cell(22, 11, "=SUM(K16:K21)")
    c_tot_s.alignment = ALIGN_RIGHT
    c_tot_s.number_format = "0.0%"

    c_all_chk = ws_dash.cell(
        22,
        12,
        f'=IF(AND(COUNTIF(L16:L21,"*超出*")+COUNTIF(L16:L21,"*偏離*")+COUNTIF(L16:L21,"*偏高*")=0,J22=COUNTA(\'月薪人員調薪方案\'!$A$4:$A${last_emp_row})),"全表符合政策門檻","請檢查比例分佈")'
    )
    c_all_chk.alignment = ALIGN_CENTER

    for c_i in range(1, 13):
        ws_dash.cell(22, c_i).font = FONT_BOLD
        ws_dash.cell(22, c_i).fill = SUMMARY_BG
        ws_dash.cell(22, c_i).border = BORDER_TOTAL
    ws_dash.row_dimensions[22].height = 24

    ws_dash["A24"] = f"三、全公司調薪總預算即時儀表板（自動同步 {num_emps} 名虛擬員工）"
    ws_dash["A24"].font = FONT_SEC_HDR
    ws_dash.row_dimensions[24].height = 22

    ws_dash.merge_cells("A25:C25")
    ws_dash.merge_cells("D25:E25")
    ws_dash.merge_cells("H25:L25")
    s3_headers = {1: "關鍵財務與預算指標", 4: "金額 / 數值", 6: "佔現時總薪 %", 7: "基準差額", 8: "預算檢核與規則說明"}
    for col_idx in range(1, 13):
        c = ws_dash.cell(25, col_idx)
        if col_idx in s3_headers:
            c.value = s3_headers[col_idx]
        c.font = FONT_TBL_HDR
        c.fill = NAVY_HEADER
        c.alignment = ALIGN_CENTER
        c.border = BORDER_HDR
    ws_dash.row_dimensions[25].height = 24

    cap_pct_str = f"{budget_cap_pct*100:.1f}%"
    budget_rows = [
        (26, f"全公司合資格員工現時月薪總額（{num_emps} 人基數）", f"='月薪人員調薪方案'!K{tot_emp_row}", "#,##0", "=D26/$D$26", "0.00%", "-", "@", f"{num_emps} 名合成員工現時月薪總和（含 1 名非薪點制專案顧問）"),
        (27, f"管理層目標加薪預算天花板（按現時總薪 {cap_pct_str}）", f"=ROUNDUP(D26*{budget_cap_pct},-1)", "#,##0", "=D27/$D$26", "0.00%", "-", "@", f"全公司年度調薪總預算控制天花板（{cap_pct_str} 基準，同步自 JSON）"),
        (28, "目前試算：組別加薪池理論總上限（每月）", f"='月薪人員調薪方案'!W{tot_emp_row}", "#,##0", "=D28/$D$26", "0.00%", "=D27-D28", "+#,##0;-#,##0;0", f'=IF(D28<=D27,"組池理論水位低於 {cap_pct_str} 預算天花板","組池理論水位高於天花板（屬各組理論封頂水位，最終預算以實際加薪 D29 及 AA 平均生效跳點為準）")'),
        (29, "目前試算：全公司實際每月加薪總額（每月）", f"='月薪人員調薪方案'!T{tot_emp_row}", "#,##0", "=D29/$D$26", "0.00%", "-", "@", f"{num_emps} 名員工按方案 B 二維矩陣實跳並經 Rank 封頂後之每月實際新增薪金"),
        (30, "目前試算：全公司全年新增固定薪酬成本（×12 個月）", "=D29*12", "#,##0", "=D29/$D$26", "0.00%", "-", "@", "全年 12 個月新增固定薪酬總支出（不含一次性績效花紅）"),
        (31, f"每月預算結餘 / (超支)（對比 {cap_pct_str} 天花板）", "=D27-D29", "#,##0", "=D31/$D$26", "0.00%", "-", "@", f'=IF(D31>=0,"預算充裕（低於 {cap_pct_str} 目標天花板）","超出 {cap_pct_str} 目標天花板，請微調評級")'),
        (32, f"封頂後實際生效平均跳點 (AA) vs 基準加權跳點 (Org {default_org})", f"='月薪人員調薪方案'!AA{tot_emp_row}", "0.00", "-", "@", "=D32-F22", "+0.00;-0.00;0.00", f'=IF(D32<=F22+{epsilon},"符合預算中性基準 (≤ "&TEXT(F22,"0.00")&" Pt；矩陣名義均跳 "&TEXT(\'月薪人員調薪方案\'!P{tot_emp_row},"0.00")&" Pt)","高於基準加權跳點，須確認整體預算池")')
    ]

    for r, label, f_val, num_fmt, f_pct, pct_fmt, f_diff, diff_fmt, note in budget_rows:
        ws_dash.merge_cells(start_row=r, start_column=1, end_row=r, end_column=3)
        ws_dash.merge_cells(start_row=r, start_column=4, end_row=r, end_column=5)
        ws_dash.merge_cells(start_row=r, start_column=8, end_row=r, end_column=12)

        ws_dash.cell(r, 1, label).alignment = ALIGN_LEFT
        ws_dash.cell(r, 1).font = FONT_BOLD if r in (27, 29, 31, 32) else FONT_BODY

        c_v = ws_dash.cell(r, 4, f_val)
        c_v.alignment = ALIGN_RIGHT
        c_v.number_format = num_fmt
        c_v.font = FONT_BOLD if r in (27, 29, 31, 32) else FONT_BODY

        c_p = ws_dash.cell(r, 6, f_pct)
        c_p.alignment = ALIGN_RIGHT if f_pct != "-" else ALIGN_CENTER
        if pct_fmt != "@":
            c_p.number_format = pct_fmt
        c_p.font = FONT_BODY

        c_d = ws_dash.cell(r, 7, f_diff)
        c_d.alignment = ALIGN_RIGHT if f_diff != "-" else ALIGN_CENTER
        if diff_fmt != "@":
            c_d.number_format = diff_fmt
        c_d.font = FONT_BOLD

        c_n = ws_dash.cell(r, 8, note)
        c_n.alignment = ALIGN_LEFT
        c_n.font = FONT_BOLD if r in (31, 32) else FONT_BODY

        fill = SUMMARY_BG if r in (31, 32) else (ZEBRA_BG if r % 2 == 1 else WHITE_BG)
        for c_i in range(1, 13):
            ws_dash.cell(r, c_i).fill = fill
            ws_dash.cell(r, c_i).border = BORDER_TOTAL if r == 32 else BORDER_DATA
        ws_dash.row_dimensions[r].height = 24 if r == 28 else 21

    ws_dash["A34"] = f"四、各部門加薪池上限、實際派出金額及小樣本三級規則即時檢核（{num_depts} 個通用示範部門）"
    ws_dash["A34"].font = FONT_SEC_HDR
    ws_dash.row_dimensions[34].height = 22

    s4_headers = [
        "部門", "人數\n(N)", "規則分級\n(Tier)", "現時月薪\n總額 (HK$)", "組別\n評級",
        "組別加薪池\n上限 (HK$)", "實際每月\n加薪額 (HK$)", "組池剩餘\n緩衝 (HK$)",
        "A 級上限規則", "B 級上限規則", "實際\nA 級", "實際\nB 級", "小樣本與組池\n規則檢核狀態"
    ]
    for col_idx, h in enumerate(s4_headers, start=1):
        c = ws_dash.cell(35, col_idx, h)
        c.font = FONT_TBL_HDR
        c.fill = NAVY_HEADER
        c.alignment = ALIGN_CENTER
        c.border = BORDER_HDR
    ws_dash.row_dimensions[35].height = 28

    for idx, (dept_code, r_start, r_end) in enumerate(dept_blocks):
        r = 36 + idx
        ws_dash.cell(r, 1, dept_code).alignment = ALIGN_CENTER
        ws_dash.cell(r, 1).font = FONT_BOLD

        c_n = ws_dash.cell(r, 2, f"='月薪人員調薪方案'!G{r_start}")
        c_n.alignment = ALIGN_CENTER
        c_n.font = FONT_BOLD
        c_n.number_format = "0"

        c_tier = ws_dash.cell(r, 3, f'=IF(B{r}>={t1_min},"Tier 1 (標準比例)",IF(B{r}>={t2_min},"Tier 2 ({t2_min}–{t2_max}人小組)","Tier 3 (≤{t3_max}人微型組)"))')
        c_tier.alignment = ALIGN_CENTER
        c_tier.font = FONT_BODY

        c_sal = ws_dash.cell(r, 4, f"='月薪人員調薪方案'!L{r_start}")
        c_sal.alignment = ALIGN_RIGHT
        c_sal.number_format = "#,##0"
        c_sal.font = FONT_BODY

        c_org = ws_dash.cell(r, 5, f"='月薪人員調薪方案'!M{r_start}")
        c_org.alignment = ALIGN_CENTER
        c_org.font = FONT_BOLD

        c_cap = ws_dash.cell(r, 6, f"='月薪人員調薪方案'!W{r_start}")
        c_cap.alignment = ALIGN_RIGHT
        c_cap.number_format = "#,##0"
        c_cap.font = FONT_BODY

        c_act = ws_dash.cell(r, 7, f"='月薪人員調薪方案'!X{r_start}")
        c_act.alignment = ALIGN_RIGHT
        c_act.number_format = "#,##0"
        c_act.font = FONT_BOLD

        c_buf = ws_dash.cell(r, 8, f"=F{r}-G{r}")
        c_buf.alignment = ALIGN_RIGHT
        c_buf.number_format = "#,##0"
        c_buf.font = FONT_BODY

        c_arule = ws_dash.cell(r, 9, f'=IF(B{r}>={t1_min},ROUND(B{r}*{t1_a_pct},0),IF(B{r}>={t2_min},"{t2_a_max} (入跨組池)","豁免 (須附實證)"))')
        c_arule.alignment = ALIGN_CENTER
        c_arule.font = FONT_BODY

        c_brule = ws_dash.cell(r, 10, f'=IF(B{r}>={t1_min},ROUND(B{r}*{t1_b_pct},0),IF(B{r}>={t2_min},{t2_b_max},"豁免 (須附實證)"))')
        c_brule.alignment = ALIGN_CENTER
        c_brule.font = FONT_BODY

        c_acnt = ws_dash.cell(r, 11, f"=COUNTIFS('月薪人員調薪方案'!$D$4:$D${last_emp_row},A{r},'月薪人員調薪方案'!$N$4:$N${last_emp_row},$A${row_a})")
        c_acnt.alignment = ALIGN_CENTER
        c_acnt.number_format = "0"
        c_acnt.font = FONT_BOLD

        c_bcnt = ws_dash.cell(r, 12, f"=COUNTIFS('月薪人員調薪方案'!$D$4:$D${last_emp_row},A{r},'月薪人員調薪方案'!$N$4:$N${last_emp_row},$A${row_b})")
        c_bcnt.alignment = ALIGN_CENTER
        c_bcnt.number_format = "0"
        c_bcnt.font = FONT_BOLD

        status_formula = (
            f'=IF(G{r}>F{r},"超出組池上限",'
            f'IF(AND(B{r}>={t1_min},OR(K{r}>ROUND(B{r}*{t1_a_pct},0),L{r}>ROUND(B{r}*{t1_b_pct},0))),"Tier 1 超出A/B比例上限",'
            f'IF(AND(B{r}>={t2_min},B{r}<={t2_max},L{r}>{t2_b_max}),"Tier 2 超出B級上限(最多{t2_b_max}人)",'
            f'IF(AND(B{r}>={t2_min},B{r}<={t2_max},K{r}>{t2_a_max}),"Tier 2 A級路由提示(須入跨組池裁決)",'
            f'IF(AND(B{r}<={t3_max},COUNTIFS(\'月薪人員調薪方案\'!$D$4:$D${last_emp_row},A{r},\'月薪人員調薪方案\'!$V$4:$V${last_emp_row},"*實證*")>0),"Tier 3 極端評級(須附實證)","規則檢核通過")))))'
        )
        c_st = ws_dash.cell(r, 13, status_formula)
        c_st.alignment = ALIGN_CENTER
        c_st.font = FONT_BOLD

        row_fill = ZEBRA_BG if idx % 2 == 1 else WHITE_BG
        for c_i in range(1, 14):
            ws_dash.cell(r, c_i).fill = row_fill
            ws_dash.cell(r, c_i).border = BORDER_DATA
        ws_dash.row_dimensions[r].height = 22

    s4_tot_row = 36 + num_depts
    ws_dash.cell(s4_tot_row, 1, "全公司合計").alignment = ALIGN_CENTER
    ws_dash.cell(s4_tot_row, 2, f"=SUM(B36:B{s4_tot_row-1})").number_format = "0"
    ws_dash.cell(s4_tot_row, 2).alignment = ALIGN_CENTER
    ws_dash.cell(s4_tot_row, 3, "三級全覆蓋").alignment = ALIGN_CENTER
    ws_dash.cell(s4_tot_row, 4, f"=SUM(D36:D{s4_tot_row-1})").number_format = "#,##0"
    ws_dash.cell(s4_tot_row, 4).alignment = ALIGN_RIGHT
    ws_dash.cell(s4_tot_row, 5, "-").alignment = ALIGN_CENTER
    ws_dash.cell(s4_tot_row, 6, f"=SUM(F36:F{s4_tot_row-1})").number_format = "#,##0"
    ws_dash.cell(s4_tot_row, 6).alignment = ALIGN_RIGHT
    ws_dash.cell(s4_tot_row, 7, f"=SUM(G36:G{s4_tot_row-1})").number_format = "#,##0"
    ws_dash.cell(s4_tot_row, 7).alignment = ALIGN_RIGHT
    ws_dash.cell(s4_tot_row, 8, f"=SUM(H36:H{s4_tot_row-1})").number_format = "#,##0"
    ws_dash.cell(s4_tot_row, 8).alignment = ALIGN_RIGHT
    ws_dash.cell(s4_tot_row, 9, "-").alignment = ALIGN_CENTER
    ws_dash.cell(s4_tot_row, 10, "-").alignment = ALIGN_CENTER
    ws_dash.cell(s4_tot_row, 11, f"=SUM(K36:K{s4_tot_row-1})").number_format = "0"
    ws_dash.cell(s4_tot_row, 11).alignment = ALIGN_CENTER
    ws_dash.cell(s4_tot_row, 12, f"=SUM(L36:L{s4_tot_row-1})").number_format = "0"
    ws_dash.cell(s4_tot_row, 12).alignment = ALIGN_CENTER
    ws_dash.cell(
        s4_tot_row,
        13,
        f'=IF(COUNTIF(M36:M{s4_tot_row-1},"規則檢核通過")={num_depts},"全公司各組通過","存在政策提示/超限")'
    ).alignment = ALIGN_CENTER

    for c_i in range(1, 14):
        ws_dash.cell(s4_tot_row, c_i).font = FONT_BOLD
        ws_dash.cell(s4_tot_row, c_i).fill = SUMMARY_BG
        ws_dash.cell(s4_tot_row, c_i).border = BORDER_TOTAL
    ws_dash.row_dimensions[s4_tot_row].height = 24

    ws_dash[f"A{s4_tot_row+1}"] = (
        f"規則註釋：Tier 1 (N≥{t1_min}) 按標準百分比封頂；Tier 2 ({t2_min}–{t2_max}人) 組內 B 級上限固定 {t2_b_max} 人，組內若評出 A 級會顯示「Tier 2 A級路由提示」（屬跨組校準路由提示而非違規，須併入 15–20 人跨組校準池統籌裁決）；"
        f"Tier 3 (N≤{t3_max}) 豁免百分比限制，但評為 {'/'.join(t3_sub_reqs)} 須附客觀實證並經隔級審批。"
    )
    ws_dash[f"A{s4_tot_row+1}"].font = FONT_SUBTITLE

    chart = BarChart()
    chart.type = "col"
    chart.style = 10
    chart.grouping = "clustered"
    chart.title = "各部門加薪池上限 vs 實際每月加薪額對比 (HK$)"
    chart.y_axis.title = "每月金額 (HK$)"
    chart.x_axis.title = "部門"
    data_ref = Reference(ws_dash, min_col=6, max_col=7, min_row=35, max_row=s4_tot_row - 1)
    cats_ref = Reference(ws_dash, min_col=1, min_row=36, max_row=s4_tot_row - 1)
    chart.add_data(data_ref, titles_from_data=True)
    chart.set_categories(cats_ref)
    chart.width = 18
    chart.height = 9
    ws_dash.add_chart(chart, f"A{s4_tot_row+3}")

    ws_dash.conditional_formatting.add(
        "L16:L22",
        FormulaRule(formula=['ISNUMBER(SEARCH("超出",L16))'], fill=RED_ALERT, font=FONT_RED)
    )
    ws_dash.conditional_formatting.add(
        "L16:L22",
        FormulaRule(formula=['OR(ISNUMBER(SEARCH("偏離",L16)),ISNUMBER(SEARCH("偏高",L16)),L16="請檢查比例分佈")'], fill=AMBER_WARN, font=FONT_AMBER)
    )
    ws_dash.conditional_formatting.add(
        "L16:L22",
        FormulaRule(formula=['OR(ISNUMBER(SEARCH("符合",L16)),L16="全表符合政策門檻")'], fill=GREEN_PASS, font=FONT_GREEN)
    )
    ws_dash.conditional_formatting.add(
        "H28:L28",
        FormulaRule(formula=['$D$28>$D$27'], fill=AMBER_WARN, font=FONT_AMBER)
    )
    ws_dash.conditional_formatting.add(
        f"M36:M{s4_tot_row}",
        FormulaRule(formula=['ISNUMBER(SEARCH("超出",M36))'], fill=RED_ALERT, font=FONT_RED)
    )
    ws_dash.conditional_formatting.add(
        f"M36:M{s4_tot_row}",
        FormulaRule(formula=['OR(ISNUMBER(SEARCH("路由提示",M36)),ISNUMBER(SEARCH("實證",M36)),M36="存在政策提示/超限")'], fill=AMBER_WARN, font=FONT_AMBER)
    )
    ws_dash.conditional_formatting.add(
        f"M36:M{s4_tot_row}",
        FormulaRule(formula=['OR(M36="規則檢核通過",M36="全公司各組通過")'], fill=GREEN_PASS, font=FONT_GREEN)
    )

    # =========================================================================
    # SHEET 1: 月薪人員調薪方案
    # =========================================================================
    ws_main["A1"] = f"[{form_ref}] 二維績效調薪校準試算表（{num_emps}人去敏化合成基準版）"
    ws_main["A1"].font = FONT_TITLE
    ws_main.row_dimensions[1].height = 26

    ws_main["A2"] = (
        f"操作指引：全表預設【M 欄：組別績效 = {default_org}】及【N 欄：個人績效 = {default_ind_label}】，兩欄均設命名範圍下拉選單供即時模擬（個別特批可於 O 欄輸入）；"
        "AA 欄計算 Rank 封頂後實際生效跳點，V 欄自動偵測頂點封頂及小樣本極端評級實證要求。注：用 Excel 打開即自動重算所有公式。"
    )
    ws_main["A2"].font = FONT_SUBTITLE
    ws_main.row_dimensions[2].height = 28

    main_headers = [
        "職員\n編號", "英文姓名", "中文姓名", "部門", "部門名稱", "職位",
        "組別\n人數", "RANK", "GRADE", "原 POINT", "現時\n月薪", "部門現時\n月薪總額",
        "組別績效\n(可調)", "個人績效\n(可調)", "特批\nPoint (選填)", "矩陣實跳\nPoint 數",
        "Rank 頂點\n上限 Pt", "調整後\n新 POINT", "調整後\n新月薪", "每月實加\n金額 ($)",
        "實加\n幅度 (%)", "規則與封頂提示", "組別加薪池上限\n(進十位)", "組別實際\n派出總額",
        "組別池\n檢核狀態", "個人組池額度\n(計算輔助)", "實際生效\n跳點 (封頂後)"
    ]

    for col_idx, h in enumerate(main_headers, start=1):
        c = ws_main.cell(3, col_idx, h)
        c.font = FONT_TBL_HDR
        c.fill = SLATE_SUBHEADER if col_idx in (13, 14, 15) else NAVY_HEADER
        c.alignment = ALIGN_CENTER
        c.border = BORDER_HDR
    ws_main.row_dimensions[3].height = 30

    row_to_block = {}
    for _, r_s, r_e in dept_blocks:
        for rr in range(r_s, r_e + 1):
            row_to_block[rr] = (r_s, r_e)

    group_header_cells = []
    for idx, emp in enumerate(employees):
        r = first_emp_row + idx
        r_s, r_e = row_to_block[r]
        is_block_start = (r == r_s)

        emp_id, en_name, zh_name, dept, dept_name, title, rank, grade, orig_pt = emp
        cur_sal = point_salary_map[orig_pt] if isinstance(orig_pt, int) else 36000

        ws_main.cell(r, 1, emp_id).alignment = ALIGN_CENTER
        ws_main.cell(r, 2, en_name).alignment = ALIGN_LEFT
        ws_main.cell(r, 3, zh_name).alignment = ALIGN_CENTER
        ws_main.cell(r, 4, dept).alignment = ALIGN_CENTER
        ws_main.cell(r, 4).font = FONT_BOLD
        ws_main.cell(r, 5, dept_name).alignment = ALIGN_LEFT
        ws_main.cell(r, 6, title).alignment = ALIGN_LEFT

        if is_block_start:
            group_header_cells.append(f"M{r}")
            c_g = ws_main.cell(r, 7, f"=COUNTA(D{r_s}:D{r_e})")
            c_g.alignment = ALIGN_CENTER
            c_g.font = FONT_BOLD
            c_g.number_format = "0"

        ws_main.cell(r, 8, rank).alignment = ALIGN_CENTER
        ws_main.cell(r, 9, grade).alignment = ALIGN_CENTER
        ws_main.cell(r, 10, orig_pt).alignment = ALIGN_CENTER

        c_sal = ws_main.cell(r, 11, cur_sal)
        c_sal.alignment = ALIGN_RIGHT
        c_sal.number_format = "#,##0"

        if is_block_start:
            c_dsal = ws_main.cell(r, 12, f"=SUM(K{r_s}:K{r_e})")
            c_dsal.alignment = ALIGN_RIGHT
            c_dsal.font = FONT_BOLD
            c_dsal.number_format = "#,##0"

            c_org = ws_main.cell(r, 13, default_org)
            c_org.alignment = ALIGN_CENTER
            c_org.font = FONT_INPUT
            c_org.fill = INPUT_BG

        c_ind = ws_main.cell(r, 14, default_ind_label)
        c_ind.alignment = ALIGN_LEFT
        c_ind.font = FONT_INPUT
        c_ind.fill = INPUT_BG

        c_ovr = ws_main.cell(r, 15, None)
        c_ovr.alignment = ALIGN_CENTER
        c_ovr.font = FONT_INPUT
        c_ovr.fill = INPUT_BG

        f_step = (
            f'=IF(ISNUMBER(O{r}),O{r},IF(OR($M${r_s}="",N{r}=""),"",'
            f'IFERROR(INDEX(\'組別績效加薪對應表\'!$D$16:$I$21,MATCH(N{r},\'組別績效加薪對應表\'!$A$16:$A$21,0),MATCH($M${r_s},\'組別績效加薪對應表\'!$D$15:$I$15,0)),0)))'
        )
        c_step = ws_main.cell(r, 16, f_step)
        c_step.alignment = ALIGN_CENTER
        c_step.font = FONT_BOLD
        c_step.number_format = "0"

        f_rcap = f"=IFERROR(INDEX(SalaryPointTable!$I$4:$I${last_rank_row},MATCH(H{r},SalaryPointTable!$D$4:$D${last_rank_row},0)),{total_pts})"
        c_rcap = ws_main.cell(r, 17, f_rcap)
        c_rcap.alignment = ALIGN_CENTER
        c_rcap.number_format = "0"

        f_npt = f'=IF(AND(ISNUMBER(J{r}),ISNUMBER(P{r})),MIN(Q{r},J{r}+P{r}),"-")'
        c_npt = ws_main.cell(r, 18, f_npt)
        c_npt.alignment = ALIGN_CENTER
        c_npt.font = FONT_BOLD

        f_nsal = (
            f'=IF(OR(P{r}="",P{r}=0),K{r},'
            f'IF(ISNUMBER(R{r}),INDEX(SalaryPointTable!$B$4:$B${3+total_pts},MATCH(R{r},SalaryPointTable!$A$4:$A${3+total_pts},0)),'
            f'ROUND(K{r}*((1+\'組別績效加薪對應表\'!$C$13)^P{r}),-1)))'
        )
        c_nsal = ws_main.cell(r, 19, f_nsal)
        c_nsal.alignment = ALIGN_RIGHT
        c_nsal.number_format = "#,##0"

        c_inc = ws_main.cell(r, 20, f"=S{r}-K{r}")
        c_inc.alignment = ALIGN_RIGHT
        c_inc.font = FONT_BOLD
        c_inc.number_format = "#,##0"

        c_ipct = ws_main.cell(r, 21, f"=IF(K{r}>0,T{r}/K{r},0)")
        c_ipct.alignment = ALIGN_RIGHT
        c_ipct.number_format = "0.00%"

        t3_or_expr = ",".join([f'LEFT(N{r},1)="{code}"' for code in t3_sub_reqs])
        f_gov = (
            f'=IF(AND(ISNUMBER(J{r}),ISNUMBER(P{r}),J{r}+P{r}>Q{r}),'
            f'"已達Rank頂點(超出"&(J{r}+P{r}-Q{r})&"Pt建議轉獎金)",'
            f'IF(AND($G${r_s}<={t3_max},OR({t3_or_expr})),'
            f'"微型組極端評級(須附實證)",'
            f'IF(AND($G${r_s}>={t2_min},$G${r_s}<={t2_max},LEFT(N{r},1)="A"),'
            f'"小組A級路由提示(須入跨組校準池)","正常")))'
        )
        c_gov = ws_main.cell(r, 22, f_gov)
        c_gov.alignment = ALIGN_CENTER

        if is_block_start:
            c_w = ws_main.cell(r, 23, f"=ROUNDUP(SUM(Z{r_s}:Z{r_e}),-1)")
            c_w.alignment = ALIGN_RIGHT
            c_w.font = FONT_BOLD
            c_w.number_format = "#,##0"

            c_x = ws_main.cell(r, 24, f"=SUM(T{r_s}:T{r_e})")
            c_x.alignment = ALIGN_RIGHT
            c_x.font = FONT_BOLD
            c_x.number_format = "#,##0"

            c_y = ws_main.cell(r, 25, f'=IF(X{r}<=W{r},"符合組池","超出組池")')
            c_y.alignment = ALIGN_CENTER
            c_y.font = FONT_BOLD

        pool_pt_expr = f"INDEX('組別績效加薪對應表'!$B$5:$B$10,MATCH($M${r_s},'組別績效加薪對應表'!$A$5:$A$10,0))"
        f_z = (
            f"=IF(IFERROR({pool_pt_expr},0)=0,0,"
            f"IF(ISNUMBER(J{r}),"
            f"INDEX(SalaryPointTable!$B$4:$B${3+total_pts},MATCH(MIN(Q{r},J{r}+{pool_pt_expr}),SalaryPointTable!$A$4:$A${3+total_pts},0))-K{r},"
            f"ROUND(K{r}*((1+'組別績效加薪對應表'!$C$13)^{pool_pt_expr}),-1)-K{r}))"
        )
        c_z = ws_main.cell(r, 26, f_z)
        c_z.alignment = ALIGN_RIGHT
        c_z.number_format = "#,##0"

        c_aa = ws_main.cell(r, 27, f"=IF(ISNUMBER(R{r}),R{r}-J{r},IF(ISNUMBER(P{r}),P{r},0))")
        c_aa.alignment = ALIGN_CENTER
        c_aa.font = FONT_BOLD
        c_aa.number_format = "0"

        base_fill = ZEBRA_BG if idx % 2 == 1 else WHITE_BG
        for c_i in range(1, 28):
            cell = ws_main.cell(r, c_i)
            if cell.font == Font():
                cell.font = FONT_BODY
            if c_i not in (13, 14, 15) or (c_i == 13 and not is_block_start):
                cell.fill = base_fill
            cell.border = BORDER_DATA
        ws_main.row_dimensions[r].height = 20

    ws_main.cell(tot_emp_row, 3, f"虛擬員工總計 ({num_emps}人)").alignment = ALIGN_CENTER
    ws_main.cell(tot_emp_row, 7, f"=SUM(G4:G{last_emp_row})").alignment = ALIGN_CENTER
    ws_main.cell(tot_emp_row, 7).number_format = "0"
    ws_main.cell(tot_emp_row, 11, f"=SUM(K4:K{last_emp_row})").alignment = ALIGN_RIGHT
    ws_main.cell(tot_emp_row, 11).number_format = "#,##0"
    ws_main.cell(tot_emp_row, 12, f"=SUM(L4:L{last_emp_row})").alignment = ALIGN_RIGHT
    ws_main.cell(tot_emp_row, 12).number_format = "#,##0"
    ws_main.cell(tot_emp_row, 16, f"=AVERAGE(P4:P{last_emp_row})").alignment = ALIGN_CENTER
    ws_main.cell(tot_emp_row, 16).number_format = "0.00"
    ws_main.cell(tot_emp_row, 19, f"=SUM(S4:S{last_emp_row})").alignment = ALIGN_RIGHT
    ws_main.cell(tot_emp_row, 19).number_format = "#,##0"
    ws_main.cell(tot_emp_row, 20, f"=SUM(T4:T{last_emp_row})").alignment = ALIGN_RIGHT
    ws_main.cell(tot_emp_row, 20).number_format = "#,##0"
    ws_main.cell(tot_emp_row, 21, f"=IF(K{tot_emp_row}>0,T{tot_emp_row}/K{tot_emp_row},0)").alignment = ALIGN_RIGHT
    ws_main.cell(tot_emp_row, 21).number_format = "0.00%"
    ws_main.cell(tot_emp_row, 22, f'=COUNTIF(V4:V{last_emp_row},"<>正常")&" 項規則提示"').alignment = ALIGN_CENTER
    ws_main.cell(tot_emp_row, 23, f"=SUM(W4:W{last_emp_row})").alignment = ALIGN_RIGHT
    ws_main.cell(tot_emp_row, 23).number_format = "#,##0"
    ws_main.cell(tot_emp_row, 24, f"=SUM(X4:X{last_emp_row})").alignment = ALIGN_RIGHT
    ws_main.cell(tot_emp_row, 24).number_format = "#,##0"
    ws_main.cell(tot_emp_row, 25, f'=IF(COUNTIF(Y4:Y{last_emp_row},"超出組池")=0,"全公司符合","有組別超池")').alignment = ALIGN_CENTER
    ws_main.cell(tot_emp_row, 26, f"=SUM(Z4:Z{last_emp_row})").alignment = ALIGN_RIGHT
    ws_main.cell(tot_emp_row, 26).number_format = "#,##0"
    ws_main.cell(tot_emp_row, 27, f"=AVERAGE(AA4:AA{last_emp_row})").alignment = ALIGN_CENTER
    ws_main.cell(tot_emp_row, 27).number_format = "0.00"

    for c_i in range(1, 28):
        ws_main.cell(tot_emp_row, c_i).font = FONT_BOLD
        ws_main.cell(tot_emp_row, c_i).fill = SUMMARY_BG
        ws_main.cell(tot_emp_row, c_i).border = BORDER_TOTAL
    ws_main.row_dimensions[tot_emp_row].height = 24

    dv_org = DataValidation(type="list", formula1='"A,B,C,D,E,F"', allow_blank=False)
    ws_main.add_data_validation(dv_org)
    for cell_ref in group_header_cells:
        dv_org.add(cell_ref)

    dv_ind = DataValidation(type="list", formula1="=RatingLabels", allow_blank=False)
    ws_main.add_data_validation(dv_ind)
    dv_ind.add(f"N4:N{last_emp_row}")

    ws_main.conditional_formatting.add(
        f"Y4:Y{tot_emp_row}",
        CellIsRule(operator="equal", formula=['"超出組池"'], fill=RED_ALERT, font=FONT_RED)
    )
    ws_main.conditional_formatting.add(
        f"Y4:Y{tot_emp_row}",
        CellIsRule(operator="equal", formula=['"有組別超池"'], fill=RED_ALERT, font=FONT_RED)
    )
    ws_main.conditional_formatting.add(
        f"Y4:Y{tot_emp_row}",
        FormulaRule(formula=['OR(Y4="符合組池",Y4="全公司符合")'], fill=GREEN_PASS, font=FONT_GREEN)
    )
    ws_main.conditional_formatting.add(
        f"V4:V{last_emp_row}",
        FormulaRule(formula=['V4<>"正常"'], fill=AMBER_WARN, font=FONT_AMBER)
    )

    # Merge title banners cleanly across sheets
    ws_main.merge_cells("A1:AA1")
    ws_main.merge_cells("A2:AA2")
    ws_dash.merge_cells("A1:M1")
    ws_dash.merge_cells("A2:M2")
    ws_pts.merge_cells("A1:K1")
    ws_pts.merge_cells("A2:K2")

    # Vertically merge department-level columns (G: Headcount, L: Dept Payroll, M: Org Rating, W: Pool Cap, X: Actual Spend, Y: Pool Status)
    for _, r_s, r_e in dept_blocks:
        if r_e > r_s:
            for rr in range(r_s, r_e + 1):
                ws_main[f"M{rr}"].fill = INPUT_BG
            for col_let in ("G", "L", "M", "W", "X", "Y"):
                ws_main.merge_cells(f"{col_let}{r_s}:{col_let}{r_e}")

    ws_main.freeze_panes = "D4"

    main_widths = {
        1: 10, 2: 15, 3: 11, 4: 8, 5: 14, 6: 18, 7: 8, 8: 8, 9: 8, 10: 9,
        11: 12, 12: 14, 13: 10, 14: 22, 15: 12, 16: 11, 17: 11, 18: 10, 19: 12,
        20: 12, 21: 10, 22: 28, 23: 15, 24: 14, 25: 12, 26: 14, 27: 14
    }
    for col_idx, w in main_widths.items():
        ws_main.column_dimensions[get_column_letter(col_idx)].width = w

    dash_widths = {
        1: 24, 2: 14, 3: 18, 4: 14, 5: 12, 6: 15, 7: 15, 8: 15, 9: 15, 10: 15, 11: 11, 12: 11, 13: 28
    }
    for col_idx, w in dash_widths.items():
        ws_dash.column_dimensions[get_column_letter(col_idx)].width = w

    pts_widths = {
        1: 10, 2: 16, 3: 4, 4: 10, 5: 24, 6: 12, 7: 12, 8: 12, 9: 16, 10: 15, 11: 15
    }
    for col_idx, w in pts_widths.items():
        ws_pts.column_dimensions[get_column_letter(col_idx)].width = w

    wb.save(output_path)
    print(f"Successfully generated {output_path} from config/policy-params.json (v{meta['schemaVersion']})")


if __name__ == "__main__":
    pol = load_policy()
    build_workbook(pol)
