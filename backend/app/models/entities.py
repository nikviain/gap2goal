from datetime import datetime, timezone
from sqlalchemy import (
    Column, Integer, String, Float, Text, ForeignKey,
    DateTime, UniqueConstraint, CheckConstraint, JSON
)
from sqlalchemy.orm import relationship
from app.core.database import Base

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(120), nullable=False)
    email = Column(String(150), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    profile = relationship("StudentProfile", back_populates="user", uselist=False, cascade="all, delete-orphan")
    skills = relationship("StudentSkill", back_populates="user", cascade="all, delete-orphan")
    resume_analyses = relationship("ResumeAnalysis", back_populates="user", cascade="all, delete-orphan")
    roadmaps = relationship("LearningRoadmap", back_populates="user", cascade="all, delete-orphan")

class Skill(Base):
    __tablename__ = "skills"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, nullable=False)
    category = Column(String(80), nullable=False)
    aliases = Column(JSON, default=list)
    prerequisite_skill_id = Column(Integer, ForeignKey("skills.id"), nullable=True)

class JobRole(Base):
    __tablename__ = "job_roles"
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(120), unique=True, nullable=False)
    description = Column(Text, nullable=False)
    avg_salary_lpa = Column(String(50), nullable=True)

    role_skills = relationship("JobRoleSkill", back_populates="job_role", cascade="all, delete-orphan")

class JobRoleSkill(Base):
    __tablename__ = "job_role_skills"
    id = Column(Integer, primary_key=True, index=True)
    job_role_id = Column(Integer, ForeignKey("job_roles.id", ondelete="CASCADE"), nullable=False)
    skill_id = Column(Integer, ForeignKey("skills.id", ondelete="CASCADE"), nullable=False)
    required_proficiency = Column(Float, nullable=False)
    importance_weight = Column(Float, default=1.0, nullable=False)

    __table_args__ = (
        UniqueConstraint("job_role_id", "skill_id", name="uq_job_role_skill"),
        CheckConstraint("required_proficiency >= 0 AND required_proficiency <= 100", name="ck_req_prof"),
        CheckConstraint("importance_weight > 0", name="ck_imp_weight"),
    )

    job_role = relationship("JobRole", back_populates="role_skills")
    skill = relationship("Skill")

class StudentProfile(Base):
    __tablename__ = "student_profiles"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    college = Column(String(180), default="VIVA College, Virar (University of Mumbai)")
    degree = Column(String(100), default="M.Sc. IT")
    graduation_year = Column(Integer, default=2026)
    target_role_id = Column(Integer, ForeignKey("job_roles.id"), nullable=True)
    github_url = Column(String(255), nullable=True)
    linkedin_url = Column(String(255), nullable=True)
    bio = Column(Text, nullable=True)
    readiness_score = Column(Float, default=0.0)
    xp_points = Column(Integer, default=50)

    user = relationship("User", back_populates="profile")
    target_role = relationship("JobRole")

class StudentSkill(Base):
    __tablename__ = "student_skills"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    skill_id = Column(Integer, ForeignKey("skills.id", ondelete="CASCADE"), nullable=False)
    self_rating = Column(Float, default=0.0)
    verified_score = Column(Float, default=0.0)
    source = Column(String(40), default="profile")

    __table_args__ = (
        UniqueConstraint("user_id", "skill_id", name="uq_user_skill"),
        CheckConstraint("self_rating >= 0 AND self_rating <= 100", name="ck_self_rating"),
        CheckConstraint("verified_score >= 0 AND verified_score <= 100", name="ck_verified_score"),
    )

    user = relationship("User", back_populates="skills")
    skill = relationship("Skill")

class Course(Base):
    __tablename__ = "courses"
    id = Column(Integer, primary_key=True, index=True)
    skill_id = Column(Integer, ForeignKey("skills.id", ondelete="CASCADE"), nullable=False)
    title = Column(String(180), nullable=False)
    provider = Column(String(100), nullable=False)
    difficulty = Column(String(30), default="Beginner")
    estimated_hours = Column(Integer, default=12)
    url = Column(String(255), nullable=False)

    skill = relationship("Skill")

class Question(Base):
    __tablename__ = "questions"
    id = Column(Integer, primary_key=True, index=True)
    skill_id = Column(Integer, ForeignKey("skills.id", ondelete="CASCADE"), nullable=False)
    prompt = Column(Text, nullable=False)
    options = Column(JSON, nullable=False)
    correct_index = Column(Integer, nullable=False)
    difficulty = Column(String(20), default="easy")

    skill = relationship("Skill")

class ResumeAnalysis(Base):
    __tablename__ = "resume_analyses"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    filename = Column(String(180), default="pasted_resume.txt")
    ats_score = Column(Float, nullable=False)
    extracted_skills = Column(JSON, default=list)
    missing_keywords = Column(JSON, default=list)
    feedback = Column(JSON, default=list)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    user = relationship("User", back_populates="resume_analyses")

class LearningRoadmap(Base):
    __tablename__ = "learning_roadmaps"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    job_role_id = Column(Integer, ForeignKey("job_roles.id", ondelete="CASCADE"), nullable=False)
    skill_id = Column(Integer, ForeignKey("skills.id", ondelete="CASCADE"), nullable=False)
    course_id = Column(Integer, ForeignKey("courses.id", ondelete="SET NULL"), nullable=True)
    phase = Column(Integer, nullable=False)
    phase_title = Column(String(120), nullable=False)
    status = Column(String(20), default="pending")
    estimated_hours = Column(Integer, default=12)
    proof_url = Column(String(255), nullable=True)
    completed_at = Column(DateTime, nullable=True)

    user = relationship("User", back_populates="roadmaps")
    skill = relationship("Skill")
    course = relationship("Course")