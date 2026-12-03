import re
import pymupdf
import spacy
from spacy.matcher import PhraseMatcher
from sqlalchemy.orm import Session, selectinload
from app.models.entities import Skill, StudentSkill, StudentProfile, JobRole, JobRoleSkill, ResumeAnalysis

try:
    nlp = spacy.load("en_core_web_sm")
except OSError:
    nlp = spacy.blank("en")

class ResumeAnalyzerService:
    @staticmethod
    def extract_text_from_bytes(file_bytes: bytes, filename: str) -> str:
        lower = filename.lower()
        if lower.endswith(".pdf"):
            doc = pymupdf.open(stream=file_bytes, filetype="pdf")
            return "\n".join(page.get_text("text") for page in doc)
        return file_bytes.decode("utf-8", errors="ignore")

    @classmethod
    def analyze_text(cls, db: Session, user_id: int, text: str, filename: str = "pasted_resume.txt") -> dict:
        all_skills = db.query(Skill).all()
        matcher = PhraseMatcher(nlp.vocab, attr="LOWER")

        for sk in all_skills:
            terms = [sk.name] + (sk.aliases or [])
            patterns = [nlp.make_doc(t) for t in terms if t]
            matcher.add(str(sk.id), patterns)

        doc = nlp(text)
        matches = matcher(doc)
        detected_map = {}
        for match_id, start, end in matches:
            sk_id = int(nlp.vocab.strings[match_id])
            sk_obj = next((s for s in all_skills if s.id == sk_id), None)
            if sk_obj:
                detected_map[sk_id] = sk_obj

        for sk_id, sk_obj in detected_map.items():
            existing = db.query(StudentSkill).filter(
                StudentSkill.user_id == user_id, StudentSkill.skill_id == sk_id
            ).first()
            if not existing:
                db.add(StudentSkill(
                    user_id=user_id,
                    skill_id=sk_id,
                    self_rating=68.0,
                    verified_score=0.0,
                    source="resume",
                ))
            elif existing.self_rating < 65.0:
                existing.self_rating = 68.0

        ats_score = 0
        feedback = []
        lower_text = text.lower()

        if re.search(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}", text):
            ats_score += 15
        else:
            feedback.append("Add a professional email address in the resume header (+15 ATS pts).")

        if any(k in lower_text for k in ["github.com", "linkedin.com", "portfolio", "http"]):
            ats_score += 15
        else:
            feedback.append("Include GitHub, LinkedIn, or live project portfolio URLs (+15 ATS pts).")

        sections_found = sum(1 for sec in ["experience", "project", "education", "skill"] if sec in lower_text)
        ats_score += min(20, sections_found * 5)
        if sections_found < 4:
            feedback.append("Ensure standard ATS headings: Education, Skills, Projects, and Experience.")

        metrics = re.findall(r"\b\d+(?:\.\d+)?%|\b\d+\+?\s*(?:users|clients|requests|ms|x|projects)", lower_text)
        if len(metrics) >= 2:
            ats_score += 20
        elif len(metrics) == 1:
            ats_score += 10
            feedback.append("Add more quantified outcomes (e.g., 'reduced API latency by 35%').")
        else:
            feedback.append("Quantify project and internship impact using numbers and percentages (+20 ATS pts).")

        profile = db.query(StudentProfile).filter(StudentProfile.user_id == user_id).first()
        missing_keywords = []
        if profile and profile.target_role_id:
            role = (
                db.query(JobRole)
                .options(selectinload(JobRole.role_skills).selectinload(JobRoleSkill.skill))
                .filter(JobRole.id == profile.target_role_id)
                .first()
            )
            req_names = [rs.skill.name for rs in role.role_skills] if role else []
            detected_names = {s.name for s in detected_map.values()}
            missing_keywords = [name for name in req_names if name not in detected_names]
            if req_names:
                alignment_ratio = (len(req_names) - len(missing_keywords)) / len(req_names)
                ats_score += round(alignment_ratio * 30)
            else:
                ats_score += min(30, len(detected_map) * 5)
        else:
            ats_score += min(30, len(detected_map) * 5)

        if missing_keywords:
            feedback.append(f"Incorporate missing target-role keywords: {', '.join(missing_keywords[:5])}.")

        extracted_names = sorted([s.name for s in detected_map.values()])
        record = ResumeAnalysis(
            user_id=user_id,
            filename=filename,
            ats_score=min(100.0, float(ats_score)),
            extracted_skills=extracted_names,
            missing_keywords=missing_keywords,
            feedback=feedback,
        )
        db.add(record)
        db.commit()
        db.refresh(record)

        return {
            "id": record.id,
            "filename": record.filename,
            "ats_score": record.ats_score,
            "extracted_skills": record.extracted_skills,
            "missing_keywords": record.missing_keywords,
            "feedback": record.feedback,
        }