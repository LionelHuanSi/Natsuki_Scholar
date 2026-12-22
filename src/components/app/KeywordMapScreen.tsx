"use client";

import React, { useEffect, useRef, useState } from "react";
import { IconArrowLeft, IconSliders, IconTree } from "@/components/Icons";
import { InteractiveKeywordTree } from "@/components/InteractiveKeywordTree";
import { FilterBar } from "@/components/app/FilterBar";
import { HoverPreviewCard, type HoverTarget } from "@/components/app/HoverPreviewCard";
import type { AcademicPaper } from "@/models/AcademicPaper";
import type { KeywordNode } from "@/models/KeywordNode";
import type { ResearchTopicData } from "@/repositories/ResearchTopicRepository";
import { DEFAULT_FILTERS, isFilterActive, type FilteredKeyword, type KeywordFilters } from "@/services/FilterService";
import type { UiStrings } from "@/i18n/ui";

interface KeywordMapScreenProps {
  topic: ResearchTopicData;
  items: FilteredKeyword[];
  filters: KeywordFilters;
  onFiltersChange: (filters: KeywordFilters) => void;
  collapsed: Set<string>;
  onToggleCollapse: (id: string) => void;
  selectedKeyword: KeywordNode | null;
  activePaperId?: string;
  onSelectKeyword: (keyword: KeywordNode) => void;
  onReadPaper: (paper: AcademicPaper, keyword: KeywordNode) => void;
  onBack: () => void;
  lang: "vi" | "ja";
  s: UiStrings;
}

/**
 * Màn hình 2 — Bản đồ từ khóa tối giản:
 * - Thanh trên chỉ giữ Quay lại | Tên chủ đề hiện tại | Bộ lọc.
 * - Cây 3 cấp chiếm vùng chính, bên phải là thẻ xem trước gọn khi rê chuột (không thanh cuộn, không chữ hướng dẫn).
 */
export const KeywordMapScreen: React.FC<KeywordMapScreenProps> = ({
  topic,
  items,
  filters,
  onFiltersChange,
  collapsed,
  onToggleCollapse,
  selectedKeyword,
  activePaperId,
  onSelectKeyword,
  onReadPaper,
  onBack,
  lang,
  s,
}) => {
  const [filterOpen, setFilterOpen] = useState(false);
  const [hoverTarget, setHoverTarget] = useState<HoverTarget>(null);
  const filterRef = useRef<HTMLDivElement>(null);

  const uniquePaperIds = new Set(items.flatMap((item) => item.papers.map((p) => p.id)));
  const paperCount = uniquePaperIds.size;
  const filterActive = isFilterActive(filters);
  const topicTitle = lang === "ja" && topic.titleJa ? topic.titleJa : topic.title;

  useEffect(() => {
    setHoverTarget(null);
  }, [topic.key]);

  useEffect(() => {
    if (!filterOpen) return;
    const onDown = (e: MouseEvent) => {
      if (filterRef.current && !filterRef.current.contains(e.target as Node)) setFilterOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFilterOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [filterOpen]);

  return (
    <div className="h-full flex flex-col relative overflow-hidden">
      <div className="h-12 px-4 md:px-5 flex items-center justify-between gap-3 shrink-0 bg-slate-50/95 border-b border-slate-200/80">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs text-slate-600 hover:text-slate-900 font-medium shrink-0"
          >
            <IconArrowLeft size={14} />
            <span className="hidden sm:inline">{lang === "ja" ? "戻る" : "Quay lại"}</span>
          </button>
          <span className="h-4 w-px bg-slate-200 shrink-0" />
          <span className="text-xs font-medium text-slate-700 truncate">{topicTitle}</span>
        </div>

        <div className="relative shrink-0" ref={filterRef}>
          <button
            type="button"
            onClick={() => setFilterOpen((v) => !v)}
            aria-expanded={filterOpen}
            className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition ${
              filterOpen || filterActive
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"
            }`}
          >
            <IconSliders size={13} />
            <span>{s.map.filterBtn}</span>
            {filterActive && !filterOpen && (
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" aria-hidden="true" />
            )}
          </button>
          {filterOpen && (
            <div className="absolute right-0 top-full mt-2 z-40 w-[300px] shadow-xl rounded-xl animate-fade-in">
              <FilterBar filters={filters} onChange={onFiltersChange} s={s} compact />
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 p-3 md:p-4 flex gap-3 md:gap-4 overflow-hidden">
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
                  selectedKeywordId={selectedKeyword?.id}
                  selectedPaperId={activePaperId}
                  language={lang}
                  s={s}
                  onSelectKeyword={onSelectKeyword}
                  onSelectPaper={onReadPaper}
                  onHoverKeyword={(kw, count) => setHoverTarget(kw ? { kind: "keyword", keyword: kw, paperCount: count } : null)}
                  onHoverPaper={(paper, kw) => setHoverTarget(paper && kw ? { kind: "paper", paper, keyword: kw } : null)}
                  height={height}
                />
              )}
            </TreeSizer>
          )}
        </div>

        <HoverPreviewCard
          topic={topic}
          branchCount={items.length}
          paperCount={paperCount}
          target={hoverTarget}
          lang={lang}
          s={s}
        />
      </div>
    </div>
  );
};

const TreeSizer: React.FC<{ children: (height: number) => React.ReactNode }> = ({ children }) => {
  const ref = React.useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(580);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setHeight(Math.max(400, el.clientHeight)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className="h-full">
      {children(height)}
    </div>
  );
};
