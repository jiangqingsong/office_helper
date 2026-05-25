import re
from typing import List

from docx import Document

from ..schemas import Section


def parse_docx(file_path: str) -> dict:
    doc = Document(file_path)
    sections = []
    current_title = "基本信息"
    current_lines = []

    for para in doc.paragraphs:
        text = para.text.strip()
        if not text:
            if current_lines:
                sections.append(Section(
                    title=current_title,
                    content="\n".join(current_lines).strip()
                ))
                current_lines = []
                current_title = "其他"
            continue

        if para.style.name.startswith("Heading") or _looks_like_header(text):
            if current_lines:
                sections.append(Section(
                    title=current_title,
                    content="\n".join(current_lines).strip()
                ))
            current_title = text
            current_lines = []
        else:
            current_lines.append(text)

    if current_lines:
        sections.append(Section(
            title=current_title,
            content="\n".join(current_lines).strip()
        ))

    full_text = "\n\n".join(f"{s.title}\n{s.content}" for s in sections)

    return {
        "sections": [s.dict() for s in sections],
        "raw_text": full_text.strip(),
        "page_count": 1,
    }


def _looks_like_header(text: str) -> bool:
    text = text.strip()
    if len(text) > 60:
        return False
    if text.endswith("："):
        return True
    if text.isupper() and len(text) <= 30:
        return True
    if re.match(r"^[一二三四五六七八九十、\d+\.\s]+", text) and len(text) <= 40:
        return True
    return False
