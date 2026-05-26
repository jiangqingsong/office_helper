"use client";

import { useCallback, useRef, useState } from "react";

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

export default function ResumeUpload({
  onUploaded,
}: {
  onUploaded: (data: ResumeData) => void;
}) {
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<ResumeData | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const uploadFile = useCallback(
    async (file: File) => {
      const allowed = [
        "application/pdf",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ];
      if (!allowed.includes(file.type)) {
        setError("仅支持 PDF 或 DOCX 格式的文件");
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        setError("文件大小不能超过 10MB");
        return;
      }

      setError("");
      setUploading(true);

      try {
        const form = new FormData();
        form.append("file", file);
        const res = await fetch("/api/upload/resume", { method: "POST", body: form });
        if (!res.ok) {
          const msg = await res.json();
          throw new Error(msg.detail || "上传失败");
        }
        const data: ResumeData = await res.json();
        setPreview(data);
        onUploaded(data);
      } catch (e: any) {
        setError(e.message || "上传失败，请重试");
      } finally {
        setUploading(false);
      }
    },
    [onUploaded]
  );

  return (
    <div className="w-full">
      <div
        className={`relative rounded-xl border-2 transition-all duration-200 cursor-pointer overflow-hidden
          ${dragging
            ? "border-indigo-400 bg-indigo-50/80 scale-[1.02] shadow-lg shadow-indigo-100"
            : preview
              ? "border-emerald-200 bg-emerald-50/30"
              : "border-slate-200 bg-slate-50/50 hover:border-slate-300 hover:bg-slate-50"}
          ${uploading ? "pointer-events-none" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files[0]; if (f) uploadFile(f); }}
        onClick={() => inputRef.current?.click()}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.docx"
          className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadFile(f); }}
        />

        <div className="px-5 py-7">
          {uploading ? (
            <div className="flex flex-col items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-indigo-100 flex items-center justify-center">
                <svg className="w-6 h-6 text-indigo-500 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
              </div>
              <p className="text-sm font-medium text-slate-600">正在解析文件...</p>
            </div>
          ) : preview ? (
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-emerald-100 flex items-center justify-center shrink-0">
                <svg className="w-6 h-6 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-slate-800 truncate">{preview.filename}</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {preview.page_count} 页 · {preview.sections.length} 个段落 · 解析完成
                </p>
              </div>
              <div className="w-8 h-8 rounded-full bg-emerald-500 flex items-center justify-center shrink-0">
                <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3">
              <div className="w-14 h-14 rounded-2xl bg-white border border-slate-200 flex items-center justify-center shadow-sm">
                <svg className="w-7 h-7 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
              </div>
              <div className="text-center">
                <p className="text-sm font-medium text-slate-600">
                  {dragging ? "松开即可上传" : "拖拽简历文件到此处，或点击上传"}
                </p>
                <p className="text-xs text-slate-400 mt-1">支持 PDF、DOCX 格式，最大 10MB</p>
              </div>
            </div>
          )}
        </div>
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
