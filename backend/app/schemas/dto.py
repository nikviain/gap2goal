from typing import List, Optional
from pydantic import BaseModel, EmailStr, Field

class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=6)
    target_role_id: Optional[int] = 1

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: int
    full_name: str

class SkillUpsertRequest(BaseModel):
    skill_id: int
    self_rating: float = Field(..., ge=0, le=100)

class ProfileUpdateRequest(BaseModel):
    college: Optional[str] = None
    degree: Optional[str] = None
    graduation_year: Optional[int] = None
    target_role_id: Optional[int] = None
    github_url: Optional[str] = None
    linkedin_url: Optional[str] = None
    bio: Optional[str] = None

class QuizAnswerItem(BaseModel):
    question_id: int
    selected_index: int

class QuizSubmitRequest(BaseModel):
    skill_id: int
    answers: List[QuizAnswerItem]

class ResumeTextRequest(BaseModel):
    resume_text: str = Field(..., min_length=25)

class RoadmapStatusUpdate(BaseModel):
    status: str = Field(..., pattern="^(pending|in_progress|completed)$")
    proof_url: Optional[str] = None