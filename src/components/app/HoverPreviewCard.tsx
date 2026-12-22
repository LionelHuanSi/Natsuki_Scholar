"use client";

import React from "react";
import { IconTree } from "@/components/Icons";
import { PAPER_INSIGHTS } from "@/data/paperInsights";
import type { AcademicPaper } from "@/models/AcademicPaper";
import type { KeywordNode } from "@/models/KeywordNode";
import type { ResearchTopicData } from "@/repositories/ResearchTopicRepository";
import type { UiStrings } from "@/i18n/ui";

export type HoverTarget =
  | { kind: "paper"; paper: AcademicPaper; keyword: KeywordNode }
  | { kind: "keyword"; keyword: KeywordNode; paperCount: number }
  | null;

interface HoverPreviewCardProps {
  topic: ResearchTopicData;
  branchCount: number;
  paperCount: number;
  target: HoverTarget;
  lang: "vi" | "ja";
  s: UiStrings;
}

/**
 * Thẻ xem trước tối giản cố định bên phải Bản đồ từ khóa:
 * Không thanh cuộn, không chỉ số %, không dòng chữ hướng dẫn thừa.
 */
export const HoverPreviewCard: React.FC<HoverPreviewCardProps> = ({
  topic,
  branchCount,
  paperCount,
  target,
  lang,
  s,
}) => {
  if (target?.kind === "paper") {
    const { paper } = target;
    const insight = PAPER_INSIGHTS[paper.id];
    const pages = insight?.pages;
    const summary =
      (lang === "ja" ? insight?.summaryJa : insight?.summaryVi) ||
      paper.getRelevance(lang) ||
      paper.abstract;
    const highlights = (
      (lang === "ja" ? insight?.highlightsJa : insight?.highlightsVi) ||
      paper.getKeyFindings(lang)
    ).slice(0, 3);

    return (
      <aside
        data-hover-preview
        aria-live="polite"
        className="w-[300px] xl:w-[320px] shrink-0 h-full bg-white border border-slate-200 rounded-2xl shadow-sm p-4 flex flex-col gap-3 overflow-hidden"
      >
        <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
          <span className="px-2 py-0.5 rounded bg-sky-50 border border-sky-200 text-sky-800 font-semibold truncate">
            {paper.getRanking(lang) || paper.venue}
          </span>
          <span className="text-slate-500 shrink-0">
            {paper.year}
            {pages ? ` · ${pages}p` : ""}
          </span>
        </div>

        <div className="space-y-1">
          <h3 className="text-[14px] font-semibold text-slate-900 leading-snug line-clamp-3">
            {paper.title}
          </h3>
          <p className="text-[11px] text-slate-500 line-clamp-1">{paper.authors}</p>
        </div>

        {summary && (
          <div className="pt-2.5 border-t border-slate-100">
            <p className="text-[10px] font-mono uppercase tracking-wider font-semibold text-slate-400 mb-1">
              {s.hover.summary}
            </p>
            <p className="text-[12px] text-slate-700 leading-relaxed line-clamp-5">{summary}</p>
          </div>
        )}

        {highlights.length > 0 && (
          <div className="pt-2.5 border-t border-slate-100">
            <p className="text-[10px] font-mono uppercase tracking-wider font-semibold text-slate-400 mb-1.5">
              {s.hover.highlights}
            </p>
            <ul className="space-y-1.5">
              {highlights.map((item, idx) => (
                <li key={idx} className="flex items-start gap-1.5 text-[11.5px] text-slate-700 leading-snug">
                  <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-sky-500 shrink-0" />
                  <span className="line-clamp-2">{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </aside>
    );
  }

  if (target?.kind === "keyword") {
    const { keyword, paperCount: kwCount } = target;
    const explanation = keyword.getExplanation(lang);
    const reason = keyword.getSelectionReason(lang);

    return (
      <aside
        data-hover-preview
        aria-live="polite"
        className="w-[300px] xl:w-[320px] shrink-0 h-full bg-white border border-slate-200 rounded-2xl shadow-sm p-4 flex flex-col gap-3 overflow-hidden"
      >
        <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
          <span className="px-2 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-800 font-semibold truncate">
            {keyword.getLevel(lang)}
          </span>
          <span className="text-slate-500 shrink-0">
            {kwCount} {lang === "ja" ? "本" : "bài"}
          </span>
        </div>

        <div className="space-y-1">
          <h3 className="text-[15px] font-semibold text-slate-900 leading-snug line-clamp-2">
            {keyword.labelEn}
          </h3>
          <p className="text-[12px] text-slate-500 line-clamp-2">{keyword.getLabel(lang)}</p>
        </div>

        {explanation && (
          <div className="pt-2.5 border-t border-slate-100">
            <p className="text-[10px] font-mono uppercase tracking-wider font-semibold text-slate-400 mb-1">
              {s.hover.branchRole}
            </p>
            <p className="text-[12px] text-slate-700 leading-relaxed line-clamp-6">{explanation}</p>
          </div>
        )}

        {reason && (
          <div className="pt-2.5 border-t border-slate-100">
            <p className="text-[11.5px] text-slate-600 leading-relaxed line-clamp-4">{reason}</p>
          </div>
        )}
      </aside>
    );
  }

  const rootTitle = lang === "ja" && topic.titleJa ? topic.titleJa : topic.title;
  const subDomain = lang === "ja" && topic.subDomainJa ? topic.subDomainJa : topic.subDomain;

  return (
    <aside
      data-hover-preview
      aria-live="polite"
      className="w-[300px] xl:w-[320px] shrink-0 h-full bg-white border border-slate-200 rounded-2xl shadow-sm p-4 flex flex-col gap-3 overflow-hidden"
    >
      <div className="inline-flex items-center self-start gap-1.5 px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-mono uppercase tracking-wider font-semibold max-w-full">
        <IconTree size={11} className="shrink-0" />
        <span className="truncate">{subDomain}</span>
      </div>

      <h3 className="text-[15px] font-semibold text-slate-900 leading-snug line-clamp-4">
        {rootTitle}
      </h3>

      <div className="grid grid-cols-2 gap-2 pt-1">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
          <p className="text-[18px] font-semibold text-slate-900 font-mono leading-tight">{branchCount}</p>
          <p className="text-[10.5px] text-slate-500 mt-0.5">{s.hover.branchesLabel}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
          <p className="text-[18px] font-semibold text-slate-900 font-mono leading-tight">{paperCount}</p>
          <p className="text-[10.5px] text-slate-500 mt-0.5">{s.hover.papersLabel}</p>
        </div>
      </div>
    </aside>
  );
};
