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
        className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors cursor-pointer
          ${dragging ? "border-blue-400 bg-blue-50" : "border-gray-300 hover:border-gray-400"}
          ${uploading ? "opacity-50 pointer-events-none" : ""}`}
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
        {uploading ? (
          <div className="text-gray-500">
            <div className="animate-spin w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full mx-auto mb-2" />
            解析中...
          </div>
        ) : (
          <>
            <p className="text-4xl mb-3">📎</p>
            <p className="text-gray-600 font-medium">拖拽简历文件到此处，或点击上传</p>
            <p className="text-gray-400 text-sm mt-1">支持 PDF、DOCX 格式，最大 10MB</p>
          </>
        )}
      </div>

      {error && <p className="text-red-500 text-sm mt-2">{error}</p>}

      {preview && (
        <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-lg">
          <p className="text-green-700 font-medium text-sm">
            解析完成 — {preview.filename} ({preview.page_count} 页，{preview.sections.length} 个段落)
          </p>
        </div>
      )}
    </div>
  );
}
