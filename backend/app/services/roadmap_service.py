from datetime import datetime, timezone
from sqlalchemy.orm import Session
from app.models.entities import LearningRoadmap, Course, StudentSkill, StudentProfile
from app.services.skill_gap_service import SkillGapAnalyzerService

PHASE_TITLES = {
    1: "Phase I · Core Foundations",
    2: "Phase II · Primary Stack & Applied Projects",
    3: "Phase III · Architecture Scaling & Interview Mastery",
}

class RoadmapService:
    @classmethod
    def regenerate(cls, db: Session, user_id: int) -> dict:
        analysis = SkillGapAnalyzerService.analyze(db, user_id)
        role_id = analysis.get("target_role", {}).get("id")
        if not role_id:
            return {"completion_percentage": 100.0, "remaining_hours": 0, "items": []}

        existing = db.query(LearningRoadmap).filter(
            LearningRoadmap.user_id == user_id,
            LearningRoadmap.job_role_id == role_id,
        ).all()
        active_skill_ids = set()
        for item in existing:
            if item.status in ("in_progress", "completed"):
                active_skill_ids.add(item.skill_id)
            else:
                db.delete(item)
        db.flush()

        for gap in analysis["gaps"]:
            if gap["priority"] == "MASTERED" or gap["skill_id"] in active_skill_ids:
                continue

            if gap["priority"] == "CRITICAL":
                phase = 1
                diff = "Beginner"
            elif gap["priority"] == "MODERATE":
                phase = 2
                diff = "Intermediate"
            else:
                phase = 3
                diff = "Advanced"

            course = (
                db.query(Course)
                .filter(Course.skill_id == gap["skill_id"], Course.difficulty == diff)
                .first()
            ) or db.query(Course).filter(Course.skill_id == gap["skill_id"]).first()

            db.add(LearningRoadmap(
                user_id=user_id,
                job_role_id=role_id,
                skill_id=gap["skill_id"],
                course_id=course.id if course else None,
                phase=phase,
                phase_title=PHASE_TITLES[phase],
                status="pending",
                estimated_hours=course.estimated_hours if course else 14,
            ))

        db.commit()
        return cls.get_roadmap(db, user_id)

    @staticmethod
    def get_roadmap(db: Session, user_id: int) -> dict:
        profile = db.query(StudentProfile).filter(StudentProfile.user_id == user_id).first()
        items = (
            db.query(LearningRoadmap)
            .filter(
                LearningRoadmap.user_id == user_id,
                LearningRoadmap.job_role_id == (profile.target_role_id if profile else 1),
            )
            .order_by(LearningRoadmap.phase.asc(), LearningRoadmap.id.asc())
            .all()
        )
        total = len(items)
        completed = sum(1 for i in items if i.status == "completed")
        remaining_hours = sum(i.estimated_hours for i in items if i.status != "completed")
        completion_pct = round((completed / total) * 100, 1) if total > 0 else 100.0

        serialized = []
        for i in items:
            serialized.append({
                "id": i.id,
                "phase": i.phase,
                "phase_title": i.phase_title,
                "skill_name": i.skill.name if i.skill else "",
                "course_title": i.course.title if i.course else "Self-Directed Capstone",
                "course_provider": i.course.provider if i.course else "Official Docs",
                "course_url": i.course.url if i.course else "#",
                "status": i.status,
                "estimated_hours": i.estimated_hours,
                "proof_url": i.proof_url,
            })

        return {
            "completion_percentage": completion_pct,
            "remaining_hours": remaining_hours,
            "items": serialized,
        }

    @classmethod
    def update_milestone(cls, db: Session, user_id: int, item_id: int, status: str, proof_url: str = None) -> dict:
        item = db.query(LearningRoadmap).filter(
            LearningRoadmap.id == item_id, LearningRoadmap.user_id == user_id
        ).first()
        if not item:
            return None

        first_completion = (status == "completed" and item.completed_at is None)
        item.status = status
        if proof_url is not None:
            item.proof_url = proof_url

        if first_completion:
            item.completed_at = datetime.now(timezone.utc)
            profile = db.query(StudentProfile).filter(StudentProfile.user_id == user_id).first()
            if profile:
                profile.xp_points += 75
            st_skill = db.query(StudentSkill).filter(
                StudentSkill.user_id == user_id, StudentSkill.skill_id == item.skill_id
            ).first()
            if st_skill:
                st_skill.verified_score = min(85.0, (st_skill.verified_score or 0.0) + 25.0)
            else:
                db.add(StudentSkill(
                    user_id=user_id,
                    skill_id=item.skill_id,
                    self_rating=70.0,
                    verified_score=65.0,
                    source="roadmap",
                ))

        db.commit()
        SkillGapAnalyzerService.analyze(db, user_id)
        return cls.get_roadmap(db, user_id)