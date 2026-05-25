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

  return (
    <div className="w-full">
      <textarea
        className="w-full h-64 border border-gray-300 rounded-xl p-4 text-sm resize-y focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent"
        placeholder="在此粘贴目标职位描述（JD）...&#10;&#10;例如：&#10;岗位名称：Python 后端开发工程师&#10;岗位职责：&#10;1. 负责后端服务的设计与开发&#10;2. ...&#10;&#10;任职要求：&#10;1. 3年以上 Python 开发经验&#10;2. ..."
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="flex items-center justify-between mt-2">
        <span className="text-gray-400 text-xs">{text.length} 字</span>
        <button
          className="px-5 py-2 bg-blue-500 text-white rounded-lg text-sm font-medium hover:bg-blue-600 disabled:opacity-40 transition-colors"
          disabled={submitting || !text.trim()}
          onClick={handleSubmit}
        >
          {submitting ? "提交中..." : "提交职位描述"}
        </button>
      </div>
      {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
    </div>
  );
}
