import io
import logging
import os

from docx import Document
from docx.shared import Pt, Cm, Inches, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
from jinja2 import Environment, FileSystemLoader

logger = logging.getLogger(__name__)

TEMPLATE_DIR = os.path.join(os.path.dirname(__file__), "..", "templates")
_jinja_env = Environment(loader=FileSystemLoader(TEMPLATE_DIR))


def _make_pdf(optimized_resume: str, match_score: float = 0) -> bytes:
    """Generate PDF from optimized resume markdown using WeasyPrint."""
    try:
        from weasyprint import HTML
    except ImportError:
        raise RuntimeError("WeasyPrint 未安装，无法生成 PDF")

    # Convert markdown-ish text to basic HTML
    html_content = _markdown_to_html(optimized_resume)

    template = _jinja_env.get_template("resume_template.html")
    full_html = template.render(
        content=html_content,
        match_score=int(match_score),
    )

    buf = io.BytesIO()
    HTML(string=full_html).write_pdf(buf)
    buf.seek(0)
    return buf.read()


def _make_docx(optimized_resume: str, match_score: float = 0) -> bytes:
    """Generate DOCX from optimized resume markdown using python-docx."""
    doc = Document()

    # Page setup
    section = doc.sections[0]
    section.page_width = Cm(21)
    section.page_height = Cm(29.7)
    section.top_margin = Cm(2.5)
    section.bottom_margin = Cm(2.5)
    section.left_margin = Cm(2.5)
    section.right_margin = Cm(2.5)

    # Set default font for document
    style = doc.styles["Normal"]
    font = style.font
    font.name = "SimSun"
    font.size = Pt(11)
    style.element.rPr.rFonts.set(qn("w:eastAsia"), "SimSun")

    # Title
    title = doc.add_paragraph()
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = title.add_run("个人简历")
    run.bold = True
    run.size = Pt(18)
    run.font.color.rgb = RGBColor(0x1e, 0x29, 0x3b)

    if match_score > 0:
        subtitle = doc.add_paragraph()
        subtitle.alignment = WD_ALIGN_PARAGRAPH.CENTER
        run = subtitle.add_run(f"AI 优化版 · 匹配度 {int(match_score)}%")
        run.size = Pt(10)
        run.font.color.rgb = RGBColor(0x63, 0x66, 0xf1)

    doc.add_paragraph()  # spacer

    # Parse markdown lines into docx elements
    lines = optimized_resume.strip().split("\n")
    i = 0
    while i < len(lines):
        line = lines[i].strip()
        if not line:
            i += 1
            continue

        if line.startswith("## "):
            h = doc.add_heading(line[3:].strip(), level=2)
            _set_run_font(h, "SimHei", Pt(14))
        elif line.startswith("### "):
            h = doc.add_heading(line[4:].strip(), level=3)
            _set_run_font(h, "SimHei", Pt(12))
        elif line.startswith("# "):
            h = doc.add_heading(line[2:].strip(), level=1)
            _set_run_font(h, "SimHei", Pt(16))
        elif line.startswith("- ") or line.startswith("* "):
            p = doc.add_paragraph(line[2:].strip(), style="List Bullet")
            _set_run_font(p, "SimSun", Pt(11))
        elif line.startswith("**") and "**" in line[2:]:
            p = doc.add_paragraph()
            run = p.add_run(line.replace("**", ""))
            run.bold = True
            run.size = Pt(11)
        else:
            p = doc.add_paragraph(line)
            _set_run_font(p, "SimSun", Pt(11))

        i += 1

    buf = io.BytesIO()
    doc.save(buf)
    buf.seek(0)
    return buf.read()


def _set_run_font(paragraph, font_name: str, size: Pt):
    """Set font on all runs in a paragraph."""
    for run in paragraph.runs:
        run.font.name = font_name
        run.font.size = size
        run.element.rPr.rFonts.set(qn("w:eastAsia"), font_name)


def _markdown_to_html(md: str) -> str:
    """Convert simple markdown to HTML."""
    lines = md.strip().split("\n")
    html_lines = []
    in_list = False

    for line in lines:
        stripped = line.strip()
        if not stripped:
            if in_list:
                html_lines.append("</ul>")
                in_list = False
            html_lines.append("<br>")
            continue

        if stripped.startswith("## "):
            if in_list:
                html_lines.append("</ul>")
                in_list = False
            html_lines.append(f'<h2 style="color:#1e293b;font-size:16px;margin-top:20px;">{stripped[3:]}</h2>')
        elif stripped.startswith("### "):
            if in_list:
                html_lines.append("</ul>")
                in_list = False
            html_lines.append(f'<h3 style="color:#334155;font-size:14px;margin-top:16px;">{stripped[4:]}</h3>')
        elif stripped.startswith("# "):
            if in_list:
                html_lines.append("</ul>")
                in_list = False
            html_lines.append(f'<h1 style="color:#0f172a;font-size:20px;margin-top:24px;">{stripped[2:]}</h1>')
        elif stripped.startswith("- ") or stripped.startswith("* "):
            if not in_list:
                html_lines.append('<ul style="margin:4px 0;padding-left:20px;">')
                in_list = True
            content = stripped[2:]
            # Bold handling
            content = content.replace("**", "<b>").replace("**", "</b>")
            html_lines.append(f"<li>{content}</li>")
        else:
            if in_list:
                html_lines.append("</ul>")
                in_list = False
            stripped = stripped.replace("**", "<b>", 1).replace("**", "</b>", 1)
            html_lines.append(f'<p style="margin:4px 0;line-height:1.6;">{stripped}</p>')

    if in_list:
        html_lines.append("</ul>")

    return "\n".join(html_lines)


def export_pdf(optimized_resume: str, match_score: float = 0) -> bytes:
    return _make_pdf(optimized_resume, match_score)


def export_docx(optimized_resume: str, match_score: float = 0) -> bytes:
    return _make_docx(optimized_resume, match_score)
