import datetime

from sqlalchemy import Column, Integer, String, Text, Float, DateTime, ForeignKey
from sqlalchemy.orm import relationship

from .database import Base


class Resume(Base):
    __tablename__ = "resumes"

    id = Column(Integer, primary_key=True, index=True)
    filename = Column(String(256), nullable=False)
    file_type = Column(String(16), nullable=False)
    original_text = Column(Text, nullable=False)
    sections_json = Column(Text, default="[]")
    page_count = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)


class JobDescription(Base):
    __tablename__ = "job_descriptions"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(256), default="")
    company = Column(String(256), default="")
    raw_text = Column(Text, nullable=False)
    source_url = Column(String(512), default="")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)


class Analysis(Base):
    __tablename__ = "analyses"

    id = Column(Integer, primary_key=True, index=True)
    resume_id = Column(Integer, ForeignKey("resumes.id"), nullable=False)
    jd_id = Column(Integer, ForeignKey("job_descriptions.id"), nullable=False)
    match_score = Column(Float, default=0.0)
    match_items_json = Column(Text, default="[]")
    gap_items_json = Column(Text, default="[]")
    optimized_resume_text = Column(Text, default="")
    suggestions_json = Column(Text, default="[]")
    status = Column(String(20), default="pending")
    progress = Column(Integer, default=0)

    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    resume = relationship("Resume")
    job_description = relationship("JobDescription")
