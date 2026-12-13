"use client";

import React, { useRef, useState } from "react";
import { IconAlert, IconArrowRight, IconCheck, IconRefresh, IconSearch, IconSparkle, IconUpload } from "@/components/Icons";
import type { translations } from "@/i18n/translations";
import type { UiStrings } from "@/i18n/ui";

export interface AnalysisProgress {
  steps: string[];
  concepts: string[];
  running: boolean;
  error: string | null;
  noMatch: { message: string; suggestions: string[] } | null;
}

interface StartScreenProps {
  t: typeof translations.vi;
  s: UiStrings;
  lang: "vi" | "ja";
  input: string;
  onInput: (value: string) => void;
  onAnalyze: (idea?: string) => void;
  progress: AnalysisProgress;
  onUpload: (file: File) => void;
  uploading: boolean;
}

const EXAMPLES = {
  vi: [
    "Nhận diện sâu bệnh nông nghiệp đa loài bằng thị giác máy tính",
    "Phát hiện đối tượng theo thời gian thực cho camera giao thông",
    "Đếm côn trùng gây hại trên lúa bằng drone",
  ],
  ja: ["コンピュータビジョンによる多種農業害虫の識別", "交通カメラのためのリアルタイム物体検出", "ドローンによる稲の害虫カウント"],
};

/** Màn hình 1: Nhập ý tưởng nghiên cứu hoặc tải bài báo PDF. */
export const StartScreen: React.FC<StartScreenProps> = ({ t, s, lang, input, onInput, onAnalyze, progress, onUpload, uploading }) => {
  const [tab, setTab] = useState<"idea" | "file">("idea");
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-2xl mx-auto px-6 py-12 flex flex-col items-center">
        <div className="text-center mb-6">
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-slate-900 mb-2">{t.s1.title}</h1>
          <p className="text-sm text-slate-500 max-w-md mx-auto">{t.s1.subtitle}</p>
        </div>

        <div className="inline-flex p-1 bg-slate-100 rounded-xl border border-slate-200 mb-7">
          {(["idea", "file"] as const).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg transition ${tab === id ? "bg-white text-slate-900 shadow-sm font-semibold" : "text-slate-600 hover:text-slate-900"}`}
            >
              {id === "idea" ? <IconSearch size={14} /> : <IconUpload size={14} />}
              <span>{id === "idea" ? t.s1.tabIdea : t.s1.tabFile}</span>
            </button>
          ))}
        </div>

        {tab === "idea" ? (
          <div className="w-full space-y-4">
            <div className="w-full bg-white border border-slate-200 rounded-xl p-4 shadow-sm focus-within:border-slate-800 focus-within:ring-1 focus-within:ring-slate-800 transition">
              <textarea
                value={input}
                onChange={(e) => onInput(e.target.value.slice(0, 800))}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) onAnalyze();
                }}
                placeholder={t.s1.inputPlaceholder}
                rows={3}
                className="w-full text-slate-900 placeholder:text-slate-400 text-sm leading-relaxed resize-none focus:outline-none bg-transparent"
              />
              <div className="flex items-center justify-between pt-3 border-t border-slate-100 mt-2">
                <span className="text-[10px] font-mono text-slate-400">{input.length}/800 · Ctrl+Enter</span>
                <button
                  type="button"
                  onClick={() => onAnalyze()}
                  disabled={progress.running}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-medium rounded-lg shadow-sm transition"
                >
                  <span>{progress.running ? s.start.analyzing : t.s1.analyzeBtn}</span>
                  <IconArrowRight size={14} />
                </button>
              </div>
            </div>

            {!progress.running && progress.steps.length === 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400 text-center">{s.start.examplesTitle}</p>
                <div className="flex flex-wrap justify-center gap-2">
                  {EXAMPLES[lang].map((example) => (
                    <button
                      key={example}
                      type="button"
                      onClick={() => {
                        onInput(example);
                        onAnalyze(example);
                      }}
                      className="px-3 py-1.5 text-[12px] rounded-full border border-slate-200 bg-white text-slate-700 hover:border-slate-500 hover:text-slate-900 transition"
                    >
                      {example}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Quá trình AI phân tích (stream từng bước) */}
            {progress.steps.length > 0 && (
              <div className="w-full bg-white border border-slate-200 rounded-xl p-4 space-y-2.5" aria-live="polite">
                <p className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-600">
                  <IconSparkle size={12} className="text-amber-500" />
                  {s.start.analyzing}
                </p>
                <ol className="space-y-1.5">
                  {progress.steps.map((step, index) => {
                    const done = index < progress.steps.length - 1 || !progress.running;
                    return (
                      <li key={step} className="flex items-center gap-2 text-xs text-slate-700 animate-fade-in">
                        {done ? (
                          <span className="w-4 h-4 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
                            <IconCheck size={10} />
                          </span>
                        ) : (
                          <span className="w-4 h-4 rounded-full border-2 border-slate-300 border-t-slate-800 animate-spin" />
                        )}
                        <span className={done ? "" : "font-medium text-slate-900"}>{step}</span>
                      </li>
                    );
                  })}
                </ol>
                {progress.concepts.length > 0 && (
                  <div className="pt-2 border-t border-slate-100">
                    <p className="text-[10px] font-mono uppercase text-slate-400 mb-1.5">{s.start.conceptsFound}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {progress.concepts.map((concept) => (
                        <span key={concept} className="px-2 py-0.5 text-[11px] rounded-md border border-sky-200 bg-sky-50 text-sky-800 animate-fade-in">
                          {concept}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {progress.noMatch && (
              <div className="w-full bg-amber-50 border border-amber-200 rounded-xl p-4" role="status">
                <p className="text-xs font-semibold text-amber-800 mb-1">{s.start.noMatchTitle}</p>
                <p className="text-xs text-slate-700">{progress.noMatch.message}</p>
                <div className="flex flex-wrap gap-2 mt-2.5">
                  <span className="text-[11px] text-slate-500">{s.start.tryThis}</span>
                  {progress.noMatch.suggestions.map((idea) => (
                    <button
                      key={idea}
                      type="button"
                      onClick={() => {
                        onInput(idea);
                        onAnalyze(idea);
                      }}
                      className="text-[11px] underline text-slate-800 hover:text-slate-950"
                    >
                      {idea}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {progress.error && (
              <div className="w-full flex items-center justify-between gap-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 px-4 py-2.5 rounded-lg" role="alert">
                <span className="flex items-center gap-1.5">
                  <IconAlert size={14} />
                  {progress.error}
                </span>
                <button type="button" onClick={() => onAnalyze()} className="inline-flex items-center gap-1 font-medium underline shrink-0">
                  <IconRefresh size={12} />
                  {s.start.retry}
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="w-full">
            <input
              ref={fileRef}
              type="file"
              accept=".pdf"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onUpload(file);
                e.target.value = "";
              }}
            />
            <div
              role="button"
              tabIndex={0}
              onClick={() => !uploading && fileRef.current?.click()}
              onKeyDown={(e) => e.key === "Enter" && fileRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file) onUpload(file);
              }}
              className="w-full py-14 px-6 border-2 border-dashed border-slate-200 hover:border-slate-400 bg-white rounded-2xl cursor-pointer transition flex flex-col items-center justify-center text-center"
            >
              <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-700 mb-3.5">
                {uploading ? <span className="w-5 h-5 rounded-full border-2 border-slate-300 border-t-slate-800 animate-spin" /> : <IconUpload size={22} />}
              </div>
              <div className="text-sm font-semibold text-slate-900 mb-1">{uploading ? (lang === "ja" ? "PDFを解析しています…" : "Đang trích xuất nội dung PDF…") : t.s1.dropzoneTitle}</div>
              <div className="text-xs text-slate-500">{t.s1.dropzoneDesc}</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
