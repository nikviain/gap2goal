from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.database import Base, engine
from app.api.v1.routers import router

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Gap2Goal — Executive Career & Competency Intelligence API",
    version="2.0.0",
    description="Postgraduate M.Sc. IT Skill Gap Detection, NLP Resume ATS Scoring & Vector Career Matcher",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)

@app.get("/")
def health_check():
    return {"status": "online", "service": "Gap2Goal Royal API", "docs": "/docs"}