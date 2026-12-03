from app.core.database import SessionLocal, Base, engine
from app.core.security import get_password_hash
from app.models.entities import (
    User, StudentProfile, Skill, JobRole, JobRoleSkill, StudentSkill, Course, Question
)
from app.services.roadmap_service import RoadmapService

Base.metadata.create_all(bind=engine)

def run_seed():
    db = SessionLocal()
    if db.query(Skill).first():
        print("Database already seeded.")
        return

    skills_data = [
        ("Python", "Backend", ["Python 3", "Python3"]),
        ("FastAPI", "Backend", ["Fast API"]),
        ("React", "Frontend", ["React.js", "ReactJS"]),
        ("TypeScript", "Frontend", ["TS"]),
        ("PostgreSQL", "Database", ["Postgres", "PSQL", "SQL"]),
        ("Docker", "DevOps", ["Containers", "Docker Compose"]),
        ("REST APIs", "Architecture", ["RESTful APIs", "REST"]),
        ("System Design", "Architecture", ["Distributed Systems", "Scalability"]),
        ("Machine Learning", "AI/ML", ["ML", "scikit-learn"]),
        ("NLP", "AI/ML", ["Natural Language Processing", "spaCy"]),
    ]
    skill_objs = {}
    for name, cat, aliases in skills_data:
        sk = Skill(name=name, category=cat, aliases=aliases)
        db.add(sk)
        db.flush()
        skill_objs[name] = sk

    roles_data = [
        ("Full-Stack Python & React Engineer", "End-to-end web engineering with FastAPI, React TypeScript, PostgreSQL, and Docker.", "8 – 14 LPA", [
            ("Python", 85, 1.4), ("FastAPI", 80, 1.3), ("React", 85, 1.4),
            ("TypeScript", 75, 1.1), ("PostgreSQL", 80, 1.2), ("Docker", 70, 1.0),
            ("REST APIs", 85, 1.3), ("System Design", 70, 1.1),
        ]),
        ("Frontend React Developer", "Modern responsive web interfaces with React, TypeScript, and REST integration.", "6 – 11 LPA", [
            ("React", 90, 1.5), ("TypeScript", 85, 1.4), ("REST APIs", 80, 1.2), ("Docker", 60, 0.9),
        ]),
        ("Backend Software Engineer", "High-throughput APIs, relational modeling, and distributed architecture.", "8 – 15 LPA", [
            ("Python", 90, 1.5), ("FastAPI", 85, 1.4), ("PostgreSQL", 85, 1.4),
            ("REST APIs", 90, 1.3), ("Docker", 75, 1.1), ("System Design", 80, 1.3),
        ]),
        ("Data Scientist & AI Engineer", "NLP pipelines, predictive modeling, and production ML deployment.", "9 – 16 LPA", [
            ("Python", 90, 1.5), ("Machine Learning", 85, 1.5), ("NLP", 85, 1.4),
            ("PostgreSQL", 70, 1.0), ("Docker", 65, 1.0),
        ]),
    ]
    role_objs = {}
    for title, desc, sal, reqs in roles_data:
        jr = JobRole(title=title, description=desc, avg_salary_lpa=sal)
        db.add(jr)
        db.flush()
        role_objs[title] = jr
        for sk_name, req_prof, weight in reqs:
            db.add(JobRoleSkill(
                job_role_id=jr.id,
                skill_id=skill_objs[sk_name].id,
                required_proficiency=req_prof,
                importance_weight=weight,
            ))

    for name, sk in skill_objs.items():
        for diff, hrs in [("Beginner", 10), ("Intermediate", 16), ("Advanced", 20)]:
            db.add(Course(
                skill_id=sk.id,
                title=f"{name} {diff} Mastery Track",
                provider="Gap2Goal Executive Academy",
                difficulty=diff,
                estimated_hours=hrs,
                url="https://docs.python.org/3/",
            ))
        db.add(Question(
            skill_id=sk.id,
            prompt=f"Which practice represents enterprise engineering standards in {name}?",
            options=["Type-safe modular architecture & automated tests", "Hardcoding secrets in source files", "Bypassing input schema validation", "Swallowing runtime exceptions"],
            correct_index=0,
            difficulty="easy",
        ))
        db.add(Question(
            skill_id=sk.id,
            prompt=f"What is the most effective way to eliminate latency bottlenecks in {name}?",
            options=["Profiling hotspots, query indexing & async I/O", "Sequential blocking loops on the main thread", "Removing database constraints", "Unbounded global state mutation"],
            correct_index=0,
            difficulty="hard",
        ))

    demo = User(full_name="Aarav Kulkarni", email="aarav@gap2goal.io", hashed_password=get_password_hash("password"))
    db.add(demo)
    db.flush()
    db.add(StudentProfile(
        user_id=demo.id,
        college="VIVA College, Virar (University of Mumbai)",
        degree="M.Sc. IT",
        graduation_year=2026,
        target_role_id=role_objs["Full-Stack Python & React Engineer"].id,
        github_url="https://github.com/aarav-dev",
        linkedin_url="https://linkedin.com/in/aarav-kulkarni",
        bio="Postgraduate M.Sc. IT scholar specializing in full-stack Python, React, and NLP analytics.",
        xp_points=125,
    ))
    initial_skills = [
        ("Python", 80, 78, "assessment"),
        ("React", 75, 70, "assessment"),
        ("PostgreSQL", 65, 60, "profile"),
        ("FastAPI", 55, 0, "profile"),
        ("REST APIs", 60, 0, "resume"),
        ("TypeScript", 50, 0, "profile"),
        ("Docker", 30, 0, "profile"),
        ("System Design", 25, 0, "profile"),
    ]
    for sk_name, self_r, ver_s, src in initial_skills:
        db.add(StudentSkill(
            user_id=demo.id,
            skill_id=skill_objs[sk_name].id,
            self_rating=self_r,
            verified_score=ver_s,
            source=src,
        ))

    db.commit()
    RoadmapService.regenerate(db, demo.id)
    print("Seed completed successfully! Login: aarav@gap2goal.io / password")

if __name__ == "__main__":
    run_seed()