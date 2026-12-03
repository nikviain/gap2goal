from sqlalchemy.orm import Session
from app.models.entities import Question, StudentSkill, StudentProfile

DIFFICULTY_WEIGHTS = {"easy": 1.0, "medium": 1.5, "hard": 2.0}

class AssessmentService:
    @staticmethod
    def submit_quiz(db: Session, user_id: int, skill_id: int, answers: list) -> dict:
        questions = {
            q.id: q for q in db.query(Question).filter(Question.skill_id == skill_id).all()
        }
        total_weight = 0.0
        earned_weight = 0.0
        correct_count = 0

        for ans in answers:
            q = questions.get(ans.question_id)
            if not q:
                continue
            w = DIFFICULTY_WEIGHTS.get(q.difficulty.lower(), 1.0)
            total_weight += w
            if ans.selected_index == q.correct_index:
                earned_weight += w
                correct_count += 1

        score = round((earned_weight / total_weight) * 100, 1) if total_weight > 0 else 0.0
        xp_earned = int(round(score * 0.5)) + 20

        st_skill = db.query(StudentSkill).filter(
            StudentSkill.user_id == user_id, StudentSkill.skill_id == skill_id
        ).first()
        if not st_skill:
            st_skill = StudentSkill(
                user_id=user_id,
                skill_id=skill_id,
                self_rating=score,
                verified_score=score,
                source="assessment",
            )
            db.add(st_skill)
        else:
            if score > (st_skill.verified_score or 0.0):
                st_skill.verified_score = score
            st_skill.source = "assessment"

        profile = db.query(StudentProfile).filter(StudentProfile.user_id == user_id).first()
        if profile:
            profile.xp_points += xp_earned

        db.commit()
        return {
            "skill_id": skill_id,
            "score": score,
            "correct_count": correct_count,
            "total_questions": len(answers),
            "xp_earned": xp_earned,
            "verified_score": st_skill.verified_score,
        }