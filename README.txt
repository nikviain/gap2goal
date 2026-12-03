GAP2GOAL - SKILL GAP ANALYSIS AND CAREER GUIDANCE SYSTEM
=======================================================
1. Backend Setup:
   cd backend
   python -m venv venv
   source venv/bin/activate  # Windows: venv\Scripts\activate
   pip install -r requirements.txt
   python -m spacy download en_core_web_sm
   python seed.py
   uvicorn app.main:app --reload --port 8000

2. Frontend Setup:
   cd frontend
   npm install
   npm run dev

Demo Login: aarav@gap2goal.io / password
