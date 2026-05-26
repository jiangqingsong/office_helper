import json
import logging
from concurrent.futures import ThreadPoolExecutor
from typing import Callable, Optional

from .claude_client import call_claude
from .prompts import (
    JD_ANALYSIS_SYSTEM,
    RESUME_ANALYSIS_SYSTEM,
    MATCH_ANALYSIS_SYSTEM,
    RESUME_REWRITE_SYSTEM,
)

logger = logging.getLogger(__name__)

STEP_DESCRIPTIONS = {
    1: "正在解析职位描述和简历内容...",
    2: "正在对比匹配度，找出差距...",
    3: "正在重写优化简历...",
}


def run_analysis(resume_text: str, jd_text: str, on_progress: Optional[Callable] = None) -> dict:
    steps = {}

    # Phase 1: JD解构 + 简历分析 (parallel, independent calls)
    logger.info("Phase 1/3: JD解构 + 简历分析 并行执行中...")
    if on_progress:
        on_progress(1)

    with ThreadPoolExecutor(max_workers=2) as pool:
        f1 = pool.submit(call_claude, JD_ANALYSIS_SYSTEM, jd_text, max_tokens=2048)
        f2 = pool.submit(call_claude, RESUME_ANALYSIS_SYSTEM, resume_text, max_tokens=4096)
        jd_analysis = f1.result()
        resume_analysis = f2.result()

    steps["jd_analysis"] = jd_analysis
    steps["resume_analysis"] = resume_analysis

    if jd_analysis.get("error"):
        return {"status": "failed", "step": 1, "error": jd_analysis.get("message", "JD 解构失败"), "steps": steps}
    if resume_analysis.get("error"):
        return {"status": "failed", "step": 1, "error": resume_analysis.get("message", "简历分析失败"), "steps": steps}

    # Phase 2: 匹配分析
    if on_progress:
        on_progress(2)
    logger.info("Phase 2/3: %s", STEP_DESCRIPTIONS.get(2, ""))
    match_input = json.dumps({
        "JD解构结果": jd_analysis,
        "简历分析结果": resume_analysis,
    }, ensure_ascii=False, indent=2)
    match_result = call_claude(MATCH_ANALYSIS_SYSTEM, match_input, max_tokens=4096)
    steps["match_result"] = match_result
    if match_result.get("error"):
        return {"status": "failed", "step": 2, "error": match_result.get("message", "匹配分析失败"), "steps": steps}

    # Phase 3: 简历重写
    if on_progress:
        on_progress(3)
    logger.info("Phase 3/3: %s", STEP_DESCRIPTIONS.get(3, ""))
    rewrite_input = json.dumps({
        "JD解构结果": jd_analysis,
        "简历分析结果": resume_analysis,
        "匹配分析结果": match_result,
        "简历原文": resume_text,
    }, ensure_ascii=False, indent=2)
    rewrite_result = call_claude(RESUME_REWRITE_SYSTEM, rewrite_input, max_tokens=4096)
    steps["rewrite_result"] = rewrite_result
    if rewrite_result.get("error"):
        return {"status": "failed", "step": 3, "error": rewrite_result.get("message", "简历重写失败"), "steps": steps}

    logger.info("分析完成！匹配度: %s%%, 匹配项: %d, 差距项: %d",
                match_result.get("匹配度评分", 0),
                len(match_result.get("匹配项", [])),
                len(match_result.get("差距项", [])))
    return {
        "status": "done",
        "jd_analysis": jd_analysis,
        "resume_analysis": resume_analysis,
        "match_score": match_result.get("匹配度评分", 0),
        "match_items": match_result.get("匹配项", []),
        "gap_items": match_result.get("差距项", []),
        "summary": match_result.get("总结", ""),
        "optimized_resume": rewrite_result.get("优化后简历全文", ""),
        "revisions": rewrite_result.get("逐段修改记录", []),
        "suggestions": _extract_suggestions(match_result),
    }


def _extract_suggestions(match_result: dict) -> list:
    suggestions = []
    for gap in match_result.get("差距项", []):
        suggestions.append({
            "priority": "high" if gap.get("类型") == "可补" else "info",
            "dimension": gap.get("维度", ""),
            "issue": gap.get("JD要求", ""),
            "advice": gap.get("建议", ""),
        })
    return suggestions
