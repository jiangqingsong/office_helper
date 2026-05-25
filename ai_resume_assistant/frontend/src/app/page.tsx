"use client";

import { useState } from "react";
import ResumeUpload from "@/components/ResumeUpload";
import JdInput from "@/components/JdInput";
import ParsedContentView from "@/components/ParsedContentView";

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

export default function Home() {
  const [resume, setResume] = useState<ResumeData | null>(null);
  const [jd, setJd] = useState<JdData | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  const handleAnalyze = async () => {
    if (!resume || !jd) return;
    setAnalyzing(true);
    // Placeholder for Week 4: Prompt Chain analysis
    setTimeout(() => setAnalyzing(false), 1000);
  };

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-gray-900">AI 简历助手</h1>
            <p className="text-sm text-gray-500">智能简历优化 — 上传简历和职位描述，获得定制化优化方案</p>
          </div>
          <button
            className="px-4 py-2 bg-blue-500 text-white rounded-lg text-sm font-medium hover:bg-blue-600 disabled:opacity-40 transition-colors"
            disabled={!resume || !jd || analyzing}
            onClick={handleAnalyze}
          >
            {analyzing ? "分析中..." : "开始智能优化"}
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8">
        {/* Upload area */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <div>
            <h2 className="text-sm font-semibold text-gray-700 mb-3">1. 上传简历</h2>
            <ResumeUpload onUploaded={setResume} />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-gray-700 mb-3">2. 粘贴职位描述</h2>
            <JdInput onSubmitted={setJd} />
          </div>
        </div>

        {/* Parsed content */}
        {(resume || jd) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {resume && (
              <div>
                <h2 className="text-sm font-semibold text-gray-700 mb-3">简历解析结果</h2>
                <ParsedContentView label="简历" data={resume} />
              </div>
            )}
            {jd && (
              <div>
                <h2 className="text-sm font-semibold text-gray-700 mb-3">职位描述</h2>
                <ParsedContentView
                  label={`JD${jd.title ? " — " + jd.title : ""}`}
                  data={{ sections: [{ title: "原文", content: jd.raw_text }], raw_text: jd.raw_text }}
                />
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
