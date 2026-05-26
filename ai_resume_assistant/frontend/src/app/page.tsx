"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import ResumeUpload from "@/components/ResumeUpload";
import JdInput from "@/components/JdInput";
import ParsedContentView from "@/components/ParsedContentView";
import AnalysisResult from "@/components/AnalysisResult";
import HistoryList from "@/components/HistoryList";

interface Section {
  title: string;
  content: string;
}

interface ResumeData {
  id: number;
  filename: string;
  file_type: string;
  original_text: string;
  sections: Section[];
  page_count: number;
}

interface JdData {
  id: number;
  title: string;
  company: string;
  raw_text: string;
  source_url: string;
}

interface AnalysisData {
  id: number;
  status: string;
  progress: number;
  step_description: string;
  match_score: number;
  match_items: Array<{ 维度: string; JD要求: string; 候选人情况: string }>;
  gap_items: Array<{ 维度: string; JD要求: string; 候选人现状: string; 类型: string; 建议: string }>;
  summary: string;
  original_resume: string;
  optimized_resume: string;
  revisions: Array<{ 原文: string; 修改后: string; 修改理由: string }>;
  suggestions: Array<{ priority: string; dimension: string; issue: string; advice: string }>;
  error: string;
}

const STEP_LABELS = [
  "准备开始分析...",
  "解析职位描述 & 分析简历内容",
  "对比匹配度，评估候选人与 JD 差距",
  "重写优化简历，突出核心竞争力",
];

const PHASE_DESCRIPTIONS: Record<number, string> = {
  1: "AI 正在同时解析 JD 关键要求和简历核心信息，两项任务并行处理",
  2: "基于解析结果，对比候选人与岗位的匹配程度，识别优势与差距",
  3: "针对差距进行简历优化重写，突出匹配项，弥补可改进的表述",
};

export default function Home() {
  const router = useRouter();
  const { user, loading: authLoading, logout } = useAuth();

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/auth");
    }
  }, [user, authLoading, router]);

  const [resume, setResume] = useState<ResumeData | null>(null);
  const [jd, setJd] = useState<JdData | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<AnalysisData | null>(null);
  const [pollProgress, setPollProgress] = useState(0);
  const [pollStep, setPollStep] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [activeAnalysisId, setActiveAnalysisId] = useState<number | null>(null);

  const loadHistoryAnalysis = async (id: number) => {
    setResume(null);
    setJd(null);
    setAnalyzing(false);
    setActiveAnalysisId(id);
    try {
      const data = await apiFetch<AnalysisData>(`/analysis/${id}`);
      setAnalysis(data);
    } catch {
      // Ignore load errors
    }
  };

  const handleNewAnalysis = () => {
    setAnalysis(null);
    setActiveAnalysisId(null);
    setResume(null);
    setJd(null);
  };

  const startTimer = () => {
    setElapsed(0);
    timerRef.current = setInterval(() => setElapsed((n) => n + 1), 1000);
  };
  const stopTimer = () => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
  };

  const handleAnalyze = async () => {
    if (!resume || !jd) return;
    setAnalyzing(true);
    setAnalysis(null);
    setPollProgress(0);
    setPollStep("准备开始分析...");
    startTimer();

    try {
      const { id } = await apiFetch<{ id: number }>("/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resume_id: resume.id, jd_id: jd.id }),
      });

      let result: AnalysisData | null = null;
      for (let i = 0; i < 300; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        try {
          const data = await apiFetch<AnalysisData>(`/analysis/${id}`);
          setPollProgress(data.progress || 0);
          setPollStep(data.step_description || "");
          if (data.status === "done" || data.status === "failed") {
            result = data;
            if (data.status === "done") setActiveAnalysisId(data.id);
            break;
          }
        } catch {
          // Ignore poll errors
        }
      }

      setAnalysis(result || {
        id: 0, status: "failed", progress: 0, step_description: "",
        match_score: 0, match_items: [], gap_items: [],
        summary: "", original_resume: "", optimized_resume: "", revisions: [], suggestions: [],
        error: "分析超时，请重试",
      });
    } catch (e: any) {
      setAnalysis({
        id: 0, status: "failed", progress: 0, step_description: "",
        match_score: 0, match_items: [], gap_items: [],
        summary: "", original_resume: "", optimized_resume: "", revisions: [], suggestions: [],
        error: "网络请求失败，请检查服务是否正常",
      });
    } finally {
      setAnalyzing(false);
      stopTimer();
    }
  };

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    return m > 0 ? `${m}分${s % 60}秒` : `${s}秒`;
  };

  const inputReady = resume && jd;

  // Show loading while auth state is being determined
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-slate-50 to-white">
        <div className="w-8 h-8 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) return null; // Will redirect via useEffect

  const freeRemaining = user.free_remaining;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-50">
      {/* Header */}
      <header className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_50%,rgba(255,255,255,0.1),transparent_50%)]" />
        <div className="relative max-w-6xl mx-auto px-6 py-6">
          {/* Top bar: user info + logout */}
          <div className="flex items-center justify-end gap-3 mb-4">
            <div className="flex items-center gap-3 text-sm text-white/80">
              <span className="text-white font-medium">{user.name || user.email}</span>
              {freeRemaining > 0 ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-400/20 text-emerald-100 text-xs font-medium">
                  剩余 {freeRemaining} 次免费
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-400/20 text-amber-100 text-xs font-medium">
                  次数已用完
                </span>
              )}
            </div>
            <button
              onClick={logout}
              className="text-xs text-white/60 hover:text-white/90 transition-colors px-2.5 py-1 rounded-lg hover:bg-white/10"
            >
              退出
            </button>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center text-xl">
                  📄
                </div>
                <h1 className="text-2xl font-bold text-white tracking-tight">超级智慧牛马助手</h1>
              </div>
              <p className="text-indigo-100 text-sm max-w-md">
                上传简历，粘贴职位描述，AI 智能分析匹配度并生成优化方案
              </p>
            </div>
            <button
              className="relative px-6 py-3 rounded-xl font-semibold text-sm transition-all duration-300
                bg-white text-indigo-600 shadow-lg shadow-black/10
                hover:shadow-xl hover:shadow-black/20 hover:-translate-y-0.5
                disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0"
              disabled={!inputReady || analyzing}
              onClick={handleAnalyze}
            >
              {analyzing ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
                  分析中...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  开始智能优化
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-10">
        {/* History list */}
        <HistoryList
          onSelect={loadHistoryAnalysis}
          activeId={activeAnalysisId}
          onNewAnalysis={handleNewAnalysis}
        />

        {/* Step cards: upload + JD — hidden when viewing result */}
        {!analysis && !analyzing && (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-10">
              {/* Step 1 */}
              <div className={`relative rounded-2xl border-2 transition-all duration-300 animate-slide-up
                ${resume ? "border-emerald-200 bg-white shadow-sm" : "border-dashed border-slate-300 bg-white/80 hover:border-indigo-300 hover:shadow-md"}`}>
                <div className="absolute -top-3 left-6">
                  <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold
                    ${resume ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                    {resume ? "✓" : "1"} · 上传简历
                  </span>
                </div>
                <div className="pt-6 px-5 pb-5">
                  <ResumeUpload onUploaded={(data) => { setResume(data); setAnalysis(null); }} />
                </div>
              </div>

              {/* Step 2 */}
              <div className={`relative rounded-2xl border-2 transition-all duration-300 animate-slide-up
                ${jd ? "border-emerald-200 bg-white shadow-sm" : "border-dashed border-slate-300 bg-white/80 hover:border-indigo-300 hover:shadow-md"}`}
                style={{ animationDelay: "0.1s" }}>
                <div className="absolute -top-3 left-6">
                  <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold
                    ${jd ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                    {jd ? "✓" : "2"} · 粘贴职位描述
                  </span>
                </div>
                <div className="pt-6 px-5 pb-5">
                  <JdInput onSubmitted={(data) => { setJd(data); setAnalysis(null); }} />
                </div>
              </div>
            </div>

            {/* Parsed content preview */}
            {inputReady && (
          <div className="mb-10 animate-slide-up">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-8 h-8 rounded-lg bg-indigo-100 flex items-center justify-center">
                <svg className="w-4 h-4 text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-700">内容预览</h3>
                <p className="text-xs text-slate-400">确认简历和 JD 内容无误后，点击上方按钮开始分析</p>
              </div>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {resume && <ParsedContentView label="简历" data={resume} />}
              {jd && (
                <ParsedContentView
                  label={`职位描述${jd.title ? " — " + jd.title : ""}`}
                  data={{ sections: [{ title: "原文", content: jd.raw_text }], raw_text: jd.raw_text }}
                />
              )}
            </div>
          </div>
            )}
          </>
        )}

        {/* Progress during analysis */}
        {analyzing && (
          <div className="max-w-2xl mx-auto py-12 animate-scale-in">
            {/* Central progress indicator */}
            <div className="text-center mb-10">
              <div className="relative inline-flex items-center justify-center w-32 h-32 mb-6">
                {/* Outer glow */}
                <div className="absolute inset-0 rounded-full animate-pulse"
                  style={{
                    background: "radial-gradient(circle, rgba(99,102,241,0.1) 0%, transparent 70%)",
                    animation: "pulseGlow 2s infinite",
                  }} />
                {/* Animated ring */}
                <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 128 128">
                  <circle cx="64" cy="64" r="56" fill="none" stroke="#e2e8f0" strokeWidth="6" />
                  <circle
                    cx="64" cy="64" r="56" fill="none" stroke="url(#progressGradient)" strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={`${(pollProgress / 3) * 352} 352`}
                    className="transition-all duration-700"
                  />
                  <defs>
                    <linearGradient id="progressGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#6366f1" />
                      <stop offset="100%" stopColor="#8b5cf6" />
                    </linearGradient>
                  </defs>
                </svg>
                {/* Center content */}
                <div className="relative z-10 text-center">
                  {pollProgress >= 3 ? (
                    <svg className="w-10 h-10 text-emerald-500 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    <>
                      <div className="text-xl font-bold text-indigo-600">阶段</div>
                      <div className="text-3xl font-bold text-indigo-600 -mt-1">{pollProgress || 0}</div>
                    </>
                  )}
                </div>
              </div>

              <p className="text-base font-semibold text-slate-800 mb-1.5">
                {pollStep || "准备开始分析..."}
              </p>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                {PHASE_DESCRIPTIONS[pollProgress] || "请耐心等待，AI 正在全力分析中"}
              </p>
              <p className="text-xs text-slate-400 mt-3">
                已等待 {formatTime(elapsed)}
              </p>
            </div>

            {/* Phase timeline — 3 phases */}
            <div className="relative">
              {/* Progress bar */}
              <div className="w-full bg-slate-100 rounded-full h-1.5 mb-8">
                <div
                  className="bg-gradient-to-r from-indigo-500 to-violet-500 h-1.5 rounded-full transition-all duration-700"
                  style={{ width: `${((pollProgress || 0) / 3) * 100}%` }}
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                {[1, 2, 3].map((phase) => {
                  const done = pollProgress > phase;
                  const active = pollProgress === phase;

                  return (
                    <div key={phase} className="text-center">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center mx-auto mb-3
                        transition-all duration-300
                        ${done ? "bg-emerald-500 shadow-lg shadow-emerald-200" : ""}
                        ${active ? "bg-indigo-500 shadow-lg shadow-indigo-200 animate-pulse" : ""}
                        ${!done && !active ? "bg-white border-2 border-slate-200" : ""}`}>
                        {done ? (
                          <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                          </svg>
                        ) : active ? (
                          <div className="w-2.5 h-2.5 rounded-full bg-white" />
                        ) : (
                          <span className="text-sm font-semibold text-slate-300">{phase}</span>
                        )}
                      </div>
                      <p className={`text-xs font-medium leading-snug
                        ${active ? "text-indigo-600" : done ? "text-slate-400" : "text-slate-300"}`}>
                        {STEP_LABELS[phase]}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Analysis result */}
        {analysis && (
          <div className="animate-slide-up">
            <AnalysisResult
              data={analysis}
              onUpdate={(text) => setAnalysis({ ...analysis, optimized_resume: text })}
            />
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white/50 mt-20">
        <div className="max-w-6xl mx-auto px-6 py-6 text-center text-xs text-slate-400">
          超级智慧牛马助手 · 智能简历优化工具 · 数据仅在本地处理
        </div>
      </footer>
    </div>
  );
}
