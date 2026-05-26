"use client";

import { useState } from "react";

interface AnalysisData {
  id: number;
  status: string;
  match_score: number;
  match_items: Array<{ 维度: string; JD要求: string; 候选人情况: string }>;
  gap_items: Array<{ 维度: string; JD要求: string; 候选人现状: string; 类型: string; 建议: string }>;
  summary: string;
  optimized_resume: string;
  revisions: Array<{ 原文: string; 修改后: string; 修改理由: string }>;
  suggestions: Array<{ priority: string; dimension: string; issue: string; advice: string }>;
  error: string;
}

const TABS = ["概览", "匹配详情", "优化简历", "修改记录"] as const;

export default function AnalysisResult({ data }: { data: AnalysisData }) {
  const [activeTab, setActiveTab] = useState<string>("概览");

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

        {/* Breakdown */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col justify-center">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">硬伤</span>
              <span className="font-bold text-red-600">{hardGaps}</span>
            </div>
            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-red-400 rounded-full" style={{ width: `${data.gap_items?.length ? (hardGaps / data.gap_items.length) * 100 : 0}%` }} />
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">可补</span>
              <span className="font-bold text-amber-600">{fillableGaps}</span>
            </div>
            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-amber-400 rounded-full" style={{ width: `${data.gap_items?.length ? (fillableGaps / data.gap_items.length) * 100 : 0}%` }} />
            </div>
          </div>
          <p className="text-xs text-slate-400 mt-2">硬伤 vs 可补差距分布</p>
        </div>
      </div>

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
              {data.optimized_resume ? (
                <div className="max-h-[600px] overflow-y-auto">
                  <div className="bg-slate-50 rounded-xl border border-slate-200 p-6 shadow-inner">
                    <pre className="text-sm text-slate-700 whitespace-pre-wrap font-sans leading-relaxed">
                      {data.optimized_resume}
                    </pre>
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

          {/* Tab: 修改记录 */}
          {activeTab === "修改记录" && (
            <div className="animate-fade-in">
              {data.revisions?.length > 0 ? (
                <div className="space-y-4 max-h-[600px] overflow-y-auto pr-1">
                  {data.revisions.map((rev, i) => (
                    <div key={i} className="p-4 bg-white border border-slate-200 rounded-xl">
                      <div className="flex items-center gap-2 mb-3">
                        <span className="w-6 h-6 rounded-full bg-purple-100 flex items-center justify-center text-xs font-medium text-purple-600">
                          {i + 1}
                        </span>
                        <p className="text-xs text-purple-600 font-medium">修改理由：{rev.修改理由}</p>
                      </div>
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                        <div className="bg-red-50 rounded-lg p-3.5 border border-red-100">
                          <p className="text-xs font-semibold text-red-500 mb-1.5 uppercase tracking-wider">修改前</p>
                          <p className="text-xs text-slate-600 leading-relaxed">{rev.原文}</p>
                        </div>
                        <div className="bg-emerald-50 rounded-lg p-3.5 border border-emerald-100">
                          <p className="text-xs font-semibold text-emerald-500 mb-1.5 uppercase tracking-wider">修改后</p>
                          <p className="text-xs text-slate-600 leading-relaxed">{rev.修改后}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12">
                  <svg className="w-12 h-12 text-slate-300 mx-auto mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                  <p className="text-sm text-slate-400">暂无修改记录</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
