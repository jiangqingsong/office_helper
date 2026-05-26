"use client";

import { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api";

interface HistoryItem {
  id: number;
  match_score: number;
  status: string;
  created_at: string;
  jd_title: string;
  resume_filename: string;
}

export default function HistoryList({
  onSelect,
  activeId,
  onNewAnalysis,
}: {
  onSelect: (id: number) => void;
  activeId: number | null;
  onNewAnalysis: () => void;
}) {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchHistory = async () => {
    try {
      const data = await apiFetch<HistoryItem[]>("/analyses");
      setItems(data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  // Re-fetch when returning from a new analysis (activeId changes)
  useEffect(() => {
    if (activeId) {
      fetchHistory();
    }
  }, [activeId]);

  const formatDate = (iso: string) => {
    if (!iso) return "";
    const d = new Date(iso);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };

  const scoreColor = (s: number) => {
    if (s >= 75) return "text-emerald-600 bg-emerald-50";
    if (s >= 50) return "text-amber-600 bg-amber-50";
    return "text-red-500 bg-red-50";
  };

  return (
    <div className="mb-8">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <svg className="w-4 h-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <h3 className="text-sm font-semibold text-slate-700">历史记录</h3>
          {!loading && items.length > 0 && (
            <span className="text-xs text-slate-400">({items.length})</span>
          )}
        </div>
        {activeId !== null && (
          <button
            onClick={onNewAnalysis}
            className="text-xs font-medium text-indigo-600 hover:text-indigo-700 flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 transition-colors"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            新建分析
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-xs text-slate-400 py-4">
          <div className="w-4 h-4 border-2 border-slate-300 border-t-transparent rounded-full animate-spin" />
          加载中...
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-8 rounded-xl border-2 border-dashed border-slate-200 bg-white/50">
          <svg className="w-8 h-8 text-slate-300 mx-auto mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
          </svg>
          <p className="text-sm text-slate-400">暂无历史记录</p>
          <p className="text-xs text-slate-300 mt-1">完成第一次分析后将显示在这里</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {items.map((item) => (
            <button
              key={item.id}
              onClick={() => onSelect(item.id)}
              className={`text-left p-4 rounded-xl border transition-all duration-200
                ${
                  activeId === item.id
                    ? "border-indigo-300 bg-indigo-50/60 shadow-sm"
                    : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm"
                }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-slate-400">{formatDate(item.created_at)}</span>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold ${scoreColor(item.match_score)}`}
                >
                  {item.match_score}%
                </span>
              </div>
              <p className="text-sm font-medium text-slate-800 truncate mb-1">
                {item.jd_title}
              </p>
              <p className="text-xs text-slate-400 truncate">{item.resume_filename}</p>
              {item.status === "processing" && (
                <div className="flex items-center gap-1.5 mt-2 text-xs text-amber-600">
                  <div className="w-3 h-3 border-2 border-amber-300 border-t-amber-500 rounded-full animate-spin" />
                  分析中
                </div>
              )}
              {item.status === "failed" && (
                <p className="text-xs text-red-400 mt-2">分析失败</p>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
