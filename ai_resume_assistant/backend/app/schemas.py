from typing import List, Optional
from pydantic import BaseModel, ConfigDict


class Section(BaseModel):
    title: str
    content: str


class ResumeParseResult(BaseModel):
    sections: List[Section] = []
    raw_text: str
    page_count: int = 0


class ResumeResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    filename: str
    file_type: str
    original_text: str
    sections: List[Section] = []
    page_count: int
    created_at: str


class JdCreateRequest(BaseModel):
    raw_text: str
    title: str = ""
    company: str = ""
    source_url: str = ""


class JdResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    company: str
    raw_text: str
    source_url: str
    created_at: str


class AnalysisResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    resume_id: int
    jd_id: int
    match_score: float
    match_items: List[dict] = []
    gap_items: List[dict] = []
    optimized_resume_text: str
    suggestions: List[dict] = []
    status: str
    created_at: str


class AnalyzeRequest(BaseModel):
    resume_id: int
    jd_id: int


class AnalyzeResult(BaseModel):
    id: int
    status: str
    progress: int = 0
    step_description: str = ""
    match_score: float = 0.0
    match_items: List[dict] = []
    gap_items: List[dict] = []
    summary: str = ""
    original_resume: str = ""
    optimized_resume: str = ""
    revisions: List[dict] = []
    suggestions: List[dict] = []
    error: str = ""


# --- Auth schemas ---

class UserRegisterRequest(BaseModel):
    email: str
    password: str
    name: str = ""


class UserLoginRequest(BaseModel):
    email: str
    password: str


class UserInfo(BaseModel):
    id: int
    email: str
    name: str
    free_remaining: int = 0


class AuthResponse(BaseModel):
    token: str
    user: UserInfo


# --- History & edit schemas ---

class AnalysisListItem(BaseModel):
    id: int
    match_score: float
    status: str
    created_at: str
    jd_title: str
    resume_filename: str


class UpdateAnalysisRequest(BaseModel):
    optimized_resume: str
