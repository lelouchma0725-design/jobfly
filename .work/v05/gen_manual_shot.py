"""生成 V0.5 用戶手冊（截圖版）：參考同類軟著手冊的顆粒度，
每個功能一節，配一張整窗截圖與詳細說明。
"""
from __future__ import annotations

import math
import os
from pathlib import Path

from PIL import Image
from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_LINE_SPACING
from docx.oxml.ns import qn
from docx.shared import Emu, Inches, Pt, RGBColor

SHOTS = Path("/Users/harryma/DeepSeekHarness/.work/shots")
CROPS = Path("/Users/harryma/DeepSeekHarness/.work/shots_crop")
CROPS.mkdir(exist_ok=True)

MAX_H_IN = 6.05          # 單張圖最大顯示高度
FIG_W_IN = 5.0          # 圖寬

TITLE = "基于大数据分析的求职简历智能匹配投递系统"
VERSION = "V0.5"
WITH_TOC = True


def trim_bottom(im: Image.Image) -> Image.Image:
    """去掉截圖底部與頁面背景同色的空白（視窗比內容高時會產生）。"""
    from collections import Counter

    rgb = im.convert("RGB")
    w, h = rgb.size
    # 取底部若干行的主色作為頁面背景色（頂部可能被白色卡片佔滿）
    tail = Counter()
    for y in range(max(0, h - 20), h):
        for x in range(0, w, 11):
            tail[rgb.getpixel((x, y))] += 1
    bg = tail.most_common(1)[0][0]
    px = rgb.load()
    last = h - 1
    while last > 0:
        row_diff = 0
        for x in range(0, w, 7):
            p = px[x, last]
            if abs(p[0] - bg[0]) + abs(p[1] - bg[1]) + abs(p[2] - bg[2]) > 12:
                row_diff += 1
                break
        if row_diff:
            break
        last -= 1
    cut = max(int(h * 0.3), min(h, last + 24))  # 留一點下邊距，且最多裁掉 70%
    return im.crop((0, 0, w, cut))


def crop_if_needed(name: str) -> list[Path]:
    """裁掉底部空白；仍過高時切成數段，返回可插入的圖片路徑列表。"""
    src = SHOTS / f"{name}.png"
    im = trim_bottom(Image.open(src))
    w, h = im.size
    out = CROPS / f"{name}_trim.png"
    im.save(out)
    return [out]
    n = math.ceil(h / max_px)
    step = math.ceil(h / n)
    parts = []
    for i in range(n):
        top = i * step
        bottom = min(h, top + step)
        out = CROPS / f"{name}_part{i + 1}.png"
        im.crop((0, top, w, bottom)).save(out)
        parts.append(out)
    return parts


def set_run(run, size, bold=False, color=None, font="宋体"):
    run.font.name = font
    run.font.size = Pt(size)
    run.font.bold = bold
    if color:
        run.font.color.rgb = color
    rf = run._element.get_or_add_rPr().get_or_add_rFonts()
    for attr in ("w:ascii", "w:hAnsi", "w:eastAsia"):
        rf.set(qn(attr), font)


def build(sections, out_path: str):
    doc = Document()
    sec = doc.sections[0]
    sec.page_width = Emu(7556500)
    sec.page_height = Emu(10693400)
    sec.top_margin = Emu(914400)
    sec.bottom_margin = Emu(914400)
    sec.left_margin = Emu(1005840)
    sec.right_margin = Emu(1005840)

    normal = doc.styles["Normal"]
    normal.font.name = "宋体"
    normal.font.size = Pt(11.5)
    rf = normal.element.get_or_add_rPr().get_or_add_rFonts()
    for attr in ("w:ascii", "w:hAnsi", "w:eastAsia"):
        rf.set(qn(attr), "宋体")

    # ── 封面 ──
    for _ in range(6):
        doc.add_paragraph("")
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    set_run(p.add_run(TITLE), 24, bold=True, font="黑体")
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    set_run(p.add_run(VERSION), 20, bold=True, font="黑体")
    for _ in range(2):
        doc.add_paragraph("")
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    set_run(p.add_run("用 户 手 册"), 26, bold=True, font="黑体")
    for _ in range(4):
        doc.add_paragraph("")
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    set_run(p.add_run("2026 年 11 月"), 12)

    doc.add_page_break()

    # ── 目錄（WITH_TOC 控制；關閉可省一頁）──
    if WITH_TOC:
        p = doc.add_paragraph()
        set_run(p.add_run("目  录"), 16, bold=True, font="黑体")
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        doc.add_paragraph("")
        for i, s in enumerate(sections, 1):
            p = doc.add_paragraph()
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.line_spacing = 1.15
            set_run(p.add_run(f"{i:>2}.  {s['title']}"), 10.5)
        doc.add_page_break()

    # ── 正文 ──
    fig_no = 0
    for i, s in enumerate(sections, 1):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(8)
        p.paragraph_format.space_after = Pt(4)
        p.paragraph_format.keep_with_next = True
        set_run(p.add_run(f"{i}.  {s['title']}"), 15, bold=True, font="黑体")

        for para in s.get("paras", []):
            p = doc.add_paragraph()
            pf = p.paragraph_format
            pf.first_line_indent = Pt(23)
            pf.space_after = Pt(2)
            pf.line_spacing = 1.14
            set_run(p.add_run(para), 11.5)

        for item in s.get("bullets", []):
            p = doc.add_paragraph()
            p.paragraph_format.left_indent = Pt(24)
            p.paragraph_format.space_after = Pt(2)
            p.paragraph_format.line_spacing = 1.14
            set_run(p.add_run("● " + item), 11.5)

        for shot in s.get("shots", []):
            parts = crop_if_needed(shot)
            caps = s.get("captions") or []
            for pi, path in enumerate(parts):
                fig_no += 1
                suffix = ""
                if len(parts) > 1:
                    suffix = "（上）" if pi == 0 else ("（下）" if pi == len(parts) - 1 else f"（{pi + 1}）")
                p = doc.add_paragraph()
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER
                p.paragraph_format.space_before = Pt(6)
                p.paragraph_format.space_after = Pt(2)
                p.paragraph_format.keep_with_next = True
                im = Image.open(path)
                w_px, h_px = im.size
                width_in = min(FIG_W_IN, MAX_H_IN * w_px / h_px)
                p.add_run().add_picture(str(path), width=Inches(width_in))
                cap = doc.add_paragraph()
                cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
                cap.paragraph_format.space_after = Pt(5)
                cap_title = caps[pi] if pi < len(caps) else s["title"]
                set_run(cap.add_run(f"图 {fig_no}  {cap_title}{suffix}"), 9.5,
                        color=RGBColor(0x44, 0x44, 0x44))

    doc.save(out_path)
    return fig_no
