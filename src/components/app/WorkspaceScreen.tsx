"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  IconAlert,
  IconBookOpen,
  IconChevronRight,
  IconDocument,
  IconHighlight,
  IconMinus,
  IconPanelLeft,
  IconPanelRight,
  IconPlus,
  IconTranslate,
  IconArchive,
} from "@/components/Icons";
import { JournalPaperViewer } from "@/components/JournalPaperViewer";
import { RTDetrPaperViewer } from "@/components/RTDetrPaperViewer";
import { IP102PaperViewer } from "@/components/IP102PaperViewer";
import { BRANCH_PALETTE } from "@/components/InteractiveKeywordTree";
import { FilterBar } from "@/components/app/FilterBar";
import { PaperList } from "@/components/app/PaperList";
import { TermCard } from "@/components/app/TermCard";
import { GenericPaperReader } from "@/components/app/GenericPaperReader";
import { ExplainPanel } from "@/components/app/ExplainPanel";
import { HistoryPanel } from "@/components/app/HistoryPanel";
import type { AcademicPaper } from "@/models/AcademicPaper";
import type { KeywordNode } from "@/models/KeywordNode";
import type { ResearchTopicData } from "@/repositories/ResearchTopicRepository";
import { DEFAULT_FILTERS, type FilteredKeyword, type KeywordFilters } from "@/services/FilterService";
import {
  buildContextFromText,
  extractSelectionContext,
  READER_ROOT_ATTR,
  type SelectionContext,
} from "@/services/SelectionContextService";
import { isSaved } from "@/services/HistoryStore";
import { useContextualHelp, type HelpMode } from "@/lib/useContextualHelp";
import { captureAnchor, jumpToSource, restoreAnchor, type ScrollAnchor } from "@/lib/readerDom";
import { SELECTION_MAX_CHARS, SELECTION_MIN_CHARS, type SavedExplanationRecord } from "@/lib/dataSchema";
import { fmt, type UiStrings } from "@/i18n/ui";

export interface PendingJump {
  paperId: string;
  quote: string;
  selectedText: string;
  paragraphIndex: number;
}

export type SaveDraft = Omit<SavedExplanationRecord, "id" | "createdAt" | "updatedAt" | "note">;

interface WorkspaceScreenProps {
  topic: ResearchTopicData | null;
  items: FilteredKeyword[];
  filters: KeywordFilters;
  onFiltersChange: (filters: KeywordFilters) => void;
  selectedKeyword: KeywordNode | null;
  onSelectKeyword: (keyword: KeywordNode) => void;
  paper: AcademicPaper | null;
  loadingPaperId: string | null;
  onReadPaper: (paper: AcademicPaper, keyword: KeywordNode) => void;
  history: SavedExplanationRecord[];
  onSave: (draft: SaveDraft) => void;
  onDeleteHistory: (id: string) => void;
  onUpdateNote: (id: string, note: string) => void;
  onOpenHistory: (item: SavedExplanationRecord) => void;
  pendingJump: PendingJump | null;
  onJumpDone: () => void;
  onToast: (message: string, tone?: "ok" | "warn") => void;
  lang: "vi" | "ja";
  s: UiStrings;
}

const LOCAL_PDF: Record<string, string> = {
  "paper-pest-rtdetr-2025": "/papers/pest-rtdetr/paper.pdf",
  "paper-rtdetr-cvpr-2023": "/papers/rtdetr/paper.pdf",
  "paper-ip102-cvpr-2019": "/papers/ip102/paper.pdf",
};

interface ToolbarState {
  top: number;
  left: number;
  below: boolean;
  context: SelectionContext | null;
  error: string | null;
}

/** Giữ đánh dấu bôi đen trên bài báo cho tới khi người dùng chọn đoạn khác. */
function renderHighlightedParagraph(paragraph: string, target: string): React.ReactNode {
  const clean = target.trim();
  if (clean.length < 2) return paragraph;
  const index = paragraph.toLowerCase().indexOf(clean.toLowerCase());
  if (index === -1) return paragraph;
  return (
    <>
      {paragraph.slice(0, index)}
      <mark className="bg-amber-200/90 text-slate-900 px-0.5 rounded-sm border-b-2 border-amber-400">{paragraph.slice(index, index + clean.length)}</mark>
      {renderHighlightedParagraph(paragraph.slice(index + clean.length), target)}
    </>
  );
}

export const WorkspaceScreen: React.FC<WorkspaceScreenProps> = ({
  topic,
  items,
  filters,
  onFiltersChange,
  selectedKeyword,
  onSelectKeyword,
  paper,
  loadingPaperId,
  onReadPaper,
  history,
  onSave,
  onDeleteHistory,
  onUpdateNote,
  onOpenHistory,
  pendingJump,
  onJumpDone,
  onToast,
  lang,
  s,
}) => {
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [rightTab, setRightTab] = useState<HelpMode | "history">("explain");
  const [showTerm, setShowTerm] = useState(false);
  const [viewMode, setViewMode] = useState<"reader" | "pdf">("reader");
  const [highlighted, setHighlighted] = useState("");
  const [toolbar, setToolbar] = useState<ToolbarState | null>(null);
  const readerRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<ScrollAnchor | null>(null);
  const selectionTimer = useRef<ReturnType<typeof setTimeout>>();

  const help = useContextualHelp(paper, lang);

  useEffect(() => {
    setHighlighted("");
    setToolbar(null);
    setViewMode("reader");
    readerRef.current?.scrollTo({ top: 0 });
  }, [paper?.id]);

  // ---- Giữ vị trí đọc khi ẩn/hiện cột (bề rộng khung đọc đổi → chữ xuống dòng lại) ----
  const togglePanel = (which: "left" | "right") => {
    anchorRef.current = captureAnchor(readerRef.current);
    if (which === "left") setLeftOpen((v) => !v);
    else setRightOpen((v) => !v);
  };
  useLayoutEffect(() => {
    restoreAnchor(readerRef.current, anchorRef.current);
    anchorRef.current = null;
  }, [leftOpen, rightOpen]);

  // ---- Bôi đen → nút nổi ----
  const handleMouseUp = () => {
    clearTimeout(selectionTimer.current);
    // Debounce: đợi trình duyệt chốt vùng chọn (kéo chuột nhanh / double-click)
    selectionTimer.current = setTimeout(() => {
      const root = readerRef.current;
      const selection = window.getSelection();
      if (!root || !paper || !selection || selection.isCollapsed || selection.rangeCount === 0) {
        setToolbar(null);
        return;
      }
      const raw = selection.toString().replace(/\s+/g, " ").trim();
      const rect = selection.getRangeAt(0).getBoundingClientRect();
      const box = root.getBoundingClientRect();
      const nearTop = rect.top - box.top < 64;
      const position = {
        top: (nearTop ? rect.bottom - box.top + 8 : rect.top - box.top - 44) + root.scrollTop,
        left: Math.min(Math.max(rect.left - box.left + rect.width / 2, 120), box.width - 120),
        below: nearTop,
      };
      if (raw.length < SELECTION_MIN_CHARS) {
        setToolbar(null);
        return;
      }
      if (raw.length > SELECTION_MAX_CHARS) {
        setToolbar({ ...position, context: null, error: fmt(s.selection.tooLong, { n: raw.length.toLocaleString() }) });
        return;
      }
      const context = extractSelectionContext(paper.paragraphs, SELECTION_MAX_CHARS);
      setToolbar(context ? { ...position, context, error: null } : null);
    }, 160);
  };

  const startHelp = useCallback(
    (context: SelectionContext, mode: HelpMode) => {
      setHighlighted(context.selectedText);
      setToolbar(null);
      window.getSelection()?.removeAllRanges();
      setRightTab(mode);
      if (!rightOpen) {
        anchorRef.current = captureAnchor(readerRef.current);
        setRightOpen(true);
      }
      help.start(context, mode);
    },
    [help, rightOpen]
  );

  const handleSelectTerm = (term: string) => {
    if (!paper) return;
    startHelp(buildContextFromText(term, paper.paragraphs), "explain");
  };

  useEffect(() => {
    const hide = (event: KeyboardEvent) => event.key === "Escape" && setToolbar(null);
    window.addEventListener("keydown", hide);
    return () => window.removeEventListener("keydown", hide);
  }, []);

  // ---- Mở lại từ lịch sử: chờ bài báo dựng xong rồi cuộn tới đoạn đã lưu ----
  useEffect(() => {
    if (!pendingJump || !paper || pendingJump.paperId !== paper.id) return;
    setHighlighted(pendingJump.selectedText);
    const timer = setTimeout(() => {
      const ok = jumpToSource(readerRef.current, pendingJump.quote, pendingJump.paragraphIndex) ||
        jumpToSource(readerRef.current, pendingJump.selectedText, pendingJump.paragraphIndex);
      if (!ok) onToast(s.explain.sourceMissing, "warn");
      onJumpDone();
    }, 450);
    return () => clearTimeout(timer);
  }, [pendingJump, paper, onJumpDone, onToast, s.explain.sourceMissing]);

  const handleJump = () => {
    const ctx = help.context;
    if (!ctx) return;
    if (viewMode === "pdf") setViewMode("reader");
    const quote = help.current.meta?.quote || ctx.selectedText;
    requestAnimationFrame(() => {
      if (!jumpToSource(readerRef.current, quote, ctx.paragraphIndex) && !jumpToSource(readerRef.current, ctx.selectedText, ctx.paragraphIndex)) {
        onToast(s.explain.sourceMissing, "warn");
      }
    });
  };

  const handleSave = () => {
    const ctx = help.context;
    if (!ctx || !paper || rightTab === "history") return;
    const state = help.states[rightTab];
    onSave({
      paperId: paper.id,
      paperTitle: paper.title,
      topicKey: topic?.key || "",
      keywordId: selectedKeyword?.id || "",
      keywordLabel: selectedKeyword?.getLabel("vi") || "",
      keywordLabelJa: selectedKeyword?.getLabel("ja") || "",
      selectedText: ctx.selectedText,
      quote: state.meta?.quote || ctx.selectedText,
      section: state.meta?.source.section || ctx.section,
      paragraphIndex: state.meta?.source.paragraphIndex || ctx.paragraphIndex,
      mode: rightTab,
      explanation: state.text,
      lang,
    });
  };

  const pdfSrc = paper ? LOCAL_PDF[paper.id] || (paper.pdfUrl.startsWith("/api/papers/uploaded/") ? paper.pdfUrl : "") : "";
  const savedCurrent = paper && help.context ? isSaved(history, paper.id, help.context.selectedText) : false;
  const paperCount = items.reduce((n, item) => n + item.papers.length, 0);

  return (
    <div className="h-full flex overflow-hidden">
      {/* ============ CỘT TRÁI: từ khóa + bài báo đề xuất ============ */}
      {leftOpen && (
        <aside className="w-[300px] xl:w-[320px] shrink-0 border-r border-slate-200 bg-slate-50 flex flex-col overflow-hidden" aria-label={s.workspace.keywords}>
          <div className="h-11 px-3 flex items-center justify-between border-b border-slate-200 bg-white shrink-0">
            <span className="text-[11px] font-mono uppercase tracking-wider font-semibold text-slate-600">{s.workspace.keywords}</span>
            <button type="button" onClick={() => togglePanel("left")} className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100" title={s.workspace.hideLeft}>
              <IconPanelLeft size={15} />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {topic ? (
              <>
                <FilterBar filters={filters} onChange={onFiltersChange} s={s} compact summary={fmt(s.filter.showing, { k: items.length, p: paperCount })} />
                {items.length === 0 ? (
                  <div className="text-center border border-dashed border-slate-300 rounded-xl p-4">
                    <p className="text-xs font-medium text-slate-700">{s.map.emptyTitle}</p>
                    <button type="button" onClick={() => onFiltersChange(DEFAULT_FILTERS)} className="mt-2 text-[11px] underline text-slate-700">
                      {s.map.clearFilter}
                    </button>
                  </div>
                ) : (
                  <ul className="space-y-2" role="tree">
                    {items.map((item) => {
                      const open = item.node.id === selectedKeyword?.id;
                      const palette = BRANCH_PALETTE[item.colorIndex % BRANCH_PALETTE.length];
                      return (
                        <li key={item.node.id} role="treeitem" aria-expanded={open}>
                          <button
                            type="button"
                            onClick={() => onSelectKeyword(item.node)}
                            className={`w-full text-left bg-white border ${palette.accent} border-l-4 rounded-lg px-2.5 py-2 transition ${
                              open ? "border-slate-900 shadow-sm" : "border-slate-200 hover:border-slate-400"
                            }`}
                            title={item.node.labelEn}
                          >
                            <div className="flex items-center gap-1.5">
                              {open ? <IconMinus size={11} className="text-slate-500 shrink-0" /> : <IconPlus size={11} className="text-slate-500 shrink-0" />}
                              <span className="text-[12px] font-semibold text-slate-900 truncate flex-1">{item.node.labelEn}</span>
                              <span className="text-[10px] font-mono text-slate-500 shrink-0">{item.node.relevanceScore}%</span>
                            </div>
                            <p className="text-[10px] text-slate-500 truncate pl-4">
                              {item.node.getLabel(lang)} · {item.papers.length} {lang === "ja" ? "本" : "bài"}
                            </p>
                          </button>
                          {open && (
                            <div className="mt-2 ml-2 pl-2 border-l-2 border-slate-200 space-y-2">
                              <button
                                type="button"
                                onClick={() => setShowTerm((v) => !v)}
                                className="flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider font-semibold text-slate-500 hover:text-slate-900"
                                aria-expanded={showTerm}
                              >
                                <IconChevronRight size={11} className={`transition-transform ${showTerm ? "rotate-90" : ""}`} />
                                {s.term.title}
                              </button>
                              {showTerm && <TermCard keyword={item.node} lang={lang} s={s} compact />}
                              <PaperList
                                keyword={item.node}
                                papers={item.papers}
                                activePaperId={paper?.id}
                                loadingPaperId={loadingPaperId}
                                lang={lang}
                                s={s}
                                onRead={(p) => onReadPaper(p, item.node)}
                                compact
                              />
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </>
            ) : (
              <p className="text-[11px] text-slate-500 p-2">{s.nav.requireTopic}</p>
            )}
          </div>
        </aside>
      )}

      {/* ============ CỘT GIỮA: trình đọc ============ */}
      <section className="flex-1 min-w-0 flex flex-col overflow-hidden bg-slate-100/70">
        <div className="h-11 bg-white border-b border-slate-200 px-3 flex items-center gap-2 shrink-0 text-xs">
          {!leftOpen && (
            <button type="button" onClick={() => togglePanel("left")} className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100" title={s.workspace.showLeft}>
              <IconPanelLeft size={15} />
            </button>
          )}
          <IconBookOpen size={14} className="text-slate-400 shrink-0" />
          <span className="font-medium text-slate-800 truncate flex-1" title={paper?.title}>
            {paper ? paper.title : s.workspace.noPaper}
          </span>
          {pdfSrc && (
            <div className="inline-flex p-0.5 bg-slate-100 border border-slate-200 rounded-md shrink-0">
              {(["reader", "pdf"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  className={`px-2 py-0.5 text-[11px] rounded transition flex items-center gap-1 ${viewMode === mode ? "bg-white text-slate-900 shadow-sm font-semibold" : "text-slate-600"}`}
                >
                  {mode === "reader" ? <IconBookOpen size={11} /> : <IconDocument size={11} />}
                  {mode === "reader" ? (lang === "ja" ? "読解ビュー" : "Bố cục đọc") : lang === "ja" ? "原本PDF" : "PDF gốc"}
                </button>
              ))}
            </div>
          )}
          {!rightOpen && (
            <button type="button" onClick={() => togglePanel("right")} className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100" title={s.workspace.showRight}>
              <IconPanelRight size={15} />
            </button>
          )}
        </div>

        <div
          ref={readerRef}
          {...{ [READER_ROOT_ATTR]: "" }}
          onMouseUp={handleMouseUp}
          onScroll={() => toolbar && setToolbar(null)}
          className="flex-1 overflow-y-auto relative p-3 md:p-5"
        >
          {!paper && !loadingPaperId && (
            <div className="h-full flex flex-col items-center justify-center text-center text-slate-500">
              <IconBookOpen size={28} className="text-slate-300 mb-2" />
              <p className="text-sm">{s.workspace.noPaper}</p>
            </div>
          )}
          {loadingPaperId && (
            <div className="max-w-3xl mx-auto bg-white rounded border border-slate-200 p-10 space-y-3" aria-busy="true">
              <p className="text-xs text-slate-500">{s.workspace.loadingPaper}</p>
              <div className="skeleton h-6 w-3/4" />
              <div className="skeleton h-3 w-1/2" />
              {Array.from({ length: 10 }).map((_, i) => (
                <div key={i} className="skeleton h-3" style={{ width: `${70 + ((i * 37) % 30)}%` }} />
              ))}
            </div>
          )}
          {paper && !loadingPaperId && viewMode === "pdf" && pdfSrc && (
            <iframe src={`${pdfSrc}#toolbar=1&navpanes=0`} className="w-full h-full min-h-[600px] border-0 rounded bg-white" title={paper.title} />
          )}
          {paper && !loadingPaperId && viewMode === "reader" && (
            <div className="max-w-5xl mx-auto shadow-sm border border-slate-200 rounded bg-white">
              {paper.id === "paper-pest-rtdetr-2025" ? (
                <JournalPaperViewer paper={paper} highlightedText={highlighted} renderHighlightedParagraph={renderHighlightedParagraph} language={lang} onSelectTerm={handleSelectTerm} />
              ) : paper.id === "paper-rtdetr-cvpr-2023" ? (
                <RTDetrPaperViewer paper={paper} highlightedText={highlighted} renderHighlightedParagraph={renderHighlightedParagraph} language={lang} onSelectTerm={handleSelectTerm} />
              ) : paper.id === "paper-ip102-cvpr-2019" ? (
                <IP102PaperViewer paper={paper} highlightedText={highlighted} renderHighlightedParagraph={renderHighlightedParagraph} language={lang} onSelectTerm={handleSelectTerm} />
              ) : paper.paragraphRecords.length > 0 ? (
                <GenericPaperReader paper={paper} highlightedText={highlighted} renderHighlightedParagraph={renderHighlightedParagraph} lang={lang} s={s} />
              ) : (
                <SimpleParagraphReader paper={paper} highlighted={highlighted} lang={lang} onSelectTerm={handleSelectTerm} />
              )}
            </div>
          )}

          {/* Nút nổi khi bôi đen */}
          {toolbar && (
            <div
              className="absolute z-30 -translate-x-1/2 animate-fade-in"
              style={{ top: toolbar.top, left: toolbar.left }}
              onMouseDown={(e) => e.preventDefault()}
              onMouseUp={(e) => e.stopPropagation()}
            >
              {toolbar.error ? (
                <div className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-600 text-white text-[11px] shadow-lg max-w-xs">
                  <IconAlert size={13} />
                  {toolbar.error}
                </div>
              ) : (
                <div className="flex items-center gap-0.5 p-1 rounded-lg bg-slate-900 text-white shadow-lg">
                  <button type="button" onClick={() => toolbar.context && startHelp(toolbar.context, "explain")} className="flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded-md hover:bg-white/10">
                    <IconHighlight size={12} />
                    {s.selection.explain}
                  </button>
                  <span className="w-px h-4 bg-white/20" />
                  <button type="button" onClick={() => toolbar.context && startHelp(toolbar.context, "translate")} className="flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded-md hover:bg-white/10">
                    <IconTranslate size={12} />
                    {s.selection.translate}
                  </button>
                </div>
              )}
              <span
                className={`absolute left-1/2 -translate-x-1/2 w-2 h-2 rotate-45 ${toolbar.error ? "bg-rose-600" : "bg-slate-900"} ${toolbar.below ? "-top-1" : "-bottom-1"}`}
              />
            </div>
          )}
        </div>
      </section>

      {/* ============ CỘT PHẢI: giải thích / dịch / lịch sử ============ */}
      {rightOpen && (
        <aside className="w-[380px] xl:w-[420px] shrink-0 border-l border-slate-200 bg-slate-50 flex flex-col overflow-hidden">
          <div className="h-11 px-2 flex items-center gap-1 border-b border-slate-200 bg-white shrink-0">
            {([
              { id: "explain", label: s.workspace.tabExplain, icon: <IconHighlight size={13} /> },
              { id: "translate", label: s.workspace.tabTranslate, icon: <IconTranslate size={13} /> },
              { id: "history", label: `${s.workspace.tabHistory} (${history.length})`, icon: <IconArchive size={13} /> },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setRightTab(tab.id);
                  if (tab.id !== "history") help.switchMode(tab.id);
                }}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 text-[11px] font-medium rounded-md transition ${
                  rightTab === tab.id ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
                }`}
                aria-pressed={rightTab === tab.id}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
            <button type="button" onClick={() => togglePanel("right")} className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100" title={s.workspace.hideRight}>
              <IconPanelRight size={15} />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto">
            {rightTab === "history" ? (
              <HistoryPanel
                key={paper?.id || "all"}
                items={history}
                lang={lang}
                s={s}
                onOpen={onOpenHistory}
                onDelete={onDeleteHistory}
                onUpdateNote={onUpdateNote}
                defaultPaperId={paper && history.some((item) => item.paperId === paper.id) ? paper.id : ""}
                dense
              />
            ) : (
              <ExplainPanel
                mode={rightTab}
                state={help.states[rightTab]}
                context={help.context}
                s={s}
                lang={lang}
                saved={savedCurrent}
                onAsk={help.ask}
                onRetry={help.retry}
                onSave={handleSave}
                onJump={handleJump}
              />
            )}
          </div>
        </aside>
      )}
    </div>
  );
};

/** Bài báo chỉ có danh sách đoạn văn (chủ đề sâu bệnh, tài liệu tải lên). */
const SimpleParagraphReader: React.FC<{ paper: AcademicPaper; highlighted: string; lang: "vi" | "ja"; onSelectTerm: (term: string) => void }> = ({
  paper,
  highlighted,
  lang,
  onSelectTerm,
}) => {
  const terms = Object.keys(paper.getDictionary(lang)).slice(0, 14);
  return (
    <div className="px-8 py-10 max-w-3xl mx-auto space-y-5 paper-body">
      <header data-no-count className="font-sans border-b border-slate-200 pb-4">
        <div className="text-[11px] font-mono text-slate-500 mb-1.5">
          {paper.getRanking(lang)} · {paper.venue} ({paper.year})
        </div>
        <h1 className="text-xl md:text-2xl font-bold text-slate-900 leading-snug">{paper.title}</h1>
        <p className="text-xs text-slate-600 mt-2">{paper.authors}</p>
      </header>
      {terms.length > 0 && (
        <div className="font-sans p-3 bg-slate-50 border border-slate-200 rounded text-xs text-slate-600 flex flex-wrap gap-1.5">
          {terms.map((term) => (
            <button key={term} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => onSelectTerm(term)} className="academic-highlight text-xs font-medium text-slate-900">
              {term}
            </button>
          ))}
        </div>
      )}
      <article className="space-y-4 text-justify">
        {paper.paragraphs.map((text, index) =>
          /^(\d+(\.\d+)*\.?\s+[A-Z]|Abstract$|Introduction$|Conclusion$)/.test(text.trim()) && text.length < 110 ? (
            <h2 key={index} className="font-sans text-base font-bold text-slate-900 pt-3">
              {renderHighlightedParagraph(text, highlighted)}
            </h2>
          ) : (
            <p key={index} className="leading-relaxed">
              {renderHighlightedParagraph(text, highlighted)}
            </p>
          )
        )}
      </article>
    </div>
  );
};
