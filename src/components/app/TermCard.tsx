"use client";

import React, { useEffect, useRef, useState } from "react";
import { IconAlert, IconRefresh, IconSparkle } from "@/components/Icons";
import type { KeywordNode } from "@/models/KeywordNode";
import { requestTermExplanation, type TermExplanation } from "@/services/AiClient";
import type { UiStrings } from "@/i18n/ui";

interface TermCardProps {
  keyword: KeywordNode;
  lang: "vi" | "ja";
  s: UiStrings;
  compact?: boolean;
}

const clientCache = new Map<string, TermExplanation>();

/**
 * Thẻ giải thích thuật ngữ cho người mới (课题① task 6–7):
 * - Hiển thị song song EN / JA / VI.
 * - Khung chờ tải đúng kích thước thẻ thật để không giật bố cục.
 * - Hủy request cũ (AbortController) và kiểm tra id từ khóa trước khi cập nhật → không bị race condition.
 */
export const TermCard: React.FC<TermCardProps> = ({ keyword, lang, s, compact }) => {
  const [data, setData] = useState<TermExplanation | null>(null);
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const activeId = useRef(keyword.id);

  useEffect(() => {
    const cacheKey = `${keyword.id}|${lang}`;
    activeId.current = keyword.id;
    const cached = clientCache.get(cacheKey);
    if (cached) {
      setData(cached);
      setStatus("ok");
      return;
    }
    const controller = new AbortController();
    setStatus("loading");
    setData(null);
    void requestTermExplanation(keyword, lang, controller.signal).then((outcome) => {
      // Bỏ qua phản hồi của từ khóa cũ nếu người dùng đã nhấp sang từ khóa khác
      if (outcome.status === "aborted" || activeId.current !== keyword.id) return;
      if (outcome.status === "ok") {
        clientCache.set(cacheKey, outcome.data);
        setData(outcome.data);
        setStatus("ok");
      } else {
        setError(outcome.message);
        setStatus("error");
      }
    });
    return () => controller.abort();
  }, [keyword, lang, attempt]);

  const localTerm = data ? (lang === "ja" ? data.termJa : data.termVi) : "";

  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden" aria-busy={status === "loading"}>
      <header className="flex items-center justify-between px-4 py-2.5 border-b border-slate-100 bg-slate-50/60">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-600">
          <IconSparkle size={12} className="text-amber-500" />
          {s.term.title}
        </span>
        <span className="text-[10px] px-1.5 py-0.5 rounded border border-emerald-200 bg-emerald-50 text-emerald-700 font-medium">{s.term.beginner}</span>
      </header>

      <div className={`px-4 py-3.5 ${compact ? "min-h-[208px]" : "min-h-[248px]"}`}>
        {status === "loading" && (
          <div className="space-y-3" aria-label="loading">
            <div className="grid grid-cols-3 gap-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="space-y-1.5">
                  <div className="skeleton h-2.5 w-6" />
                  <div className="skeleton h-4 w-full" />
                </div>
              ))}
            </div>
            <div className="skeleton h-2.5 w-24 mt-2" />
            <div className="space-y-1.5">
              <div className="skeleton h-3 w-full" />
              <div className="skeleton h-3 w-[94%]" />
              <div className="skeleton h-3 w-[88%]" />
              <div className="skeleton h-3 w-[60%]" />
            </div>
            <div className="skeleton h-14 w-full" />
          </div>
        )}

        {status === "error" && (
          <div className="h-full flex flex-col items-center justify-center text-center py-8 gap-2">
            <IconAlert size={20} className="text-rose-500" />
            <p className="text-xs font-medium text-slate-800">{s.term.error}</p>
            <p className="text-[11px] text-slate-500 max-w-xs">{error}</p>
            <button
              type="button"
              onClick={() => setAttempt((n) => n + 1)}
              className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition"
            >
              <IconRefresh size={12} />
              {s.term.retry}
            </button>
          </div>
        )}

        {status === "ok" && data && (
          <div className="space-y-3 animate-fade-in">
            {/* EN / JA / VI song song */}
            <dl className="grid grid-cols-3 gap-2">
              {[
                { code: "EN", value: data.termEn },
                { code: "JA", value: data.termJa },
                { code: "VI", value: data.termVi },
              ].map((item) => (
                <div key={item.code} className="min-w-0 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5">
                  <dt className="text-[9px] font-mono font-bold text-slate-400">{item.code}</dt>
                  <dd className="text-[12px] font-semibold text-slate-900 leading-snug break-words [overflow-wrap:anywhere]" lang={item.code.toLowerCase()}>
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>

            <div>
              <h4 className="text-[10px] font-mono uppercase tracking-wider text-slate-500 font-semibold mb-1">{s.term.definition}</h4>
              <p className="text-[13px] leading-relaxed text-slate-800">{data.definition}</p>
            </div>

            <div className="rounded-lg border-l-[3px] border-amber-400 bg-amber-50 px-3 py-2">
              <h4 className="text-[10px] font-mono uppercase tracking-wider text-amber-800 font-semibold mb-0.5">{s.term.example}</h4>
              <p className="text-[12px] leading-relaxed text-slate-800">{data.example}</p>
            </div>

            {data.related.length > 0 && !compact && (
              <div>
                <h4 className="text-[10px] font-mono uppercase tracking-wider text-slate-500 font-semibold mb-1.5">{s.term.related}</h4>
                <div className="flex flex-wrap gap-1.5">
                  {data.related.map((item) => (
                    <span
                      key={item.en}
                      title={item.def}
                      className="text-[11px] px-2 py-0.5 rounded-md border border-slate-200 bg-white text-slate-700 cursor-help"
                    >
                      {item.local}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {localTerm && <span className="sr-only">{localTerm}</span>}
          </div>
        )}
      </div>
    </section>
  );
};
