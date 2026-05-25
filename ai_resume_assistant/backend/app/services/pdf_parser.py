import re
from typing import List, Dict

import fitz

from ..schemas import Section


def parse_pdf(file_path: str) -> dict:
    doc = fitz.open(file_path)
    full_text = ""
    for page in doc:
        full_text += page.get_text() + "\n"
    doc.close()

    sections = _chunk_into_sections(full_text)

    return {
        "sections": [s.dict() for s in sections],
        "raw_text": full_text.strip(),
        "page_count": doc.page_count if hasattr(doc, 'page_count') else 1,
    }


def _chunk_into_sections(text: str) -> List[Section]:
    blocks = re.split(r"\n\s*\n", text)
    sections = []
    current_title = "基本信息"
    current_lines = []

    for block in blocks:
        block = block.strip()
        if not block:
            continue

        if _looks_like_header(block):
            if current_lines:
                sections.append(Section(
                    title=current_title,
                    content="\n".join(current_lines).strip()
                ))
            current_title = block
            current_lines = []
        else:
            current_lines.append(block)

    if current_lines:
        sections.append(Section(
            title=current_title,
            content="\n".join(current_lines).strip()
        ))

    if not sections:
        sections.append(Section(title="全文", content=text.strip()))

    return sections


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
