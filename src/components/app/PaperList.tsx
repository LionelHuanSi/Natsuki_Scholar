"use client";

import React from "react";
import { IconArrowRight, IconBookOpen, IconDocument } from "@/components/Icons";
import type { AcademicPaper } from "@/models/AcademicPaper";
import type { KeywordNode } from "@/models/KeywordNode";
import type { UiStrings } from "@/i18n/ui";

interface PaperListProps {
  keyword: KeywordNode;
  papers: AcademicPaper[];
  activePaperId?: string;
  loadingPaperId?: string | null;
  lang: "vi" | "ja";
  s: UiStrings;
  onRead: (paper: AcademicPaper) => void;
  onClearFilter?: () => void;
  compact?: boolean;
}

export function relevanceTone(score: number): string {
  if (score >= 90) return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (score >= 75) return "bg-sky-50 text-sky-700 border-sky-200";
  return "bg-slate-100 text-slate-600 border-slate-200";
}

/** Danh sách thẻ bài báo đề xuất + đọc ngay một chạm (课题① task 9). */
export const PaperList: React.FC<PaperListProps> = ({ keyword, papers, activePaperId, loadingPaperId, lang, s, onRead, onClearFilter, compact }) => {
  if (papers.length === 0) {
    return (
      <div className="border border-dashed border-slate-300 rounded-xl p-5 text-center">
        <IconDocument size={18} className="mx-auto mb-1.5 text-slate-400" />
        <p className="text-xs font-medium text-slate-700">{s.papers.emptyTitle}</p>
        <p className="text-[11px] text-slate-500 mt-0.5">{s.papers.emptyDesc}</p>
        {onClearFilter && (
          <button type="button" onClick={onClearFilter} className="mt-2.5 text-[11px] font-medium underline text-slate-700 hover:text-slate-900">
            {s.map.clearFilter}
          </button>
        )}
      </div>
    );
  }

  return (
    <ul className="space-y-2.5">
      {papers.map((paper) => {
        const active = paper.id === activePaperId;
        const loading = paper.id === loadingPaperId;
        const score = keyword.getPaperRelevance(paper.id);
        const summary = paper.getRelevance(lang) || paper.abstract;
        return (
          <li key={paper.id}>
            <article
              className={`group rounded-xl border bg-white transition ${compact ? "p-3" : "p-3.5"} ${
                active ? "border-slate-900 ring-2 ring-slate-900/10 shadow-sm" : "border-slate-200 hover:border-slate-400"
              }`}
              aria-current={active ? "true" : undefined}
            >
              <div className="flex items-center gap-1.5 flex-wrap text-[10px] font-mono mb-1">
                <span className={`px-1.5 py-0.5 rounded border font-semibold ${relevanceTone(score)}`}>
                  {score}% {s.papers.relevance}
                </span>
                <span className="text-slate-500">{paper.year}</span>
                <span className="text-slate-400 truncate max-w-[140px]">· {paper.getRanking(lang)}</span>
                {active && (
                  <span className="ml-auto px-1.5 py-0.5 rounded bg-slate-900 text-white font-semibold">{s.papers.reading}</span>
                )}
              </div>
              <h4 className={`font-semibold text-slate-900 leading-snug ${compact ? "text-[12px] line-clamp-2" : "text-[13px]"}`}>{paper.title}</h4>
              {summary && <p className="mt-1 text-[11px] leading-relaxed text-slate-600 line-clamp-2">{summary}</p>}
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="text-[10px] text-slate-400 truncate">{paper.authors.split(",").slice(0, 2).join(",")}</span>
                <button
                  type="button"
                  onClick={() => onRead(paper)}
                  disabled={loading}
                  className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md transition ${
                    active ? "bg-slate-100 text-slate-700 border border-slate-200" : "bg-slate-900 text-white hover:bg-slate-800"
                  } disabled:opacity-60`}
                >
                  <IconBookOpen size={11} />
                  <span>{loading ? s.papers.loading : active ? s.papers.reading : s.papers.readNow}</span>
                  {!active && !loading && <IconArrowRight size={10} />}
                </button>
              </div>
            </article>
          </li>
        );
      })}
    </ul>
  );
};
