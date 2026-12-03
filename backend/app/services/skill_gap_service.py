from sqlalchemy.orm import Session, selectinload
from app.models.entities import StudentProfile, StudentSkill, JobRole, JobRoleSkill

class SkillGapAnalyzerService:
    @staticmethod
    def effective_proficiency(verified_score: float, self_rating: float) -> float:
        return max(verified_score or 0.0, round((self_rating or 0.0) * 0.65, 1))

    @staticmethod
    def get_readiness_tier(jrs: float) -> str:
        if jrs >= 80.0:
            return "Interview Ready"
        elif jrs >= 60.0:
            return "Near Ready (Minor Gaps)"
        elif jrs >= 35.0:
            return "Skill Building Phase"
        return "Foundation Phase"

    @classmethod
    def analyze(cls, db: Session, user_id: int) -> dict:
        profile = db.query(StudentProfile).filter(StudentProfile.user_id == user_id).first()
        if not profile or not profile.target_role_id:
            role = db.query(JobRole).first()
            if not role:
                return {"jrs": 0.0, "tier": "Foundation Phase", "gaps": [], "radar": {"labels": [], "required": [], "current": []}}
            if profile:
                profile.target_role_id = role.id
                db.commit()

        role = (
            db.query(JobRole)
            .options(selectinload(JobRole.role_skills).selectinload(JobRoleSkill.skill))
            .filter(JobRole.id == profile.target_role_id)
            .first()
        )
        user_skills = {
            s.skill_id: s for s in db.query(StudentSkill).filter(StudentSkill.user_id == user_id).all()
        }

        weighted_req_total = 0.0
        weighted_ach_total = 0.0
        gaps = []
        radar_labels, radar_required, radar_current = [], [], []

        for rs in role.role_skills:
            st_skill = user_skills.get(rs.skill_id)
            self_val = st_skill.self_rating if st_skill else 0.0
            ver_val = st_skill.verified_score if st_skill else 0.0
            current = cls.effective_proficiency(ver_val, self_val)
            required = rs.required_proficiency
            weight = rs.importance_weight

            weighted_req_total += required * weight
            weighted_ach_total += min(current, required) * weight
            deficit = max(0.0, round(required - current, 1))

            if deficit == 0:
                priority = "MASTERED"
            elif deficit >= 30 or (deficit >= 20 and weight >= 1.3):
                priority = "CRITICAL"
            elif deficit >= 15:
                priority = "MODERATE"
            else:
                priority = "MINOR"

            gaps.append({
                "skill_id": rs.skill_id,
                "skill_name": rs.skill.name,
                "category": rs.skill.category,
                "required": required,
                "current": current,
                "self_rating": self_val,
                "verified_score": ver_val,
                "weight": weight,
                "deficit": deficit,
                "priority": priority,
            })

            radar_labels.append(rs.skill.name)
            radar_required.append(required)
            radar_current.append(current)

        jrs = round((weighted_ach_total / weighted_req_total) * 100, 1) if weighted_req_total > 0 else 0.0
        profile.readiness_score = jrs
        db.commit()

        priority_order = {"CRITICAL": 0, "MODERATE": 1, "MINOR": 2, "MASTERED": 3}
        gaps.sort(key=lambda x: (priority_order[x["priority"]], -x["deficit"]))

        return {
            "target_role": {"id": role.id, "title": role.title, "description": role.description, "avg_salary_lpa": role.avg_salary_lpa},
            "jrs": jrs,
            "tier": cls.get_readiness_tier(jrs),
            "xp_points": profile.xp_points,
            "gaps": gaps,
            "radar": {
                "labels": radar_labels,
                "required": radar_required,
                "current": radar_current,
            },
        }