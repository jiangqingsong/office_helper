import json
import os
import uuid

from fastapi import APIRouter, UploadFile, File, Depends, HTTPException
from sqlalchemy.orm import Session

from ..config import UPLOAD_DIR, ALLOWED_RESUME_TYPES, MAX_FILE_SIZE
from ..database import get_db
from ..models import Resume, JobDescription, User
from ..schemas import ResumeResponse, JdCreateRequest, JdResponse
from ..services.auth import get_current_user
from ..services.pdf_parser import parse_pdf
from ..services.docx_parser import parse_docx

router = APIRouter()


@router.post("/upload/resume", response_model=ResumeResponse)
async def upload_resume(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    if file.content_type not in ALLOWED_RESUME_TYPES:
        raise HTTPException(status_code=400, detail="仅支持 PDF 或 DOCX 格式的文件")

    content = await file.read()
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail="文件大小不能超过 10MB")

    ext = "pdf" if "pdf" in file.content_type else "docx"
    filename = f"{uuid.uuid4().hex}.{ext}"
    file_path = os.path.join(UPLOAD_DIR, filename)

    with open(file_path, "wb") as f:
        f.write(content)

    if ext == "pdf":
        result = parse_pdf(file_path)
    else:
        result = parse_docx(file_path)

    resume = Resume(
        user_id=user.id,
        filename=file.filename or filename,
        file_type=ext,
        original_text=result["raw_text"],
        sections_json=json.dumps(result["sections"], ensure_ascii=False),
        page_count=result["page_count"],
    )
    db.add(resume)
    db.commit()
    db.refresh(resume)

    return ResumeResponse(
        id=resume.id,
        filename=resume.filename,
        file_type=resume.file_type,
        original_text=resume.original_text,
        sections=json.loads(resume.sections_json),
        page_count=resume.page_count,
        created_at=resume.created_at.isoformat(),
    )


@router.post("/upload/jd", response_model=JdResponse)
def upload_jd(
    body: JdCreateRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    if not body.raw_text.strip():
        raise HTTPException(status_code=400, detail="职位描述不能为空")

    jd = JobDescription(
        user_id=user.id,
        title=body.title or "",
        company=body.company or "",
        raw_text=body.raw_text,
        source_url=body.source_url or "",
    )
    db.add(jd)
    db.commit()
    db.refresh(jd)

    return JdResponse(
        id=jd.id,
        title=jd.title,
        company=jd.company,
        raw_text=jd.raw_text,
        source_url=jd.source_url,
        created_at=jd.created_at.isoformat(),
    )


@router.get("/resume/{resume_id}", response_model=ResumeResponse)
def get_resume(
    resume_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    resume = db.query(Resume).filter(Resume.id == resume_id, Resume.user_id == user.id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="简历不存在")
    return ResumeResponse(
        id=resume.id,
        filename=resume.filename,
        file_type=resume.file_type,
        original_text=resume.original_text,
        sections=json.loads(resume.sections_json),
        page_count=resume.page_count,
        created_at=resume.created_at.isoformat(),
    )


@router.get("/jd/{jd_id}", response_model=JdResponse)
def get_jd(
    jd_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    jd = db.query(JobDescription).filter(JobDescription.id == jd_id, JobDescription.user_id == user.id).first()
    if not jd:
        raise HTTPException(status_code=404, detail="职位描述不存在")
    return JdResponse(
        id=jd.id,
        title=jd.title,
        company=jd.company,
        raw_text=jd.raw_text,
        source_url=jd.source_url,
        created_at=jd.created_at.isoformat(),
    )
