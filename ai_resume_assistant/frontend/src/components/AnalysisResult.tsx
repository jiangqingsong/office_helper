"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/api";

interface AnalysisData {
  id: number;
  status: string;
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

const TABS = ["概览", "匹配详情", "优化简历", "对比视图"] as const;

function computeDiff(original: string, optimized: string) {
  const origLines = original.split("\n").filter((l) => l.trim());
  const optLines = optimized.split("\n").filter((l) => l.trim());

  // Simple LCS-based paragraph alignment
  const pairs: Array<{ orig?: string; opt?: string; type: "same" | "changed" | "added" | "removed" }> = [];
  const maxLen = Math.max(origLines.length, optLines.length);

  for (let i = 0; i < maxLen; i++) {
    const o = origLines[i];
    const n = optLines[i];
    if (o && n) {
      if (o.trim() === n.trim()) {
        pairs.push({ orig: o, opt: n, type: "same" });
      } else {
        pairs.push({ orig: o, opt: n, type: "changed" });
      }
    } else if (o && !n) {
      pairs.push({ orig: o, type: "removed" });
    } else if (!o && n) {
      pairs.push({ opt: n, type: "added" });
    }
  }

  return pairs;
}

export default function AnalysisResult({
  data,
  onUpdate,
}: {
  data: AnalysisData;
  onUpdate?: (optimizedResume: string) => void;
}) {
  const [activeTab, setActiveTab] = useState<string>("概览");
  const [downloading, setDownloading] = useState<string>("");

  // Editing state for optimized resume
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedText, setSavedText] = useState<string | null>(null);

  const effectiveResume = savedText ?? data.optimized_resume;

  const startEdit = () => {
    setEditText(effectiveResume);
    setEditing(true);
  };

  const cancelEdit = () => {
    setEditText("");
    setEditing(false);
  };

  const saveEdit = async () => {
    setSaving(true);
    try {
      await apiFetch(`/analysis/${data.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ optimized_resume: editText }),
      });
      setSavedText(editText);
      setEditing(false);
      onUpdate?.(editText);
    } catch (e: any) {
      alert(e.message || "保存失败");
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async (format: "pdf" | "docx") => {
    setDownloading(format);
    try {
      const res = await apiFetch<Response>(`/export/${format}/${data.id}`);
      const blob = await (res as unknown as Response).blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `optimized_resume.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      alert(e.message || "导出失败，请重试");
    } finally {
      setDownloading("");
    }
  };

  if (data.status === "failed") {
    return (
      <div className="p-8 bg-red-50 border border-red-200 rounded-2xl text-center">
        <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <p className="font-semibold text-red-800 text-lg mb-1">分析失败</p>
        <p className="text-sm text-red-600">{data.error || "未知错误，请重试"}</p>
      </div>
    );
  }

  const score = data.match_score || 0;
  const hardGaps = data.gap_items?.filter((g) => g.类型 === "硬伤").length || 0;
  const fillableGaps = data.gap_items?.filter((g) => g.类型 === "可补").length || 0;
  const diffPairs = data.original_resume && effectiveResume
    ? computeDiff(data.original_resume, effectiveResume)
    : [];

  return (
    <div className="space-y-6">
      {/* Hero score section */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Score ring */}
        <div className="lg:col-span-1 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col items-center justify-center">
          <div className="relative w-28 h-28 mb-3">
            <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 112 112">
              <circle cx="56" cy="56" r="50" fill="none" stroke="#f1f5f9" strokeWidth="8" />
              <circle
                cx="56" cy="56" r="50" fill="none"
                stroke={score >= 80 ? "#10b981" : score >= 60 ? "#f59e0b" : "#ef4444"}
                strokeWidth="8" strokeLinecap="round"
                strokeDasharray={`${score * 3.14} 314`}
                className="transition-all duration-1000"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className={`text-3xl font-bold
                ${score >= 80 ? "text-emerald-600" : score >= 60 ? "text-amber-600" : "text-red-500"}`}>
                {score}
              </span>
              <span className="text-xs font-medium text-slate-400">分</span>
            </div>
          </div>
          <p className="text-xs font-medium text-slate-500">匹配度评分</p>
          <p className="text-xs text-slate-400 mt-1">
            {score >= 80 ? "强烈推荐投递" : score >= 60 ? "优化后可投" : "需重点提升"}
          </p>
        </div>

        {/* Match summary */}
        <div className="bg-emerald-50 rounded-2xl border border-emerald-100 p-5 flex flex-col justify-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center">
              <svg className="w-5 h-5 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <div>
              <p className="text-2xl font-bold text-emerald-700">{data.match_items?.length || 0}</p>
              <p className="text-xs font-medium text-emerald-600">匹配项</p>
            </div>
          </div>
        </div>

        {/* Gap summary */}
        <div className="bg-orange-50 rounded-2xl border border-orange-100 p-5 flex flex-col justify-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-orange-100 flex items-center justify-center">
              <svg className="w-5 h-5 text-orange-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <p className="text-2xl font-bold text-orange-700">{data.gap_items?.length || 0}</p>
              <p className="text-xs font-medium text-orange-600">差距项</p>
            </div>
          </div>
        </div>

        {/* Export buttons */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col justify-center gap-3">
          <button
            onClick={() => handleExport("pdf")}
            disabled={!!downloading}
            className="w-full py-2.5 px-4 rounded-xl text-sm font-semibold transition-all duration-200
              bg-gradient-to-r from-indigo-500 to-violet-500 text-white shadow-sm shadow-indigo-200
              hover:shadow-md hover:shadow-indigo-200 hover:-translate-y-0.5
              disabled:opacity-50 disabled:hover:translate-y-0 flex items-center justify-center gap-2"
          >
            {downloading === "pdf" ? (
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
              </svg>
            )}
            {downloading === "pdf" ? "导出中..." : "下载 PDF"}
          </button>
          <button
            onClick={() => handleExport("docx")}
            disabled={!!downloading}
            className="w-full py-2.5 px-4 rounded-xl text-sm font-semibold transition-all duration-200
              bg-white border-2 border-slate-200 text-slate-700
              hover:border-indigo-300 hover:text-indigo-600 hover:-translate-y-0.5
              disabled:opacity-50 disabled:hover:translate-y-0 flex items-center justify-center gap-2"
          >
            {downloading === "docx" ? (
              <span className="w-4 h-4 border-2 border-slate-300 border-t-slate-600 rounded-full animate-spin" />
            ) : (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            )}
            {downloading === "docx" ? "导出中..." : "下载 DOCX"}
          </button>
        </div>
      </div>

      {/* Gap breakdown bar */}
      {(hardGaps > 0 || fillableGaps > 0) && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex items-center gap-4">
          <span className="text-xs font-medium text-slate-500 shrink-0">差距分布</span>
          <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden flex">
            <div className="h-full bg-red-400 transition-all" style={{ width: `${data.gap_items?.length ? (hardGaps / data.gap_items.length) * 100 : 0}%` }} />
            <div className="h-full bg-amber-400 transition-all" style={{ width: `${data.gap_items?.length ? (fillableGaps / data.gap_items.length) * 100 : 0}%` }} />
          </div>
          <div className="flex items-center gap-3 text-xs shrink-0">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-400" /> 硬伤 {hardGaps}</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400" /> 可补 {fillableGaps}</span>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="flex border-b border-slate-100 overflow-x-auto">
          {TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-5 py-3.5 text-sm font-medium transition-colors whitespace-nowrap
                ${activeTab === tab
                  ? "text-indigo-600 border-b-2 border-indigo-500 bg-indigo-50/30"
                  : "text-slate-500 hover:text-slate-700"}`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="p-6">
          {/* Tab: 概览 */}
          {activeTab === "概览" && (
            <div className="space-y-6 animate-fade-in">
              {data.summary && (
                <div className="p-5 bg-gradient-to-r from-indigo-50 to-violet-50 rounded-xl border border-indigo-100">
                  <p className="text-xs font-semibold text-indigo-500 uppercase tracking-wider mb-2">分析总结</p>
                  <p className="text-sm text-indigo-900 leading-relaxed">{data.summary}</p>
                </div>
              )}

              {/* Suggestions */}
              {data.suggestions?.length > 0 && (
                <div>
                  <p className="text-sm font-semibold text-slate-700 mb-3">优化建议</p>
                  <div className="space-y-2">
                    {data.suggestions.map((s, i) => (
                      <div
                        key={i}
                        className={`flex items-start gap-3 p-3.5 rounded-xl border
                          ${s.priority === "high"
                            ? "bg-amber-50 border-amber-100"
                            : "bg-blue-50 border-blue-100"}`}>
                        <span className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-xs
                          ${s.priority === "high" ? "bg-amber-200 text-amber-700" : "bg-blue-200 text-blue-700"}`}>
                          {s.priority === "high" ? "!" : "i"}
                        </span>
                        <div>
                          <p className="text-xs font-medium text-slate-700">
                            [{s.dimension}] {s.issue}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">{s.advice}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Quick actions */}
              <div className="flex items-center gap-3 pt-2">
                <button
                  onClick={() => handleExport("pdf")}
                  disabled={!!downloading}
                  className="px-4 py-2 rounded-xl text-sm font-medium bg-indigo-500 text-white hover:bg-indigo-600 transition-colors disabled:opacity-50 flex items-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                  导出 PDF
                </button>
                <button
                  onClick={() => handleExport("docx")}
                  disabled={!!downloading}
                  className="px-4 py-2 rounded-xl text-sm font-medium border-2 border-slate-200 text-slate-600 hover:border-indigo-300 hover:text-indigo-600 transition-colors disabled:opacity-50 flex items-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                  导出 DOCX
                </button>
              </div>
            </div>
          )}

          {/* Tab: 匹配详情 */}
          {activeTab === "匹配详情" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-fade-in">
              {/* Match items */}
              <div>
                <p className="text-sm font-semibold text-emerald-700 mb-3 flex items-center gap-2">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                  匹配项 ({data.match_items?.length || 0})
                </p>
                <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
                  {data.match_items?.length === 0 ? (
                    <p className="text-sm text-slate-400 py-4 text-center">暂无匹配项</p>
                  ) : (
                    data.match_items?.map((item, i) => (
                      <div key={i} className="p-3.5 bg-emerald-50/50 border border-emerald-100 rounded-xl">
                        <p className="text-sm font-semibold text-slate-700 mb-1.5">{item.维度}</p>
                        <div className="space-y-1">
                          <p className="text-xs text-slate-500">
                            <span className="font-medium text-emerald-600">JD：</span>{item.JD要求}
                          </p>
                          <p className="text-xs text-slate-500">
                            <span className="font-medium text-emerald-600">候选人：</span>{item.候选人情况}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Gap items */}
              <div>
                <p className="text-sm font-semibold text-orange-700 mb-3 flex items-center gap-2">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  差距分析 ({data.gap_items?.length || 0})
                </p>
                <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
                  {data.gap_items?.length === 0 ? (
                    <p className="text-sm text-slate-400 py-4 text-center">没有差距，完美匹配</p>
                  ) : (
                    data.gap_items?.map((item, i) => (
                      <div key={i} className="p-3.5 bg-white border border-slate-200 rounded-xl hover:border-slate-300 transition-colors">
                        <div className="flex items-center gap-2 mb-2">
                          <p className="text-sm font-semibold text-slate-700">{item.维度}</p>
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium
                            ${item.类型 === "硬伤" ? "bg-red-100 text-red-600" : "bg-amber-100 text-amber-600"}`}>
                            {item.类型}
                          </span>
                        </div>
                        <div className="space-y-1">
                          <p className="text-xs text-slate-500">
                            <span className="font-medium text-slate-600">JD要求：</span>{item.JD要求}
                          </p>
                          <p className="text-xs text-slate-500">
                            <span className="font-medium text-slate-600">候选人：</span>{item.候选人现状}
                          </p>
                        </div>
                        <div className="mt-2 pt-2 border-t border-slate-100">
                          <p className="text-xs text-indigo-600">
                            <span className="font-medium">建议：</span>{item.建议}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Tab: 优化简历 */}
          {activeTab === "优化简历" && (
            <div className="animate-fade-in">
              {effectiveResume ? (
                <div>
                  {/* Toolbar */}
                  <div className="flex items-center justify-between mb-3">
                    {savedText && (
                      <span className="text-xs text-emerald-600 font-medium flex items-center gap-1">
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                        已保存
                      </span>
                    )}
                    <div className="flex items-center gap-2 ml-auto">
                      {editing ? (
                        <>
                          <button
                            onClick={cancelEdit}
                            className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors"
                          >
                            取消
                          </button>
                          <button
                            onClick={saveEdit}
                            disabled={saving}
                            className="px-3 py-1.5 rounded-lg text-xs font-medium text-white bg-indigo-500 hover:bg-indigo-600 transition-colors disabled:opacity-50 flex items-center gap-1.5"
                          >
                            {saving && <span className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
                            {saving ? "保存中..." : "保存修改"}
                          </button>
                        </>
                      ) : (
                        <button
                          onClick={startEdit}
                          className="px-3 py-1.5 rounded-lg text-xs font-medium text-indigo-600 bg-indigo-50 hover:bg-indigo-100 transition-colors flex items-center gap-1.5"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                          编辑
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Content: editable or read-only */}
                  <div className="max-h-[600px] overflow-y-auto">
                    {editing ? (
                      <textarea
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        className="w-full min-h-[400px] p-5 text-sm text-slate-700 font-sans leading-relaxed
                          bg-white rounded-xl border-2 border-indigo-200 focus:border-indigo-400
                          focus:ring-4 focus:ring-indigo-50 focus:outline-none resize-y"
                      />
                    ) : (
                      <div className="bg-slate-50 rounded-xl border border-slate-200 p-6 shadow-inner">
                        <pre className="text-sm text-slate-700 whitespace-pre-wrap font-sans leading-relaxed">
                          {effectiveResume}
                        </pre>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="text-center py-12">
                  <svg className="w-12 h-12 text-slate-300 mx-auto mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  <p className="text-sm text-slate-400">暂无优化简历内容</p>
                </div>
              )}
            </div>
          )}

          {/* Tab: 对比视图 */}
          {activeTab === "对比视图" && (
            <div className="animate-fade-in">
              {diffPairs.length > 0 ? (
                <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
                  {/* Legend */}
                  <div className="flex items-center gap-4 text-xs text-slate-500 pb-2 border-b border-slate-100">
                    <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-red-100 border border-red-200" /> 修改/删除</span>
                    <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-emerald-100 border border-emerald-200" /> 新增/优化</span>
                    <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-slate-50 border border-slate-200" /> 未变</span>
                  </div>
                  {diffPairs.map((pair, i) => (
                    <div key={i} className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                      {/* Left: original */}
                      <div className={`p-3 rounded-lg text-xs leading-relaxed border
                        ${pair.type === "same"
                          ? "bg-slate-50 border-slate-100 text-slate-500"
                          : pair.type === "removed" || pair.type === "changed"
                            ? "bg-red-50 border-red-100 text-slate-600"
                            : "bg-slate-50/50 border-dashed border-slate-200 text-slate-300 italic"}`}>
                        {pair.type === "added" ? (
                          <span className="text-slate-400 italic">（新增内容）</span>
                        ) : (
                          <span>{pair.orig}</span>
                        )}
                      </div>
                      {/* Right: optimized */}
                      <div className={`p-3 rounded-lg text-xs leading-relaxed border
                        ${pair.type === "same"
                          ? "bg-slate-50 border-slate-100 text-slate-500"
                          : pair.type === "added" || pair.type === "changed"
                            ? "bg-emerald-50 border-emerald-100 text-slate-700"
                            : "bg-slate-50/50 border-dashed border-slate-200 text-slate-300 italic"}`}>
                        {pair.type === "removed" ? (
                          <span className="text-slate-400 italic">（已删除）</span>
                        ) : (
                          <span>{pair.opt}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12">
                  <svg className="w-12 h-12 text-slate-300 mx-auto mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                  <p className="text-sm text-slate-400">暂无对比数据</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
