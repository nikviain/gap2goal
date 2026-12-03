import numpy as np
from sqlalchemy.orm import Session, selectinload
from app.models.entities import JobRole, JobRoleSkill, StudentSkill
from app.services.skill_gap_service import SkillGapAnalyzerService

class CareerMatcherService:
    @staticmethod
    def compute_role_match(role_vec: np.ndarray, user_vec: np.ndarray, matched_count: int, total_required: int) -> float:
        norm_role = np.linalg.norm(role_vec)
        norm_user = np.linalg.norm(user_vec)
        cosine = (
            float(np.dot(role_vec, user_vec) / (norm_role * norm_user))
            if norm_role > 0 and norm_user > 0
            else 0.0
        )
        coverage = (matched_count / total_required) if total_required > 0 else 0.0
        return round(((cosine * 0.60) + (coverage * 0.40)) * 100, 1)

    @classmethod
    def recommend(cls, db: Session, user_id: int) -> list:
        roles = (
            db.query(JobRole)
            .options(selectinload(JobRole.role_skills).selectinload(JobRoleSkill.skill))
            .all()
        )
        user_skills = {
            s.skill_id: SkillGapAnalyzerService.effective_proficiency(s.verified_score, s.self_rating)
            for s in db.query(StudentSkill).filter(StudentSkill.user_id == user_id).all()
        }

        results = []
        for role in roles:
            req_items = role.role_skills
            if not req_items:
                continue
            role_vec = np.array([rs.required_proficiency * rs.importance_weight for rs in req_items], dtype=float)
            user_vec = np.array(
                [min(user_skills.get(rs.skill_id, 0.0), rs.required_proficiency) * rs.importance_weight for rs in req_items],
                dtype=float,
            )

            matched_skills = []
            missing_skills = []
            for rs in req_items:
                u_val = user_skills.get(rs.skill_id, 0.0)
                if u_val >= rs.required_proficiency * 0.7:
                    matched_skills.append(rs.skill.name)
                else:
                    missing_skills.append(rs.skill.name)

            match_pct = cls.compute_role_match(role_vec, user_vec, len(matched_skills), len(req_items))
            results.append({
                "role_id": role.id,
                "title": role.title,
                "description": role.description,
                "avg_salary_lpa": role.avg_salary_lpa,
                "match_percentage": match_pct,
                "matched_skills": matched_skills,
                "missing_skills": missing_skills,
            })

        results.sort(key=lambda r: r["match_percentage"], reverse=True)
        return results