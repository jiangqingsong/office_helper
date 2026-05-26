"use client";

import { useState } from "react";

interface JdData {
  id: number;
  title: string;
  company: string;
  raw_text: string;
  source_url: string;
}

export default function JdInput({
  onSubmitted,
}: {
  onSubmitted: (data: JdData) => void;
}) {
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async () => {
    if (!text.trim()) {
      setError("请输入职位描述内容");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/upload/jd", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ raw_text: text.trim() }),
      });
      if (!res.ok) {
        const msg = await res.json();
        throw new Error(msg.detail || "提交失败");
      }
      const data: JdData = await res.json();
      onSubmitted(data);
    } catch (e: any) {
      setError(e.message || "提交失败，请重试");
    } finally {
      setSubmitting(false);
    }
  };

  const handleClear = () => {
    setText("");
    setError("");
  };

  const charCount = text.length;
  const charLimit = 8000;
  const isOverLimit = charCount > charLimit;

  return (
    <div className="w-full">
      <div className="relative">
        <textarea
          className={`w-full h-52 rounded-xl p-4 text-sm resize-y transition-all duration-200
            bg-white border outline-none
            ${isOverLimit
              ? "border-red-300 ring-2 ring-red-100"
              : "border-slate-200 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-50 hover:border-slate-300"}
            placeholder:text-slate-400`}
          placeholder={`在此粘贴目标职位描述（JD）...

例如：
岗位名称：Python 后端开发工程师
岗位职责：
1. 负责后端服务的设计与开发
2. 参与系统架构设计...
任职要求：
1. 3年以上 Python 开发经验
2. 熟悉 Django / FastAPI 框架...`}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />

        {/* Clear button */}
        {text.length > 0 && (
          <button
            onClick={(e) => { e.stopPropagation(); handleClear(); }}
            className="absolute top-3 right-3 w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200
              flex items-center justify-center transition-colors"
            title="清空内容"
          >
            <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      <div className="flex items-center justify-between mt-3">
        <div className="flex items-center gap-3">
          <span className={`text-xs font-medium ${isOverLimit ? "text-red-500" : "text-slate-400"}`}>
            {charCount} / {charLimit} 字
          </span>
          {isOverLimit && (
            <span className="text-xs text-red-500">超出字数限制，请精简内容</span>
          )}
        </div>
        <button
          className="px-5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200
            bg-indigo-500 text-white shadow-sm shadow-indigo-200
            hover:bg-indigo-600 hover:shadow-md hover:shadow-indigo-200 hover:-translate-y-0.5
            disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:shadow-sm"
          disabled={submitting || !text.trim() || isOverLimit}
          onClick={handleSubmit}
        >
          {submitting ? (
            <span className="flex items-center gap-2">
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              提交中...
            </span>
          ) : (
            "提交职位描述"
          )}
        </button>
      </div>

      {error && (
        <div className="mt-3 px-4 py-2.5 bg-red-50 border border-red-100 rounded-xl flex items-center gap-2 animate-slide-down">
          <svg className="w-4 h-4 text-red-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p className="text-sm text-red-600">{error}</p>
        </div>
      )}
    </div>
  );
}
