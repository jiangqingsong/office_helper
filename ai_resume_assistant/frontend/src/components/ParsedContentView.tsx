"use client";

import { useState } from "react";

interface Section {
  title: string;
  content: string;
}

interface ParsedData {
  filename?: string;
  sections: Section[];
  original_text?: string;
  page_count?: number;
  raw_text?: string;
}

export default function ParsedContentView({ label, data }: { label: string; data: ParsedData }) {
  const [collapsed, setCollapsed] = useState<Record<number, boolean>>({});

  const sections = data.sections || [];
  const toggle = (i: number) => setCollapsed((p) => ({ ...p, [i]: !p[i] }));

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-50 to-white px-5 py-3.5 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-sm text-slate-700">{label}</span>
          {data.filename && (
            <span className="text-xs text-slate-400 font-medium">{data.filename}</span>
          )}
        </div>
        <div className="flex items-center gap-3 mt-1">
          {data.page_count != null && data.page_count > 0 && (
            <span className="text-xs text-slate-400 flex items-center gap-1">
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
              </svg>
              {data.page_count} 页
            </span>
          )}
          <span className="text-xs text-slate-400 flex items-center gap-1">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 10h16M4 14h16M4 18h16" />
            </svg>
            {sections.length} 段
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="max-h-[420px] overflow-y-auto">
        {sections.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <svg className="w-10 h-10 text-slate-300 mx-auto mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <p className="text-sm text-slate-400">暂无解析内容</p>
          </div>
        ) : (
          sections.map((s, i) => (
            <div key={i} className="border-b border-slate-50 last:border-b-0">
              <button
                className="w-full flex items-center justify-between px-5 py-3 hover:bg-slate-50/70 text-left transition-colors group"
                onClick={() => toggle(i)}
              >
                <span className="text-sm font-medium text-slate-700 group-hover:text-indigo-600 transition-colors truncate">
                  {s.title}
                </span>
                <svg
                  className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ml-2
                    ${collapsed[i] ? "" : "rotate-180"}`}
                  fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </button>
              <div
                className={`overflow-hidden transition-all duration-300
                  ${collapsed[i] ? "max-h-0 opacity-0" : "max-h-96 opacity-100"}`}>
                <div className="px-5 pb-4 text-sm text-slate-600 whitespace-pre-wrap leading-relaxed">
                  {s.content}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
