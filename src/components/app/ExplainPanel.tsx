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

function plainText(text: string): string {
  return text
    .replace(/^\[(Nguồn|出典):.*\]$/gm, "")
    .replace(/\*\*/g, "")
    .replace(/(^|\s)_([^_]+)_/g, "$1$2")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function buildSourceLabel(section: string, pageOrIdx: number, lang: "vi" | "ja"): string {
  const cleanSection = section && !/^không rõ mục$/i.test(section) && section !== "—" ? section.trim() : "";
  const validPage = Number.isFinite(pageOrIdx) && pageOrIdx > 0 ? pageOrIdx : 0;
  if (cleanSection.startsWith("Page ")) {
    const p = cleanSection.slice(5).trim();
    return lang === "ja" ? `p.${p}` : `Trang ${p}`;
  }
  if (cleanSection && validPage) {
    return lang === "ja" ? `p.${validPage}・${cleanSection}` : `Trang ${validPage} · ${cleanSection}`;
  }
  if (cleanSection) return cleanSection;
  if (validPage) return lang === "ja" ? `p.${validPage}` : `Trang ${validPage}`;
  return "";
}

export const ExplainPanel: React.FC<ExplainPanelProps> = ({
  mode,
  state,
  context,
  s,
  lang,
  saved,
  onAsk,
  onRetry,
  onSave,
  onJump,
}) => {
  const [question, setQuestion] = useState("");

  if (!context) {
    return (
      <div className="m-5 py-12 px-6 flex flex-col items-center justify-center text-center border border-dashed border-slate-300 rounded-2xl bg-white/60">
        <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 mb-3">
          <IconHighlight size={18} />
        </div>
        <p className="text-sm font-semibold text-slate-800 mb-2">{s.explain.emptyTitle}</p>
        <p className="text-xs text-slate-500 leading-relaxed max-w-[260px]">{s.explain.emptyDesc}</p>
      </div>
    );
  }

  // Luôn hiển thị ĐÚNG NGUYÊN VĂN đoạn mà người dùng đã bôi đen.
  const quote = context.selectedText;
  const source = state.meta?.source;
  const busy = state.status === "loading" || state.status === "streaming";
  const sourceLabel = buildSourceLabel(
    source?.section || context.section || "",
    source?.paragraphIndex || context.paragraphIndex || 0,
    lang
  );
  const quality = state.meta?.quality;
  const qualityLabel =
    quality === "tm" ? s.explain.qualityTm : quality === "term" ? s.explain.qualityTerm : null;

  const quick: Array<{ label: string; prompt: string }> = [
    { label: s.explain.quickSimple, prompt: lang === "ja" ? "初心者向けに分かりやすく" : "giải thích đơn giản cho người mới" },
    { label: s.explain.quickExample, prompt: lang === "ja" ? "具体例を提示" : "cho ví dụ thực tế minh họa" },
    { label: s.explain.quickSummary, prompt: lang === "ja" ? "1文で要約" : "tóm tắt ngắn gọn 1 câu" },
  ];

  return (
    <div className="p-4 space-y-4">
      {/* Khối 1: Nguyên văn bài báo */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <header className="flex items-center justify-between px-3.5 pt-2.5">
          <span className="text-[10px] font-mono uppercase tracking-wider font-semibold text-slate-500">
            {s.explain.quoteLabel}
          </span>
          <CopyButton text={quote} label={s.explain.copyQuote} copiedLabel={s.explain.copied} />
        </header>
        <blockquote
          className="mx-3.5 my-2.5 border-l-2 border-slate-400 pl-3 text-[12.5px] italic leading-relaxed text-slate-700 font-serif"
          lang="en"
        >
          {quote}
        </blockquote>
        {sourceLabel && (
          <div className="px-3.5 pb-2.5">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={onJump}
              className="inline-flex items-center gap-1.5 text-[11px] font-mono text-slate-500 hover:text-slate-900 underline decoration-dotted underline-offset-2"
              title={s.explain.jumpSource}
            >
              <IconJump size={11} />
              [{lang === "ja" ? "出典" : "Nguồn"}: {sourceLabel}]
            </button>
          </div>
        )}
      </section>

      {/* Khối 2: Giải thích chi tiết ngữ cảnh / Bản dịch */}
      <section
        className="rounded-xl border border-sky-200 border-l-4 border-l-sky-600 bg-white shadow-sm"
        aria-live="polite"
        aria-busy={busy}
      >
        <header className="flex items-center justify-between gap-2 px-4 pt-3 pb-2 border-b border-slate-100">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider font-bold text-sky-800">
            <IconSparkle size={12} className="text-sky-600" />
            {mode === "explain" ? s.explain.aiLabel : s.explain.translateLabel}
          </span>
          <CopyButton
            text={plainText(state.text)}
            label={mode === "explain" ? s.explain.copyExplain : s.explain.copyTranslate}
            copiedLabel={s.explain.copied}
            disabled={busy || state.status !== "done"}
          />
        </header>
        <div className="px-4 py-3.5 min-h-[130px] text-[13.5px] leading-[1.72]">
          {state.status === "loading" && (
            <div className="space-y-2.5" aria-label={s.explain.thinking}>
              <p className="text-xs text-slate-500 italic">{s.explain.thinking}</p>
              <div className="skeleton h-3 w-full" />
              <div className="skeleton h-3 w-[94%]" />
              <div className="skeleton h-3 w-[82%]" />
              <div className="skeleton h-3 w-[64%]" />
            </div>
          )}
          {(state.status === "streaming" || state.status === "done") && (
            <RichText
              text={state.text}
              streaming={state.status === "streaming"}
              onCitationClick={onJump}
              citationTitle={s.explain.jumpSource}
            />
          )}
          {state.status === "error" && (
            <div className="flex flex-col items-start gap-2" role="alert">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700">
                <IconAlert size={14} />
                {s.explain.errorTitle}
              </p>
              <p className="text-xs text-slate-600">{state.error}</p>
              {state.retryable && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800"
                >
                  <IconRefresh size={12} />
                  {s.explain.retry}
                </button>
              )}
            </div>
          )}
        </div>
        {qualityLabel && mode === "translate" && (
          <footer className="flex items-center justify-end px-4 py-2 border-t border-slate-100 text-[10px] font-mono text-slate-500">
            <span className="px-1.5 py-0.5 rounded border border-slate-200 bg-slate-50 text-slate-600">
              {qualityLabel}
            </span>
          </footer>
        )}
      </section>

      {/* Hỏi thêm tinh gọn */}
      {mode === "explain" && (
        <section className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {quick.map((item) => (
              <button
                key={item.label}
                type="button"
                disabled={busy}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onAsk(item.prompt)}
                className={`px-2.5 py-1 text-[11px] rounded-full border transition disabled:opacity-50 ${
                  state.prompt === item.prompt
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"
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
            className="flex items-center gap-1.5 bg-white border border-slate-300 focus-within:border-slate-800 p-1.5 rounded-xl"
          >
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value.slice(0, 500))}
              placeholder={s.explain.customPlaceholder}
              className="flex-1 bg-transparent text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none px-1.5"
            />
            <button
              type="submit"
              disabled={busy || !question.trim()}
              className="p-1.5 bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-40 transition"
              title={lang === "ja" ? "送信" : "Gửi câu hỏi"}
            >
              <IconSend size={13} />
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={onSave}
        disabled={state.status !== "done"}
        className={`w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-medium rounded-xl transition disabled:opacity-40 ${
          saved
            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
            : "bg-slate-900 text-white hover:bg-slate-800 shadow-sm"
        }`}
      >
        {saved ? <IconCheck size={14} /> : <IconArchive size={14} />}
        <span>{saved ? s.explain.saved : s.explain.save}</span>
      </button>
    </div>
  );
};
