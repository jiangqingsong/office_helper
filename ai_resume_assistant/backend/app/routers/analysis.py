import json
import logging
import threading
import time

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import SessionLocal, get_db
from ..models import Resume, JobDescription, Analysis, User
from ..schemas import AnalyzeRequest, AnalyzeResult, AnalysisListItem, UpdateAnalysisRequest
from ..services.analyzer import run_analysis, STEP_DESCRIPTIONS
from ..services.auth import get_current_user, ensure_credits, consume_credit

logger = logging.getLogger(__name__)
router = APIRouter()


def _run_analysis_bg(analysis_id: int, resume_text: str, jd_text: str):
    """Run analysis in background thread with its own DB session."""
    db = SessionLocal()
    try:
        analysis = db.query(Analysis).filter(Analysis.id == analysis_id).first()
        if not analysis:
            return

        def update_progress(step: int):
            analysis = db.query(Analysis).filter(Analysis.id == analysis_id).first()
            if analysis:
                analysis.progress = step
                db.commit()

        t0 = time.time()
        try:
            result = run_analysis(resume_text, jd_text, on_progress=update_progress)
        except Exception as e:
            logger.error("分析异常: %s", str(e)[:300])
            analysis = db.query(Analysis).filter(Analysis.id == analysis_id).first()
            if analysis:
                analysis.status = "failed"
                db.commit()
            return

        analysis = db.query(Analysis).filter(Analysis.id == analysis_id).first()
        if not analysis:
            return

        elapsed = time.time() - t0
        if result["status"] == "failed":
            logger.warning("分析失败 (%.1fs): %s", elapsed, result.get("error", "未知错误")[:200])
            analysis.status = "failed"
            db.commit()
            return

        logger.info("分析成功 (%.1fs): id=%d, score=%.0f", elapsed, analysis_id, result.get("match_score", 0))

        analysis.status = "done"
        analysis.progress = 3
        analysis.match_score = result.get("match_score", 0)
        analysis.match_items_json = json.dumps(result.get("match_items", []), ensure_ascii=False)
        analysis.gap_items_json = json.dumps(result.get("gap_items", []), ensure_ascii=False)
        analysis.optimized_resume_text = result.get("optimized_resume", "")
        analysis.suggestions_json = json.dumps(result.get("suggestions", []), ensure_ascii=False)
        db.commit()
    finally:
        db.close()


@router.post("/analyze", response_model=AnalyzeResult)
def analyze(
    body: AnalyzeRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    # Check credits before starting
    ensure_credits(user, db)

    resume = db.query(Resume).filter(Resume.id == body.resume_id, Resume.user_id == user.id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="简历不存在")

    jd = db.query(JobDescription).filter(JobDescription.id == body.jd_id, JobDescription.user_id == user.id).first()
    if not jd:
        raise HTTPException(status_code=404, detail="职位描述不存在")

    logger.info("收到分析请求: user_id=%d, resume_id=%d (%s), jd_id=%d (%s)",
                user.id, resume.id, resume.filename, jd.id, jd.title or "无标题")

    analysis = Analysis(
        user_id=user.id,
        resume_id=resume.id,
        jd_id=jd.id,
        status="processing",
        progress=0,
    )
    db.add(analysis)
    db.commit()
    db.refresh(analysis)

    # Consume credit before starting background work
    consume_credit(user, db)

    thread = threading.Thread(
        target=_run_analysis_bg,
        args=(analysis.id, resume.original_text, jd.raw_text),
        daemon=True,
    )
    thread.start()

    return AnalyzeResult(
        id=analysis.id,
        status="processing",
        progress=0,
        step_description="准备开始分析...",
    )


@router.get("/analysis/{analysis_id}", response_model=AnalyzeResult)
def get_analysis(
    analysis_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    analysis = db.query(Analysis).filter(Analysis.id == analysis_id, Analysis.user_id == user.id).first()
    if not analysis:
        raise HTTPException(status_code=404, detail="分析记录不存在")

    if analysis.status == "processing":
        return AnalyzeResult(
            id=analysis.id,
            status="processing",
            progress=analysis.progress or 0,
            step_description=STEP_DESCRIPTIONS.get(analysis.progress or 0, "正在分析..."),
        )

    if analysis.status == "failed":
        return AnalyzeResult(id=analysis.id, status="failed", error="分析失败")

    return AnalyzeResult(
        id=analysis.id,
        status="done",
        progress=3,
        step_description="分析完成",
        match_score=analysis.match_score,
        match_items=json.loads(analysis.match_items_json),
        gap_items=json.loads(analysis.gap_items_json),
        summary="",
        original_resume=analysis.resume.original_text,
        optimized_resume=analysis.optimized_resume_text,
        revisions=[],
        suggestions=json.loads(analysis.suggestions_json),
    )


@router.get("/analyses", response_model=list[AnalysisListItem])
def list_analyses(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    analyses = (
        db.query(Analysis)
        .filter(Analysis.user_id == user.id)
        .order_by(Analysis.created_at.desc())
        .all()
    )
    return [
        AnalysisListItem(
            id=a.id,
            match_score=a.match_score or 0.0,
            status=a.status,
            created_at=a.created_at.isoformat() if a.created_at else "",
            jd_title=a.job_description.title or "未命名职位",
            resume_filename=a.resume.filename or "未知文件",
        )
        for a in analyses
    ]


@router.put("/analysis/{analysis_id}")
def update_analysis(
    analysis_id: int,
    body: UpdateAnalysisRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    analysis = db.query(Analysis).filter(
        Analysis.id == analysis_id, Analysis.user_id == user.id
    ).first()
    if not analysis:
        raise HTTPException(status_code=404, detail="分析记录不存在")
    if analysis.status != "done":
        raise HTTPException(status_code=400, detail="分析尚未完成，无法编辑")

    analysis.optimized_resume_text = body.optimized_resume
    db.commit()
    return {"ok": True}
