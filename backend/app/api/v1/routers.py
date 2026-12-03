from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_password_hash, verify_password, create_access_token, get_current_user
from app.models.entities import (
    User, StudentProfile, StudentSkill, Skill, JobRole, Course, Question
)
from app.schemas.dto import (
    RegisterRequest, LoginRequest, TokenResponse, ProfileUpdateRequest,
    SkillUpsertRequest, QuizSubmitRequest, ResumeTextRequest, RoadmapStatusUpdate
)
from app.services.skill_gap_service import SkillGapAnalyzerService
from app.services.career_matcher_service import CareerMatcherService
from app.services.resume_service import ResumeAnalyzerService
from app.services.assessment_service import AssessmentService
from app.services.roadmap_service import RoadmapService

router = APIRouter(prefix="/api/v1")

@router.post("/auth/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    if db.query(User).filter(User.email == payload.email.lower().strip()).first():
        raise HTTPException(status_code=400, detail="Email address is already registered.")
    user = User(
        full_name=payload.full_name.strip(),
        email=payload.email.lower().strip(),
        hashed_password=get_password_hash(payload.password),
    )
    db.add(user)
    db.flush()
    profile = StudentProfile(user_id=user.id, target_role_id=payload.target_role_id or 1, xp_points=50)
    db.add(profile)
    db.commit()
    RoadmapService.regenerate(db, user.id)
    token = create_access_token({"sub": str(user.id)})
    return TokenResponse(access_token=token, user_id=user.id, full_name=user.full_name)

@router.post("/auth/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower().strip()).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    token = create_access_token({"sub": str(user.id)})
    return TokenResponse(access_token=token, user_id=user.id, full_name=user.full_name)

@router.get("/profile")
def get_profile(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    profile = db.query(StudentProfile).filter(StudentProfile.user_id == user.id).first()
    user_skills = db.query(StudentSkill).filter(StudentSkill.user_id == user.id).all()
    all_skills = db.query(Skill).all()
    roles = db.query(JobRole).all()
    return {
        "user": {"id": user.id, "full_name": user.full_name, "email": user.email},
        "profile": {
            "college": profile.college,
            "degree": profile.degree,
            "graduation_year": profile.graduation_year,
            "target_role_id": profile.target_role_id,
            "github_url": profile.github_url,
            "linkedin_url": profile.linkedin_url,
            "bio": profile.bio,
            "readiness_score": profile.readiness_score,
            "xp_points": profile.xp_points,
        },
        "skills": [
            {
                "id": s.id,
                "skill_id": s.skill_id,
                "skill_name": s.skill.name,
                "category": s.skill.category,
                "self_rating": s.self_rating,
                "verified_score": s.verified_score,
                "source": s.source,
            }
            for s in user_skills
        ],
        "catalog_skills": [{"id": s.id, "name": s.name, "category": s.category} for s in all_skills],
        "job_roles": [{"id": r.id, "title": r.title} for r in roles],
    }

@router.put("/profile")
def update_profile(payload: ProfileUpdateRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    profile = db.query(StudentProfile).filter(StudentProfile.user_id == user.id).first()
    role_changed = payload.target_role_id and payload.target_role_id != profile.target_role_id
    for field, val in payload.model_dump(exclude_unset=True).items():
        setattr(profile, field, val)
    db.commit()
    if role_changed:
        RoadmapService.regenerate(db, user.id)
    return SkillGapAnalyzerService.analyze(db, user.id)

@router.put("/profile/skills")
def upsert_skill(payload: SkillUpsertRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    st_skill = db.query(StudentSkill).filter(
        StudentSkill.user_id == user.id, StudentSkill.skill_id == payload.skill_id
    ).first()
    if st_skill:
        st_skill.self_rating = payload.self_rating
    else:
        db.add(StudentSkill(
            user_id=user.id, skill_id=payload.skill_id, self_rating=payload.self_rating, source="profile"
        ))
    db.commit()
    return SkillGapAnalyzerService.analyze(db, user.id)

@router.get("/assessments/questions/{skill_id}")
def get_questions(skill_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    order_map = {"easy": 0, "medium": 1, "hard": 2}
    qs = db.query(Question).filter(Question.skill_id == skill_id).all()
    qs.sort(key=lambda q: order_map.get(q.difficulty, 1))
    return [
        {"id": q.id, "prompt": q.prompt, "options": q.options, "difficulty": q.difficulty}
        for q in qs
    ]

@router.post("/assessments/submit")
def submit_quiz(payload: QuizSubmitRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    res = AssessmentService.submit_quiz(db, user.id, payload.skill_id, payload.answers)
    SkillGapAnalyzerService.analyze(db, user.id)
    return res

@router.post("/resume/analyze")
def analyze_resume_text(payload: ResumeTextRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    res = ResumeAnalyzerService.analyze_text(db, user.id, payload.resume_text)
    SkillGapAnalyzerService.analyze(db, user.id)
    return res

@router.post("/resume/upload")
async def upload_resume_file(file: UploadFile = File(...), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not file.filename.lower().endswith((".pdf", ".txt", ".md")):
        raise HTTPException(status_code=400, detail="Only .pdf, .txt, or .md files are supported.")
    raw = await file.read()
    if len(raw) > 5 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File size exceeds 5 MB limit.")
    text = ResumeAnalyzerService.extract_text_from_bytes(raw, file.filename)
    if len(text.strip()) < 25:
        raise HTTPException(status_code=422, detail="Extracted resume text is too short.")
    res = ResumeAnalyzerService.analyze_text(db, user.id, text, file.filename)
    SkillGapAnalyzerService.analyze(db, user.id)
    return res

@router.get("/analytics/gaps")
def get_skill_gaps(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return SkillGapAnalyzerService.analyze(db, user.id)

@router.get("/careers/recommendations")
def get_career_recommendations(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return CareerMatcherService.recommend(db, user.id)

@router.get("/courses")
def get_courses(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    analysis = SkillGapAnalyzerService.analyze(db, user.id)
    gap_ids = {g["skill_id"] for g in analysis["gaps"] if g["priority"] != "MASTERED"}
    courses = db.query(Course).all()
    return [
        {
            "id": c.id,
            "title": c.title,
            "provider": c.provider,
            "difficulty": c.difficulty,
            "estimated_hours": c.estimated_hours,
            "url": c.url,
            "skill_name": c.skill.name,
            "is_gap_recommended": c.skill_id in gap_ids,
        }
        for c in courses
    ]

@router.get("/roadmap")
def get_roadmap(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return RoadmapService.get_roadmap(db, user.id)

@router.post("/roadmap/regenerate")
def regenerate_roadmap(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return RoadmapService.regenerate(db, user.id)

@router.patch("/roadmap/{item_id}")
def patch_roadmap_item(item_id: int, payload: RoadmapStatusUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    updated = RoadmapService.update_milestone(db, user.id, item_id, payload.status, payload.proof_url)
    if not updated:
        raise HTTPException(status_code=404, detail="Roadmap milestone not found.")
    return updated