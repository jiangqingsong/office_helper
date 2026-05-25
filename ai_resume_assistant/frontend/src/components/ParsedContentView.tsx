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
    <div className="border border-gray-200 rounded-xl overflow-hidden">
      <div className="bg-gray-50 px-4 py-3 border-b border-gray-200">
        <span className="font-medium text-sm text-gray-700">{label}</span>
        {data.filename && <span className="text-gray-400 text-xs ml-2">{data.filename}</span>}
        {data.page_count != null && data.page_count > 0 && (
          <span className="text-gray-400 text-xs ml-2">{data.page_count} 页</span>
        )}
        <span className="text-gray-400 text-xs ml-2">{sections.length} 段</span>
      </div>
      <div className="max-h-96 overflow-y-auto">
        {sections.length === 0 ? (
          <p className="p-4 text-gray-400 text-sm">暂无解析内容</p>
        ) : (
          sections.map((s, i) => (
            <div key={i} className="border-b border-gray-100 last:border-b-0">
              <button
                className="w-full flex items-center justify-between px-4 py-2 hover:bg-gray-50 text-left"
                onClick={() => toggle(i)}
              >
                <span className="text-sm font-medium text-gray-700 truncate">{s.title}</span>
                <span className="text-gray-400 text-xs ml-2 shrink-0">
                  {collapsed[i] ? "展开" : "收起"}
                </span>
              </button>
              {!collapsed[i] && (
                <div className="px-4 pb-3 text-sm text-gray-600 whitespace-pre-wrap leading-relaxed">
                  {s.content}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
