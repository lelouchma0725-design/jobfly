"""生成軟著源程序文檔：前端 30 頁 + 後端 30 頁，每頁 50 行，共 3000 行。

排版沿用原文件：A4 / Courier New 8.5pt / 固定行距 232 twips / 硬分頁。
"""
from __future__ import annotations

import sys
from pathlib import Path

from docx import Document
from docx.enum.text import WD_BREAK
from docx.oxml.ns import qn
from docx.shared import Emu, Pt

REPO = Path("/Users/harryma/Downloads/jobfly-0.7.0")

LINES_PER_PAGE = 50
PAGES_PER_PART = 30
LINES_PER_PART = LINES_PER_PAGE * PAGES_PER_PART      # 1500

FRONTEND_FILES = [
    "frontend/src/main.tsx",
    "frontend/src/App.tsx",
    "frontend/src/lib/api.ts",
    "frontend/src/lib/auth.ts",
    "frontend/src/lib/loading.ts",
    "frontend/src/components/Header.tsx",
    "frontend/src/components/Pager.tsx",
    "frontend/src/pages/Me.tsx",
    "frontend/src/pages/MatchJobs.tsx",
    "frontend/src/pages/Home.tsx",
    "frontend/src/pages/ProfileInfo.tsx",
    "frontend/src/pages/Matches.tsx",
    "frontend/src/pages/Jobs.tsx",
    "frontend/src/pages/Tasks.tsx",
    "frontend/src/pages/Applications.tsx",
]

BACKEND_FILES = [
    "backend/app/__init__.py",
    "backend/app/api/__init__.py",
    "backend/app/api/accounts.py",
    "backend/app/api/applications.py",
    "backend/app/api/auth.py",
    "backend/app/api/companies.py",
    "backend/app/api/info_fields.py",
    "backend/app/core/auth.py",
    "backend/app/core/security.py",
    "backend/app/core/llm.py",
    "backend/app/apply/generic_apply.py",
]

FRONT_BANNER = "// ==================== 前端源程序（Frontend：React + TypeScript）===================="
BACK_BANNER = "# ==================== 後端源程序（Backend：Python + FastAPI）===================="


def read_lines(rel: str) -> list[str]:
    text = (REPO / rel).read_text(encoding="utf-8")
    lines = text.split("\n")
    if lines and lines[-1] == "":
        lines = lines[:-1]
    return lines


def collect(files: list[str], banner: str, budget: int) -> list[str]:
    out = [banner]
    for rel in files:
        if len(out) >= budget:
            break
        body = read_lines(rel)
        out.extend(body[: budget - len(out)])
    assert len(out) == budget, f"行數不足: {len(out)} / {budget}"
    return out


def _fmt_para(para, line: str) -> None:
    ppr = para._p.get_or_add_pPr()
    sp = ppr.makeelement(qn("w:spacing"), {})
    sp.set(qn("w:lineRule"), "exact")
    sp.set(qn("w:line"), "232")
    sp.set(qn("w:before"), "0")
    sp.set(qn("w:after"), "0")
    ppr.append(sp)
    run = para.add_run(line)
    run.font.name = "Courier New"
    run.font.size = Pt(8.5)
    r = run._element.get_or_add_rPr()
    rf = r.find(qn("w:rFonts"))
    if rf is None:
        rf = r.makeelement(qn("w:rFonts"), {})
        r.append(rf)
    for attr, val in (("w:ascii", "Courier New"), ("w:hAnsi", "Courier New"), ("w:eastAsia", "宋体")):
        rf.set(qn(attr), val)


def build(out_path: str) -> None:
    front = collect(FRONTEND_FILES, FRONT_BANNER, LINES_PER_PART)
    back = collect(BACKEND_FILES, BACK_BANNER, LINES_PER_PART)
    lines = front + back

    doc = Document()
    sec = doc.sections[0]
    sec.page_width = Emu(7560310)
    sec.page_height = Emu(10692130)
    sec.left_margin = Emu(647700)
    sec.right_margin = Emu(647700)
    sec.top_margin = Emu(539750)
    sec.bottom_margin = Emu(539750)

    normal = doc.styles["Normal"]
    normal.font.name = "Courier New"
    normal.font.size = Pt(8.5)
    rpr = normal.element.get_or_add_rPr()
    rfonts = rpr.find(qn("w:rFonts"))
    if rfonts is None:
        rfonts = rpr.makeelement(qn("w:rFonts"), {})
        rpr.append(rfonts)
    for attr, val in (("w:ascii", "Courier New"), ("w:hAnsi", "Courier New"), ("w:eastAsia", "宋体")):
        rfonts.set(qn(attr), val)

    for i, line in enumerate(lines):
        _fmt_para(doc.add_paragraph(), line)
        if (i + 1) % LINES_PER_PAGE == 0 and i + 1 < len(lines):
            doc.add_paragraph().add_run().add_break(WD_BREAK.PAGE)

    doc.save(out_path)
    print(f"總行數 {len(lines)}（前端 {len(front)} + 後端 {len(back)}），共 {len(lines)//LINES_PER_PAGE} 頁")


if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else "source_v05.docx"
    build(out)
