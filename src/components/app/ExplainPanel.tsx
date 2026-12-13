"use client";

import React, { useState } from "react";
import { IconAlert, IconArchive, IconCheck, IconHighlight, IconJump, IconRefresh, IconSend, IconSparkle } from "@/components/Icons";
import { CopyButton } from "@/components/app/CopyButton";
import { RichText } from "@/components/app/RichText";
import type { HelpMode, HelpState } from "@/lib/useContextualHelp";
import type { SelectionContext } from "@/services/SelectionContextService";
import type { UiStrings } from "@/i18n/ui";

interface ExplainPanelProps {
  mode: HelpMode;
  state: HelpState;
  context: SelectionContext | null;
  s: UiStrings;
  lang: "vi" | "ja";
  saved: boolean;
  onAsk: (prompt: string) => void;
  onRetry: () => void;
  onSave: () => void;
  onJump: () => void;
}

/** Bỏ nhãn nguồn và định dạng khi sao chép để dán sạch vào ghi chú / luận văn. */
function plainText(text: string): string {
  return text
    .replace(/^\[(Nguồn|出典):.*\]$/gm, "")
    .replace(/\*\*/g, "")
    .replace(/(^|\s)_([^_]+)_/g, "$1$2")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export const ExplainPanel: React.FC<ExplainPanelProps> = ({ mode, state, context, s, lang, saved, onAsk, onRetry, onSave, onJump }) => {
  const [question, setQuestion] = useState("");

  if (!context) {
    return (
      <div className="m-4 h-64 flex flex-col items-center justify-center text-center p-6 border border-dashed border-slate-300 rounded-xl">
        <IconHighlight size={22} className="mb-2 text-slate-400" />
        <p className="text-xs font-semibold text-slate-800 mb-1">{s.explain.emptyTitle}</p>
        <p className="text-[11px] text-slate-500 leading-relaxed max-w-xs">{s.explain.emptyDesc}</p>
      </div>
    );
  }

  const quote = state.meta?.quote || context.selectedText;
  const source = state.meta?.source;
  const busy = state.status === "loading" || state.status === "streaming";
  const sourceLabel =
    lang === "ja"
      ? `第${source?.paragraphIndex || context.paragraphIndex || "?"}段落・${source?.section || context.section || "—"}`
      : `Đoạn ${source?.paragraphIndex || context.paragraphIndex || "?"} · ${source?.section || context.section || "—"}`;
  const quality = state.meta?.quality;
  const qualityLabel = quality === "tm" ? s.explain.qualityTm : quality === "term" ? s.explain.qualityTerm : quality === "draft" ? s.explain.qualityDraft : null;

  const quick: Array<{ label: string; prompt: string }> = [
    { label: s.explain.quickSimple, prompt: lang === "ja" ? "初心者向けに分かりやすく" : "giải thích đơn giản cho người mới" },
    { label: s.explain.quickDeeper, prompt: lang === "ja" ? "原理をより詳しく" : "phân tích chi tiết nguyên lý sâu hơn" },
    { label: s.explain.quickExample, prompt: lang === "ja" ? "具体例を提示" : "cho ví dụ thực tế minh họa" },
    { label: s.explain.quickSummary, prompt: lang === "ja" ? "1文で要約" : "tóm tắt ngắn gọn 1 câu" },
  ];

  return (
    <div className="p-4 space-y-3">
      {/* Khối 1: Nguyên văn bài báo */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <header className="flex items-center justify-between px-3 pt-2.5">
          <span className="text-[10px] font-mono uppercase tracking-wider font-semibold text-slate-500">{s.explain.quoteLabel}</span>
          <CopyButton text={quote} label={s.explain.copyQuote} copiedLabel={s.explain.copied} />
        </header>
        <blockquote className="mx-3 my-2.5 border-l-[3px] border-slate-800 pl-3 text-[13px] italic leading-relaxed text-slate-800 font-serif" lang="en">
          {quote}
        </blockquote>
        <div className="px-3 pb-2.5">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onJump}
            className="inline-flex items-center gap-1.5 text-[11px] font-mono text-slate-600 hover:text-slate-900 underline decoration-dotted underline-offset-2"
            title={s.explain.jumpSource}
          >
            <IconJump size={11} />
            [{lang === "ja" ? "出典" : "Nguồn"}: {sourceLabel}]
          </button>
        </div>
      </section>

      {/* Khối 2: Giải thích / Bản dịch của AI */}
      <section className="rounded-xl border border-sky-200 bg-sky-50/60" aria-live="polite" aria-busy={busy}>
        <header className="flex items-center justify-between gap-2 px-3 pt-2.5">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider font-semibold text-sky-800">
            <IconSparkle size={11} />
            {mode === "explain" ? s.explain.aiLabel : s.explain.translateLabel}
          </span>
          <CopyButton
            text={plainText(state.text)}
            label={mode === "explain" ? s.explain.copyExplain : s.explain.copyTranslate}
            copiedLabel={s.explain.copied}
            disabled={busy || state.status !== "done"}
          />
        </header>
        <div className="px-3 py-3 min-h-[120px]">
          {state.status === "loading" && (
            <div className="space-y-2" aria-label={s.explain.thinking}>
              <p className="text-[11px] text-slate-500 italic">{s.explain.thinking}</p>
              <div className="skeleton h-3 w-full" />
              <div className="skeleton h-3 w-[92%]" />
              <div className="skeleton h-3 w-[80%]" />
              <div className="skeleton h-3 w-[64%]" />
            </div>
          )}
          {(state.status === "streaming" || state.status === "done") && (
            <RichText text={state.text} streaming={state.status === "streaming"} onCitationClick={onJump} citationTitle={s.explain.jumpSource} />
          )}
          {state.status === "error" && (
            <div className="flex flex-col items-start gap-2" role="alert">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700">
                <IconAlert size={14} />
                {s.explain.errorTitle}
              </p>
              <p className="text-[11px] text-slate-600">{state.error}</p>
              {state.retryable && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800"
                >
                  <IconRefresh size={12} />
                  {s.explain.retry}
                </button>
              )}
            </div>
          )}
        </div>
        <footer className="flex items-center justify-between px-3 pb-2 text-[10px] font-mono text-slate-400">
          <span>{s.explain.simulated}</span>
          {qualityLabel && mode === "translate" && <span className="px-1.5 py-0.5 rounded border border-slate-200 bg-white text-slate-600">{qualityLabel}</span>}
        </footer>
      </section>

      {/* Hỏi thêm */}
      {mode === "explain" && (
        <section className="space-y-2">
          <span className="text-[10px] font-mono uppercase tracking-wider font-semibold text-slate-500">{s.explain.quickTitle}</span>
          <div className="flex flex-wrap gap-1.5">
            {quick.map((item) => (
              <button
                key={item.label}
                type="button"
                disabled={busy}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onAsk(item.prompt)}
                className={`px-2.5 py-1 text-[11px] rounded-md border transition disabled:opacity-50 ${
                  state.prompt === item.prompt ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (question.trim()) onAsk(question.trim());
            }}
            className="flex items-center gap-1.5 bg-white border border-slate-300 focus-within:border-slate-800 p-1.5 rounded-lg"
          >
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value.slice(0, 500))}
              placeholder={s.explain.customPlaceholder}
              className="flex-1 bg-transparent text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none px-1.5"
            />
            <button type="submit" disabled={busy || !question.trim()} className="p-1.5 bg-slate-900 text-white rounded-md hover:bg-slate-800 disabled:opacity-40">
              <IconSend size={13} />
            </button>
          </form>
        </section>
      )}

      <div className="pt-1">
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={onSave}
          disabled={state.status !== "done"}
          className={`w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg transition disabled:opacity-40 ${
            saved ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-slate-900 text-white hover:bg-slate-800"
          }`}
        >
          {saved ? <IconCheck size={14} /> : <IconArchive size={14} />}
          <span>{saved ? s.explain.saved : s.explain.save}</span>
        </button>
      </div>
    </div>
  );
};
