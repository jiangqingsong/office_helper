import logging

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Analysis, User
from ..services.export_service import export_pdf, export_docx
from ..services.auth import get_current_user

logger = logging.getLogger(__name__)
router = APIRouter()


def _get_analysis(analysis_id: int, db: Session, user: User) -> Analysis:
    analysis = db.query(Analysis).filter(Analysis.id == analysis_id, Analysis.user_id == user.id).first()
    if not analysis:
        raise HTTPException(status_code=404, detail="分析记录不存在")
    if analysis.status != "done":
        raise HTTPException(status_code=400, detail="分析尚未完成，无法导出")
    if not analysis.optimized_resume_text:
        raise HTTPException(status_code=400, detail="分析结果中没有优化后的简历内容")
    return analysis


@router.get("/export/pdf/{analysis_id}")
def download_pdf(
    analysis_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    analysis = _get_analysis(analysis_id, db, user)

    try:
        pdf_bytes = export_pdf(analysis.optimized_resume_text, analysis.match_score)
    except Exception as e:
        logger.error("PDF 导出失败 analysis_id=%d: %s", analysis_id, str(e)[:200])
        raise HTTPException(status_code=500, detail=f"PDF 生成失败: {e}")

    filename = "optimized_resume.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/export/docx/{analysis_id}")
def download_docx(
    analysis_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    analysis = _get_analysis(analysis_id, db, user)

    try:
        docx_bytes = export_docx(analysis.optimized_resume_text, analysis.match_score)
    except Exception as e:
        logger.error("DOCX 导出失败 analysis_id=%d: %s", analysis_id, str(e)[:200])
        raise HTTPException(status_code=500, detail=f"DOCX 生成失败: {e}")

    filename = "optimized_resume.docx"
    return Response(
        content=docx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
