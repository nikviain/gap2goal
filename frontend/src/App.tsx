import React, { useEffect, useState } from "react";
import {
  Chart as ChartJS,
  RadialLinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
} from "chart.js";
import { Radar } from "react-chartjs-2";
import {
  Layers,
  LayoutDashboard,
  FileSearch,
  Compass,
  GitBranch,
  GraduationCap,
  SlidersHorizontal,
  LogOut,
  CheckCircle2,
  Sparkles,
  UploadCloud,
  ArrowRight,
  ShieldCheck,
  TrendingUp,
  AlertTriangle,
  Clock,
  Target,
  ChevronRight,
  Search,
  Bell,
  Briefcase,
  Award,
  Code2,
} from "lucide-react";
import api from "./api/client";

ChartJS.register(RadialLinearScale, PointElement, LineElement, Filler, Tooltip, Legend);

type TabType = "dashboard" | "quiz" | "resume" | "careers" | "roadmap" | "profile";

export default function App() {
  const [token, setToken] = useState<string | null>(localStorage.getItem("gap2goal_token"));
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("aarav@gap2goal.io");
  const [password, setPassword] = useState("password");
  const [authError, setAuthError] = useState("");
  const [loadingAuth, setLoadingAuth] = useState(false);

  const [tab, setTab] = useState<TabType>("dashboard");
  const [profileData, setProfileData] = useState<any>(null);
  const [analytics, setAnalytics] = useState<any>(null);
  const [careers, setCareers] = useState<any[]>([]);
  const [roadmap, setRoadmap] = useState<any>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Quiz state
  const [selectedSkillId, setSelectedSkillId] = useState<number>(1);
  const [questions, setQuestions] = useState<any[]>([]);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [quizResult, setQuizResult] = useState<any>(null);

  // Resume state
  const [resumeText, setResumeText] = useState("");
  const [atsResult, setAtsResult] = useState<any>(null);
  const [uploading, setUploading] = useState(false);

  // Skill editor state
  const [newSkillId, setNewSkillId] = useState<number>(1);
  const [newSkillRating, setNewSkillRating] = useState<number>(75);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadAll = async () => {
    try {
      const [pRes, gRes, cRes, rRes] = await Promise.all([
        api.get("/profile"),
        api.get("/analytics/gaps"),
        api.get("/careers/recommendations"),
        api.get("/roadmap"),
      ]);
      setProfileData(pRes.data);
      setAnalytics(gRes.data);
      setCareers(cRes.data);
      setRoadmap(rRes.data);
      if (pRes.data.catalog_skills?.length > 0 && !selectedSkillId) {
        setSelectedSkillId(pRes.data.catalog_skills[0].id);
        setNewSkillId(pRes.data.catalog_skills[0].id);
      }
    } catch {
      logout();
    }
  };

  useEffect(() => {
    if (token) loadAll();
  }, [token]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setLoadingAuth(true);
    try {
      const endpoint = authMode === "login" ? "/auth/login" : "/auth/register";
      const payload =
        authMode === "login"
          ? { email, password }
          : { full_name: fullName, email, password, target_role_id: 1 };
      const res = await api.post(endpoint, payload);
      localStorage.setItem("gap2goal_token", res.data.access_token);
      setToken(res.data.access_token);
    } catch (err: any) {
      setAuthError(
        err.response?.data?.detail ||
          "Cannot connect to API server at http://127.0.0.1:8000. Ensure FastAPI is running."
      );
    } finally {
      setLoadingAuth(false);
    }
  };

  const logout = () => {
    localStorage.removeItem("gap2goal_token");
    setToken(null);
  };

  const loadQuiz = async (skillId: number) => {
    setSelectedSkillId(skillId);
    setQuizResult(null);
    setAnswers({});
    const res = await api.get(`/assessments/questions/${skillId}`);
    setQuestions(res.data);
  };

  useEffect(() => {
    if (token && tab === "quiz" && selectedSkillId) {
      loadQuiz(selectedSkillId);
    }
  }, [tab]);

  const submitQuiz = async () => {
    const formatted = Object.entries(answers).map(([qId, idx]) => ({
      question_id: Number(qId),
      selected_index: idx,
    }));
    if (formatted.length === 0) return;
    const res = await api.post("/assessments/submit", { skill_id: selectedSkillId, answers: formatted });
    setQuizResult(res.data);
    notify(`Assessment verified: ${res.data.score}% (+${res.data.xp_earned} XP)`);
    loadAll();
  };

  const handleResumeText = async () => {
    if (resumeText.trim().length < 25) return;
    setUploading(true);
    try {
      const res = await api.post("/resume/analyze", { resume_text: resumeText });
      setAtsResult(res.data);
      notify(`ATS Scan Complete — Score: ${res.data.ats_score}/100`);
      loadAll();
    } finally {
      setUploading(false);
    }
  };

  const handleResumeFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await api.post("/resume/upload", formData);
      setAtsResult(res.data);
      notify(`Parsed ${file.name} — ATS Score: ${res.data.ats_score}/100`);
      loadAll();
    } finally {
      setUploading(false);
    }
  };

  const switchRole = async (roleId: number, title: string) => {
    await api.put("/profile", { target_role_id: roleId });
    notify(`Target role updated to ${title}`);
    loadAll();
    setTab("dashboard");
  };

  const completeStep = async (id: number) => {
    await api.patch(`/roadmap/${id}`, { status: "completed", proof_url: "https://github.com" });
    notify("Milestone completed! +75 XP & skill proficiency boosted.");
    loadAll();
  };

  const saveSkillRating = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.put("/profile/skills", { skill_id: newSkillId, self_rating: newSkillRating });
    notify("Skill proficiency saved & Job Readiness recalculated.");
    loadAll();
  };

  // ============================================================================
  // ENTERPRISE SPLIT-SCREEN LOGIN / ONBOARDING VIEW
  // ============================================================================
  if (!token) {
    return (
      <div className="min-h-screen bg-[#060913] text-slate-100 grid lg:grid-cols-12">
        {/* Left Brand & Product Showcase */}
        <div className="hidden lg:flex lg:col-span-7 relative overflow-hidden bg-gradient-to-br from-[#0B1121] via-[#0F172A] to-[#060913] border-r border-slate-800/80 p-12 flex-col justify-between">
          <div className="absolute -top-24 -left-24 w-96 h-96 bg-indigo-600/20 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-12 right-12 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-amber-500 p-[1px]">
              <div className="h-full w-full rounded-xl bg-[#0B1121] flex items-center justify-center">
                <Layers className="w-5 h-5 text-amber-400" />
              </div>
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-white">Gap2Goal</span>
              <span className="ml-2 text-[11px] font-mono uppercase px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
                v3.0 Enterprise
              </span>
            </div>
          </div>

          <div className="relative max-w-xl space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900/90 border border-slate-800 text-xs text-slate-300">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>AI-Driven Competency Benchmarking & Career Intelligence</span>
            </div>
            <h1 className="text-4xl xl:text-5xl font-extrabold tracking-tight text-white leading-[1.15]">
              Bridge the gap between{" "}
              <span className="bg-gradient-to-r from-indigo-400 via-sky-300 to-amber-300 bg-clip-text text-transparent">
                academic potential
              </span>{" "}
              and industry mastery.
            </h1>
            <p className="text-slate-400 text-base leading-relaxed">
              Quantify your Job Readiness Score against weighted engineering benchmarks, audit resume ATS alignment with spaCy NLP, and execute a phased learning roadmap.
            </p>

            {/* Preview Metric Cards */}
            <div className="grid grid-cols-3 gap-4 pt-4">
              <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800/90 backdrop-blur">
                <div className="text-xs text-slate-400">Readiness Engine</div>
                <div className="text-xl font-bold text-white mt-1">Weighted JRS</div>
                <div className="text-[11px] text-emerald-400 mt-1">Verified + Self-Rated</div>
              </div>
              <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800/90 backdrop-blur">
                <div className="text-xs text-slate-400">NLP Diagnostics</div>
                <div className="text-xl font-bold text-white mt-1">100-Pt ATS</div>
                <div className="text-[11px] text-indigo-400 mt-1">PyMuPDF + spaCy</div>
              </div>
              <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800/90 backdrop-blur">
                <div className="text-xs text-slate-400">Career Vector</div>
                <div className="text-xl font-bold text-white mt-1">Cosine Fit</div>
                <div className="text-[11px] text-amber-400 mt-1">NumPy Role Ranking</div>
              </div>
            </div>
          </div>

          <div className="relative flex items-center justify-between text-xs text-slate-500 border-t border-slate-800/80 pt-6">
            <span>Department of Information Technology · M.Sc. IT</span>
            <span className="font-mono">FastAPI · PostgreSQL · React TS</span>
          </div>
        </div>

        {/* Right Sign-In Form */}
        <div className="lg:col-span-5 flex items-center justify-center p-6 sm:p-12">
          <div className="w-full max-w-md space-y-7">
            <div>
              <h2 className="text-2xl font-bold text-white tracking-tight">
                {authMode === "login" ? "Sign in to your workspace" : "Create your scholar account"}
              </h2>
              <p className="text-sm text-slate-400 mt-1.5">
                {authMode === "login"
                  ? "Enter your credentials to access your competency dashboard."
                  : "Initialize your skill profile and target career roadmap."}
              </p>
            </div>

            <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-900 border border-slate-800">
              <button
                type="button"
                onClick={() => { setAuthMode("login"); setAuthError(""); }}
                className={`py-2 text-xs font-semibold rounded-lg transition ${
                  authMode === "login" ? "bg-indigo-600 text-white shadow" : "text-slate-400 hover:text-white"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => { setAuthMode("register"); setAuthError(""); }}
                className={`py-2 text-xs font-semibold rounded-lg transition ${
                  authMode === "register" ? "bg-indigo-600 text-white shadow" : "text-slate-400 hover:text-white"
                }`}
              >
                Register
              </button>
            </div>

            {authError && (
              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                <span>{authError}</span>
              </div>
            )}

            <form onSubmit={handleAuth} className="space-y-4">
              {authMode === "register" && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Full Name</label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Aarav Kulkarni"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900/90 border border-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none text-sm text-white"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900/90 border border-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900/90 border border-slate-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none text-sm text-white"
                />
              </div>

              <button
                type="submit"
                disabled={loadingAuth}
                className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm transition flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/25 cursor-pointer"
              >
                <span>{loadingAuth ? "Authenticating..." : authMode === "login" ? "Continue to Dashboard" : "Create Workspace"}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800/80 flex items-center justify-between text-xs">
              <span className="text-slate-400">Seeded Demo Credentials</span>
              <button
                type="button"
                onClick={() => { setEmail("aarav@gap2goal.io"); setPassword("password"); }}
                className="font-mono text-indigo-400 hover:text-indigo-300 underline underline-offset-2"
              >
                aarav@gap2goal.io / password
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // AUTHENTICATED ENTERPRISE SAAS WORKSPACE
  // ============================================================================
  const radarData = analytics
    ? {
        labels: analytics.radar.labels,
        datasets: [
          {
            label: "Role Benchmark",
            data: analytics.radar.required,
            backgroundColor: "rgba(245, 158, 11, 0.12)",
            borderColor: "#f59e0b",
            pointBackgroundColor: "#f59e0b",
            borderWidth: 2,
          },
          {
            label: "Current Proficiency",
            data: analytics.radar.current,
            backgroundColor: "rgba(99, 102, 241, 0.25)",
            borderColor: "#6366f1",
            pointBackgroundColor: "#818cf8",
            borderWidth: 2,
          },
        ],
      }
    : null;

  const radarOptions: any = {
    maintainAspectRatio: false,
    scales: {
      r: {
        min: 0,
        max: 100,
        ticks: { display: false },
        grid: { color: "rgba(148, 163, 184, 0.12)" },
        angleLines: { color: "rgba(148, 163, 184, 0.12)" },
        pointLabels: { color: "#cbd5e1", font: { size: 11, weight: "500" } },
      },
    },
    plugins: {
      legend: {
        position: "bottom",
        labels: { color: "#cbd5e1", boxWidth: 12, padding: 16, font: { size: 12 } },
      },
    },
  };

  const priorityPill = (priority: string) => {
    switch (priority) {
      case "CRITICAL":
        return "bg-rose-500/10 text-rose-400 border-rose-500/30";
      case "MODERATE":
        return "bg-amber-500/10 text-amber-400 border-amber-500/30";
      case "MINOR":
        return "bg-sky-500/10 text-sky-400 border-sky-500/30";
      default:
        return "bg-emerald-500/10 text-emerald-400 border-emerald-500/30";
    }
  };

  const navItems: { id: TabType; label: string; icon: any; badge?: string }[] = [
    { id: "dashboard", label: "Overview", icon: LayoutDashboard },
    { id: "quiz", label: "Skill Assessments", icon: GraduationCap },
    { id: "resume", label: "Resume ATS Audit", icon: FileSearch },
    { id: "careers", label: "Career Matcher", icon: Compass },
    { id: "roadmap", label: "Learning Roadmap", icon: GitBranch, badge: roadmap ? `${roadmap.completion_percentage}%` : undefined },
    { id: "profile", label: "Skills & Profile", icon: SlidersHorizontal },
  ];

  return (
    <div className="min-h-screen bg-[#060913] text-slate-100 flex">
      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-slate-900 border border-indigo-500/50 text-sm text-white shadow-2xl">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Left App Sidebar */}
      <aside className="w-64 bg-[#0B1121] border-r border-slate-800/80 flex flex-col justify-between shrink-0 sticky top-0 h-screen">
        <div>
          {/* Workspace Brand */}
          <div className="h-16 px-5 border-b border-slate-800/80 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-lg bg-indigo-600 flex items-center justify-center shadow-md shadow-indigo-600/30">
                <Layers className="w-4 h-4 text-white" />
              </div>
              <span className="font-bold text-base tracking-tight text-white">Gap2Goal</span>
            </div>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">PRO</span>
          </div>

          {/* Navigation */}
          <div className="p-3 space-y-1">
            <div className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Platform Modules
            </div>
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
                    active
                      ? "bg-indigo-600/15 text-indigo-300 border border-indigo-500/30"
                      : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-200 border border-transparent"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className={`w-4 h-4 ${active ? "text-indigo-400" : "text-slate-500"}`} />
                    <span>{item.label}</span>
                  </div>
                  {item.badge && (
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* User Footer Card */}
        <div className="p-3 border-t border-slate-800/80 space-y-2">
          {profileData && (
            <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800/90 flex items-center gap-3">
              <div className="h-9 w-9 rounded-full bg-gradient-to-tr from-indigo-500 to-amber-500 flex items-center justify-center text-xs font-bold text-white shrink-0">
                {profileData.user.full_name.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-white truncate">{profileData.user.full_name}</div>
                <div className="text-[11px] text-amber-400 font-mono flex items-center gap-1 mt-0.5">
                  <Award className="w-3 h-3" /> {analytics?.xp_points ?? profileData.profile.xp_points} XP
                </div>
              </div>
            </div>
          )}
          <button
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-medium text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Right Main Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top SaaS Utility Bar */}
        <header className="h-16 px-8 bg-[#0B1121]/80 backdrop-blur-md border-b border-slate-800/80 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-2 text-sm">
            <span className="text-slate-500">Workspace</span>
            <ChevronRight className="w-4 h-4 text-slate-600" />
            <span className="font-semibold text-white">{navItems.find((n) => n.id === tab)?.label}</span>
          </div>

          <div className="flex items-center gap-4">
            {analytics && (
              <div className="hidden md:flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-slate-900 border border-slate-800 text-xs">
                <Target className="w-3.5 h-3.5 text-amber-400" />
                <span className="text-slate-400">Target:</span>
                <span className="font-semibold text-slate-200">{analytics.target_role?.title}</span>
              </div>
            )}
            <button
              onClick={() => setTab("roadmap")}
              className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white transition cursor-pointer"
            >
              View Roadmap
            </button>
          </div>
        </header>

        {/* Page Container */}
        <main className="p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {/* Top 4 SaaS Metric Cards */}
          {analytics && (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="p-5 rounded-2xl bg-[#0B1121] border border-slate-800/90 hover:border-slate-700 transition">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-400">Job Readiness Score</span>
                  <TrendingUp className="w-4 h-4 text-indigo-400" />
                </div>
                <div className="text-3xl font-extrabold text-white mt-2 tracking-tight">{analytics.jrs}%</div>
                <div className="mt-2 w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                  <div className="bg-indigo-500 h-full rounded-full" style={{ width: `${analytics.jrs}%` }} />
                </div>
              </div>

              <div className="p-5 rounded-2xl bg-[#0B1121] border border-slate-800/90 hover:border-slate-700 transition">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-400">Readiness Tier</span>
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="text-lg font-bold text-white mt-2">{analytics.tier}</div>
                <div className="text-xs text-slate-500 mt-1.5">Weighted competency benchmark</div>
              </div>

              <div className="p-5 rounded-2xl bg-[#0B1121] border border-slate-800/90 hover:border-slate-700 transition">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-400">Priority Deficits</span>
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                </div>
                <div className="text-3xl font-extrabold text-white mt-2 tracking-tight">
                  {analytics.gaps.filter((g: any) => g.priority === "CRITICAL" || g.priority === "MODERATE").length}
                  <span className="text-sm font-normal text-slate-500"> / {analytics.gaps.length}</span>
                </div>
                <div className="text-xs text-slate-500 mt-1.5">Skills needing immediate upskilling</div>
              </div>

              <div className="p-5 rounded-2xl bg-[#0B1121] border border-slate-800/90 hover:border-slate-700 transition">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-400">Remaining Study Load</span>
                  <Clock className="w-4 h-4 text-sky-400" />
                </div>
                <div className="text-3xl font-extrabold text-white mt-2 tracking-tight">
                  {roadmap?.remaining_hours ?? 0} <span className="text-sm font-normal text-slate-500">hrs</span>
                </div>
                <div className="text-xs text-emerald-400 mt-1.5">{roadmap?.completion_percentage ?? 0}% roadmap completed</div>
              </div>
            </div>
          )}

          {/* ================================================================ */}
          {/* TAB 1: EXECUTIVE OVERVIEW                                        */}
          {/* ================================================================ */}
          {tab === "dashboard" && analytics && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Radar Visualization Card */}
              <div className="lg:col-span-5 p-6 rounded-2xl bg-[#0B1121] border border-slate-800/90 flex flex-col">
                <div className="mb-4">
                  <h3 className="text-base font-bold text-white">Competency Radar</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Visualizing target benchmark vs. your current effective skill vector
                  </p>
                </div>
                <div className="flex-1 min-h-[320px] relative">
                  {radarData && <Radar data={radarData} options={radarOptions} />}
                </div>
              </div>

              {/* Structured Data Table: Skill Gap Matrix */}
              <div className="lg:col-span-7 rounded-2xl bg-[#0B1121] border border-slate-800/90 overflow-hidden flex flex-col">
                <div className="p-6 border-b border-slate-800/80 flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold text-white">Weighted Skill Gap Matrix</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Effective score = max(verified_quiz, 0.65 × self_rating)
                    </p>
                  </div>
                  <button
                    onClick={() => setTab("quiz")}
                    className="text-xs font-semibold text-indigo-400 hover:text-indigo-300"
                  >
                    Verify via Quiz →
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800/80 text-[11px] font-semibold uppercase tracking-wider text-slate-400 bg-slate-900/40">
                        <th className="py-3 px-5">Competency</th>
                        <th className="py-3 px-4">Progress</th>
                        <th className="py-3 px-4">Weight</th>
                        <th className="py-3 px-4">Deficit</th>
                        <th className="py-3 px-5 text-right">Priority</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 text-sm">
                      {analytics.gaps.map((g: any) => (
                        <tr key={g.skill_id} className="hover:bg-slate-800/30 transition">
                          <td className="py-3.5 px-5">
                            <div className="font-semibold text-white">{g.skill_name}</div>
                            <div className="text-[11px] text-slate-500">{g.category}</div>
                          </td>
                          <td className="py-3.5 px-4 w-44">
                            <div className="flex justify-between text-xs font-mono mb-1">
                              <span className="text-slate-200">{g.current}</span>
                              <span className="text-slate-500">/ {g.required}</span>
                            </div>
                            <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                              <div
                                className="bg-gradient-to-r from-indigo-500 to-sky-400 h-full rounded-full"
                                style={{ width: `${Math.min(100, (g.current / g.required) * 100)}%` }}
                              />
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-slate-300">{g.weight}x</td>
                          <td className="py-3.5 px-4 font-mono text-xs text-slate-300">
                            {g.deficit > 0 ? `-${g.deficit}` : "0"}
                          </td>
                          <td className="py-3.5 px-5 text-right">
                            <span className={`inline-block px-2.5 py-0.5 text-[11px] font-semibold rounded-full border ${priorityPill(g.priority)}`}>
                              {g.priority}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================ */}
          {/* TAB 2: DIFFICULTY-WEIGHTED SKILL ASSESSMENT                      */}
          {/* ================================================================ */}
          {tab === "quiz" && profileData && (
            <div className="max-w-3xl rounded-2xl bg-[#0B1121] border border-slate-800/90 p-6 lg:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-800">
                <div>
                  <h3 className="text-lg font-bold text-white">Skill Verification Assessment</h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Difficulty weights: Easy (1.0x) · Medium (1.5x) · Hard (2.0x)
                  </p>
                </div>
                <select
                  value={selectedSkillId}
                  onChange={(e) => loadQuiz(Number(e.target.value))}
                  className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white focus:border-indigo-500 focus:outline-none"
                >
                  {profileData.catalog_skills.map((s: any) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-4">
                {questions.map((q, idx) => (
                  <div key={q.id} className="p-5 rounded-xl bg-slate-900/70 border border-slate-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono text-indigo-400">QUESTION 0{idx + 1}</span>
                      <span className="text-[11px] font-mono uppercase px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                        {q.difficulty}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-white">{q.prompt}</p>
                    <div className="grid grid-cols-1 gap-2 pt-1">
                      {q.options.map((opt: string, optIdx: number) => (
                        <label
                          key={optIdx}
                          className={`flex items-center gap-3 p-3 rounded-xl border text-sm cursor-pointer transition ${
                            answers[q.id] === optIdx
                              ? "bg-indigo-600/15 border-indigo-500 text-white"
                              : "bg-[#060913]/80 border-slate-800 text-slate-300 hover:border-slate-700"
                          }`}
                        >
                          <input
                            type="radio"
                            name={`q-${q.id}`}
                            checked={answers[q.id] === optIdx}
                            onChange={() => setAnswers({ ...answers, [q.id]: optIdx })}
                            className="accent-indigo-500"
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <button
                onClick={submitQuiz}
                className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm transition cursor-pointer"
              >
                Submit & Verify Proficiency
              </button>

              {quizResult && (
                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-emerald-300">
                      Verified Score: {quizResult.score}% ({quizResult.correct_count}/{quizResult.total_questions} Correct)
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">Your Job Readiness Score and dashboard radar have been updated.</div>
                  </div>
                  <span className="font-mono text-xs px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300">
                    +{quizResult.xp_earned} XP
                  </span>
                </div>
              )}
            </div>
          )}

          {/* ================================================================ */}
          {/* TAB 3: NLP RESUME ATS ANALYZER                                   */}
          {/* ================================================================ */}
          {tab === "resume" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 rounded-2xl bg-[#0B1121] border border-slate-800/90 p-6 space-y-5">
                <div>
                  <h3 className="text-base font-bold text-white">NLP Resume Parser & 100-Point ATS Audit</h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Extracts technical skills via spaCy PhraseMatcher and audits contact, links, sections, metrics, and role keywords.
                  </p>
                </div>

                <label className="flex flex-col items-center justify-center gap-2 p-6 rounded-xl border-2 border-dashed border-slate-700 hover:border-indigo-500/60 bg-slate-900/40 cursor-pointer transition">
                  <UploadCloud className="w-7 h-7 text-indigo-400" />
                  <span className="text-sm font-medium text-slate-200">Drop or select your resume file</span>
                  <span className="text-xs text-slate-500">Supports .PDF, .TXT, or .MD up to 5 MB</span>
                  <input type="file" accept=".pdf,.txt,.md" onChange={handleResumeFile} className="hidden" />
                </label>

                <textarea
                  rows={7}
                  value={resumeText}
                  onChange={(e) => setResumeText(e.target.value)}
                  placeholder="Or paste raw resume content here (include email, GitHub/LinkedIn URLs, Education, Skills, Projects, and quantified metrics such as 'reduced API response time by 42%')..."
                  className="w-full p-4 rounded-xl bg-slate-900/90 border border-slate-800 focus:border-indigo-500 focus:outline-none text-sm text-slate-200"
                />

                <button
                  onClick={handleResumeText}
                  disabled={uploading}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm transition cursor-pointer"
                >
                  {uploading ? "Analyzing Document..." : "Run ATS Diagnostic"}
                </button>
              </div>

              <div className="lg:col-span-5 rounded-2xl bg-[#0B1121] border border-slate-800/90 p-6">
                <h3 className="text-base font-bold text-white mb-4">ATS Audit Report</h3>
                {atsResult ? (
                  <div className="space-y-5">
                    <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
                      <div>
                        <div className="text-xs text-slate-400">Overall ATS Readiness</div>
                        <div className="text-xs text-slate-500 mt-0.5">{atsResult.filename}</div>
                      </div>
                      <div className="text-3xl font-extrabold text-indigo-400">
                        {atsResult.ats_score}<span className="text-sm text-slate-500">/100</span>
                      </div>
                    </div>

                    <div>
                      <div className="text-xs font-semibold text-slate-400 mb-2">Recognized Technical Skills</div>
                      <div className="flex flex-wrap gap-1.5">
                        {atsResult.extracted_skills.map((sk: string) => (
                          <span key={sk} className="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-medium">
                            {sk}
                          </span>
                        ))}
                      </div>
                    </div>

                    {atsResult.missing_keywords.length > 0 && (
                      <div>
                        <div className="text-xs font-semibold text-slate-400 mb-2">Missing Target-Role Keywords</div>
                        <div className="flex flex-wrap gap-1.5">
                          {atsResult.missing_keywords.map((kw: string) => (
                            <span key={kw} className="px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-medium">
                              {kw}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div>
                      <div className="text-xs font-semibold text-slate-400 mb-2">Optimization Checklist</div>
                      <ul className="space-y-2 text-xs text-slate-300">
                        {atsResult.feedback.map((f: string, idx: number) => (
                          <li key={idx} className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 leading-relaxed">
                            {f}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ) : (
                  <div className="h-64 flex flex-col items-center justify-center text-center text-slate-500 text-sm border border-dashed border-slate-800 rounded-xl p-6">
                    <FileSearch className="w-8 h-8 text-slate-600 mb-2" />
                    <p>Upload a PDF resume or paste text on the left to inspect ATS scoring and missing keywords.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================================================================ */}
          {/* TAB 4: VECTOR CAREER MATCHER                                     */}
          {/* ================================================================ */}
          {tab === "careers" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {careers.map((c) => (
                <div key={c.role_id} className="p-6 rounded-2xl bg-[#0B1121] border border-slate-800/90 hover:border-slate-700 transition flex flex-col justify-between space-y-5">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <Briefcase className="w-4 h-4 text-indigo-400" />
                          <h4 className="text-base font-bold text-white">{c.title}</h4>
                        </div>
                        <div className="text-xs font-mono text-slate-400 mt-1">Compensation: {c.avg_salary_lpa}</div>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 font-mono text-xs font-bold">
                        {c.match_percentage}% Fit
                      </span>
                    </div>

                    <p className="text-sm text-slate-400 leading-relaxed">{c.description}</p>

                    <div className="pt-2 space-y-2 text-xs">
                      <div className="flex flex-wrap gap-1.5 items-center">
                        <span className="text-emerald-400 font-semibold mr-1">Matched:</span>
                        {c.matched_skills.length > 0 ? (
                          c.matched_skills.map((s: string) => (
                            <span key={s} className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300">{s}</span>
                          ))
                        ) : (
                          <span className="text-slate-500">None yet</span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5 items-center">
                        <span className="text-amber-400 font-semibold mr-1">Gaps:</span>
                        {c.missing_skills.length > 0 ? (
                          c.missing_skills.map((s: string) => (
                            <span key={s} className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-300">{s}</span>
                          ))
                        ) : (
                          <span className="text-emerald-400">All benchmarks met</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => switchRole(c.role_id, c.title)}
                    className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-indigo-600 text-slate-200 hover:text-white border border-slate-800 hover:border-indigo-500 font-semibold text-xs transition cursor-pointer"
                  >
                    Set as Active Target Role
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* ================================================================ */}
          {/* TAB 5: THREE-PHASE LEARNING ROADMAP                              */}
          {/* ================================================================ */}
          {tab === "roadmap" && roadmap && (
            <div className="rounded-2xl bg-[#0B1121] border border-slate-800/90 overflow-hidden">
              <div className="p-6 border-b border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-white">Structured Three-Phase Learning Roadmap</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Complete milestones to earn +75 XP and automatically boost verified skill proficiency
                  </p>
                </div>
                <div className="flex items-center gap-3 text-xs font-mono">
                  <span className="px-3 py-1 rounded-lg bg-slate-900 border border-slate-800 text-slate-300">
                    {roadmap.remaining_hours} hrs left
                  </span>
                  <span className="px-3 py-1 rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 font-bold">
                    {roadmap.completion_percentage}% Complete
                  </span>
                </div>
              </div>

              <div className="divide-y divide-slate-800/70">
                {roadmap.items.map((item: any) => (
                  <div key={item.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-800/20 transition">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-mono font-semibold text-indigo-400 uppercase">{item.phase_title}</span>
                        <span className="text-slate-600">•</span>
                        <span className="text-xs text-slate-400">{item.estimated_hours} hrs</span>
                      </div>
                      <div className="text-sm font-bold text-white">
                        {item.skill_name} <span className="text-slate-400 font-normal">— {item.course_title}</span>
                      </div>
                      <div className="text-xs text-slate-500">Provider: {item.course_provider}</div>
                    </div>

                    {item.status === "completed" ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold shrink-0">
                        <CheckCircle2 className="w-4 h-4" /> Completed
                      </span>
                    ) : (
                      <button
                        onClick={() => completeStep(item.id)}
                        className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs shrink-0 transition cursor-pointer"
                      >
                        Mark Complete (+75 XP)
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ================================================================ */}
          {/* TAB 6: SKILLS & PROFILE EDITOR                                   */}
          {/* ================================================================ */}
          {tab === "profile" && profileData && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 rounded-2xl bg-[#0B1121] border border-slate-800/90 p-6 space-y-4">
                <h3 className="text-base font-bold text-white">Academic & Candidate Profile</h3>
                <div className="space-y-3 text-sm">
                  <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800">
                    <div className="text-xs text-slate-500">Full Name</div>
                    <div className="font-semibold text-white mt-0.5">{profileData.user.full_name}</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800">
                    <div className="text-xs text-slate-500">Email</div>
                    <div className="font-mono text-xs text-slate-200 mt-0.5">{profileData.user.email}</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800">
                    <div className="text-xs text-slate-500">Program & Institution</div>
                    <div className="font-medium text-white mt-0.5">
                      {profileData.profile.degree} ({profileData.profile.graduation_year}) — {profileData.profile.college}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800">
                    <div className="text-xs text-slate-500">Summary</div>
                    <div className="text-xs text-slate-300 mt-1 leading-relaxed">{profileData.profile.bio}</div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 rounded-2xl bg-[#0B1121] border border-slate-800/90 p-6 space-y-5">
                <div>
                  <h3 className="text-base font-bold text-white">Manage Skill Inventory</h3>
                  <p className="text-xs text-slate-400 mt-0.5">Add or adjust self-rated proficiencies (0–100 scale)</p>
                </div>

                <form onSubmit={saveSkillRating} className="flex flex-col sm:flex-row gap-3">
                  <select
                    value={newSkillId}
                    onChange={(e) => setNewSkillId(Number(e.target.value))}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white flex-1"
                  >
                    {profileData.catalog_skills.map((s: any) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={newSkillRating}
                    onChange={(e) => setNewSkillRating(Number(e.target.value))}
                    className="w-28 px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white font-mono"
                  />
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs transition cursor-pointer"
                  >
                    Update Skill
                  </button>
                </form>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  {profileData.skills.map((s: any) => (
                    <div key={s.id} className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <Code2 className="w-4 h-4 text-indigo-400" />
                        <div>
                          <div className="font-semibold text-sm text-white">{s.skill_name}</div>
                          <div className="text-[11px] text-slate-500 capitalize">Source: {s.source}</div>
                        </div>
                      </div>
                      <div className="text-right font-mono text-xs">
                        <div className="text-slate-300">Self: {s.self_rating}%</div>
                        <div className="text-emerald-400 font-semibold">Verified: {s.verified_score}%</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}