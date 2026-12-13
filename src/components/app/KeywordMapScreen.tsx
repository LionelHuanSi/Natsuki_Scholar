"use client";

import React, { useState } from "react";
import { IconArrowLeft, IconArrowRight, IconChevronRight, IconCopy, IconTree } from "@/components/Icons";
import { InteractiveKeywordTree } from "@/components/InteractiveKeywordTree";
import { FilterBar } from "@/components/app/FilterBar";
import { TermCard } from "@/components/app/TermCard";
import { PaperList } from "@/components/app/PaperList";
import { copyText } from "@/components/app/CopyButton";
import type { AcademicPaper } from "@/models/AcademicPaper";
import type { KeywordNode } from "@/models/KeywordNode";
import type { ResearchTopicData } from "@/repositories/ResearchTopicRepository";
import { DEFAULT_FILTERS, recommendPapers, type FilteredKeyword, type KeywordFilters } from "@/services/FilterService";
import { fmt, type UiStrings } from "@/i18n/ui";

interface KeywordMapScreenProps {
  topic: ResearchTopicData;
  items: FilteredKeyword[];
  filters: KeywordFilters;
  onFiltersChange: (filters: KeywordFilters) => void;
  collapsed: Set<string>;
  onToggleCollapse: (id: string) => void;
  onSetCollapsed: (ids: string[]) => void;
  selectedKeyword: KeywordNode | null;
  activePaperId?: string;
  loadingPaperId: string | null;
  onSelectKeyword: (keyword: KeywordNode) => void;
  onReadPaper: (paper: AcademicPaper, keyword: KeywordNode) => void;
  onBack: () => void;
  onOpenWorkspace: () => void;
  lang: "vi" | "ja";
  s: UiStrings;
}

/** Màn hình 2: Bản đồ từ khóa + bảng giải thích thuật ngữ và bài báo đề xuất. */
export const KeywordMapScreen: React.FC<KeywordMapScreenProps> = ({
  topic,
  items,
  filters,
  onFiltersChange,
  collapsed,
  onToggleCollapse,
  onSetCollapsed,
  selectedKeyword,
  activePaperId,
  loadingPaperId,
  onSelectKeyword,
  onReadPaper,
  onBack,
  onOpenWorkspace,
  lang,
  s,
}) => {
  const [showReason, setShowReason] = useState(true);
  const paperCount = items.reduce((n, item) => n + item.papers.length, 0);
  const visibleSelected = selectedKeyword && items.some((item) => item.node.id === selectedKeyword.id) ? selectedKeyword : null;
  const recommended = visibleSelected ? recommendPapers(visibleSelected, filters) : [];

  return (
    <div className="h-full flex flex-col">
      <div className="px-6 pt-4 pb-3 flex items-center justify-between gap-4 shrink-0">
        <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-xs text-slate-600 hover:text-slate-900 font-medium">
          <IconArrowLeft size={14} />
          <span>{lang === "ja" ? "テーマ設定に戻る" : "Quay lại khởi tạo"}</span>
        </button>
        <div className="flex items-center gap-2 text-[11px]">
          <button type="button" onClick={() => onSetCollapsed([])} className="px-2.5 py-1 rounded-md border border-slate-200 bg-white text-slate-600 hover:text-slate-900">
            {s.map.expandAll}
          </button>
          <button
            type="button"
            onClick={() => onSetCollapsed(topic.keywords.map((kw) => kw.id))}
            className="px-2.5 py-1 rounded-md border border-slate-200 bg-white text-slate-600 hover:text-slate-900"
          >
            {s.map.collapseAll}
          </button>
          <button
            type="button"
            onClick={onOpenWorkspace}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white font-medium hover:bg-slate-800"
          >
            {s.map.openWorkspace}
            <IconArrowRight size={12} />
          </button>
        </div>
      </div>

      <div className="px-6 pb-3 shrink-0">
        <FilterBar filters={filters} onChange={onFiltersChange} s={s} summary={fmt(s.filter.showing, { k: items.length, p: paperCount })} />
      </div>

      <div className="flex-1 min-h-0 px-6 pb-5 flex gap-4">
        <div className="flex-1 min-w-0 h-full">
          {items.length === 0 ? (
            <div className="h-full bg-white border border-dashed border-slate-300 rounded-2xl flex flex-col items-center justify-center text-center p-8">
              <IconTree size={28} className="text-slate-300 mb-2" />
              <p className="text-sm font-semibold text-slate-800">{s.map.emptyTitle}</p>
              <p className="text-xs text-slate-500 mt-1 max-w-sm">{s.map.emptyDesc}</p>
              <button
                type="button"
                onClick={() => onFiltersChange(DEFAULT_FILTERS)}
                className="mt-4 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
              >
                {s.map.clearFilter}
              </button>
            </div>
          ) : (
            <TreeSizer>
              {(height) => (
                <InteractiveKeywordTree
                  topic={topic}
                  items={items}
                  collapsed={collapsed}
                  onToggleCollapse={onToggleCollapse}
                  selectedKeywordId={visibleSelected?.id}
                  selectedPaperId={activePaperId}
                  language={lang}
                  s={s}
                  onSelectKeyword={onSelectKeyword}
                  onSelectPaper={onReadPaper}
                  height={height}
                />
              )}
            </TreeSizer>
          )}
        </div>

        <aside className="w-[380px] shrink-0 h-full overflow-y-auto space-y-3 pr-1" aria-label={s.term.title}>
          {!visibleSelected ? (
            <div className="h-full border border-dashed border-slate-300 rounded-2xl flex items-center justify-center text-center p-6 text-xs text-slate-500">
              {s.map.selectKeywordHint}
            </div>
          ) : (
            <>
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded border border-slate-200 bg-slate-100 text-slate-700">{visibleSelected.getLevel(lang)}</span>
                  <span className="ml-auto text-[10px] font-mono font-semibold text-slate-700">
                    {visibleSelected.relevanceScore}% {s.term.relevance}
                  </span>
                </div>
                <h2 className="text-base font-semibold text-slate-900 leading-snug">{visibleSelected.labelEn}</h2>
                <p className="text-xs text-slate-500 mt-0.5">{visibleSelected.getLabel(lang)}</p>
              </div>

              <TermCard keyword={visibleSelected} lang={lang} s={s} />

              <div className="bg-white border border-slate-200 rounded-xl">
                <button
                  type="button"
                  onClick={() => setShowReason((v) => !v)}
                  className="w-full flex items-center justify-between px-4 py-2.5 text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-600"
                  aria-expanded={showReason}
                >
                  <span>{s.term.why}</span>
                  <IconChevronRight size={13} className={`transition-transform ${showReason ? "rotate-90" : ""}`} />
                </button>
                {showReason && (
                  <div className="px-4 pb-4 space-y-3 text-[12px] leading-relaxed text-slate-700">
                    <p>{visibleSelected.getSelectionReason(lang) || visibleSelected.getExplanation(lang)}</p>
                    {visibleSelected.getAcademicContext(lang) && (
                      <div>
                        <h4 className="text-[10px] font-mono uppercase text-slate-500 font-semibold mb-0.5">{s.term.context}</h4>
                        <p>{visibleSelected.getAcademicContext(lang)}</p>
                      </div>
                    )}
                    {visibleSelected.searchQuery && (
                      <div>
                        <h4 className="text-[10px] font-mono uppercase text-slate-500 font-semibold mb-1">{s.term.query}</h4>
                        <div className="flex items-start gap-2">
                          <code className="flex-1 text-[10px] font-mono bg-slate-50 border border-slate-200 rounded p-2 text-slate-700 break-words">
                            {visibleSelected.searchQuery}
                          </code>
                          <button
                            type="button"
                            onClick={() => void copyText(visibleSelected.searchQuery)}
                            className="p-1.5 rounded border border-slate-200 text-slate-500 hover:text-slate-900"
                            title={lang === "ja" ? "コピー" : "Sao chép"}
                          >
                            <IconCopy size={12} />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-2 px-0.5">
                  <h3 className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-700">{s.papers.title}</h3>
                  <span className="text-[10px] text-slate-400">{s.papers.sortedBy}</span>
                </div>
                <PaperList
                  keyword={visibleSelected}
                  papers={recommended}
                  activePaperId={activePaperId}
                  loadingPaperId={loadingPaperId}
                  lang={lang}
                  s={s}
                  onRead={(paper) => onReadPaper(paper, visibleSelected)}
                  onClearFilter={() => onFiltersChange(DEFAULT_FILTERS)}
                />
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  );
};

/** Đo chiều cao khả dụng để canvas cây lấp đầy màn hình. */
const TreeSizer: React.FC<{ children: (height: number) => React.ReactNode }> = ({ children }) => {
  const ref = React.useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(600);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setHeight(Math.max(420, el.clientHeight)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className="h-full">
      {children(height)}
    </div>
  );
};
