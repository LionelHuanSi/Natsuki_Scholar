"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  IconAlert,
  IconArchive,
  IconArrowLeft,
  IconBookOpen,
  IconHighlight,
  IconJump,
  IconPanelRight,
  IconTranslate,
  IconUpload,
} from "@/components/Icons";
import {
  captureSelectionHighlight,
  PdfFaithfulReader,
  type PdfFaithfulReaderHandle,
  type PdfSavedHighlight,
} from "@/components/app/PdfFaithfulReader";
import { ExplainPanel } from "@/components/app/ExplainPanel";
import { HistoryPanel } from "@/components/app/HistoryPanel";
import { OverflowMenu } from "@/components/app/OverflowMenu";
import type { AcademicPaper } from "@/models/AcademicPaper";
import {
  extractSelectionContext,
  READER_ROOT_ATTR,
  type SelectionContext,
} from "@/services/SelectionContextService";
import { isSaved } from "@/services/HistoryStore";
import { useContextualHelp, type HelpMode } from "@/lib/useContextualHelp";
import { captureAnchor, restoreAnchor, type ScrollAnchor } from "@/lib/readerDom";
import { SELECTION_MAX_CHARS, SELECTION_MIN_CHARS, type SavedExplanationRecord } from "@/lib/dataSchema";
import { fmt, type UiStrings } from "@/i18n/ui";

export interface PendingJump {
  paperId: string;
  quote: string;
  selectedText: string;
  paragraphIndex: number;
  record?: SavedExplanationRecord;
}

export type SaveDraft = Omit<SavedExplanationRecord, "id" | "createdAt" | "updatedAt" | "note">;

interface WorkspaceScreenProps {
  topicKey: string;
  keywordId: string;
  keywordLabel: string;
  keywordLabelJa: string;
  paper: AcademicPaper | null;
  loadingPaperId: string | null;
  onBackToMap: () => void;
  onUpload?: (file: File) => void;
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
  highlight: PdfSavedHighlight[];
  error: string | null;
}

/**
 * Màn hình 4 — Không gian đọc tối giản CHỈ dùng PDF gốc + Giải thích ngữ cảnh / Dịch:
 * - Không còn cột/drawer Từ khóa, bộ lọc hay chế độ HTML rối mắt.
 * - Muốn đọc bài khác, người dùng bấm "← Bản đồ từ khóa".
 * - Chụp trực tiếp tọa độ Range khi bôi đen để tô vàng TRỌN ĐOẠN chính xác tuyệt đối.
 */
export const WorkspaceScreen: React.FC<WorkspaceScreenProps> = ({
  topicKey,
  keywordId,
  keywordLabel,
  keywordLabelJa,
  paper,
  loadingPaperId,
  onBackToMap,
  onUpload,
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
  const [rightOpen, setRightOpen] = useState(true);
  const [rightTab, setRightTab] = useState<HelpMode | "history">("explain");
  const [highlighted, setHighlighted] = useState("");
  const [savedHighlight, setSavedHighlight] = useState<PdfSavedHighlight[]>([]);
  const [pdfReady, setPdfReady] = useState(false);
  const [toolbar, setToolbar] = useState<ToolbarState | null>(null);
  const readerRef = useRef<HTMLDivElement>(null);
  const pdfReaderRef = useRef<PdfFaithfulReaderHandle | null>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const anchorRef = useRef<ScrollAnchor | null>(null);
  const selectionTimer = useRef<ReturnType<typeof setTimeout>>();

  const help = useContextualHelp(paper, lang);

  const pdfSrc = paper
    ? LOCAL_PDF[paper.id] ||
      (paper.pdfUrl.startsWith("/papers/") || paper.pdfUrl.startsWith("/api/papers/uploaded/") ? paper.pdfUrl : "")
    : "";

  useEffect(() => {
    setHighlighted("");
    setSavedHighlight([]);
    setPdfReady(false);
    setToolbar(null);
    readerRef.current?.scrollTo({ top: 0 });
  }, [paper?.id]);

  const toggleRight = () => {
    anchorRef.current = captureAnchor(readerRef.current);
    setRightOpen((v) => !v);
  };
  useLayoutEffect(() => {
    restoreAnchor(readerRef.current, anchorRef.current);
    anchorRef.current = null;
  }, [rightOpen]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setToolbar(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Xóa ngay highlight cũ khi người dùng bắt đầu kéo/chọn vùng mới trên PDF để không bị chồng 2 vùng vàng
  const handleReaderMouseDown = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement | null;
    if (!target || target.closest("[data-selection-toolbar]") || target.closest("[data-no-count]")) return;
    if (target.closest("[data-pdf-page]")) {
      setToolbar(null);
      if (highlighted || savedHighlight.length > 0) {
        setHighlighted("");
        setSavedHighlight([]);
      }
    }
  };

  const handleMouseUp = () => {
    clearTimeout(selectionTimer.current);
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
        left: Math.min(Math.max(rect.left - box.left + rect.width / 2, 130), Math.max(130, box.width - 130)),
        below: nearTop,
      };
      if (raw.length < SELECTION_MIN_CHARS) {
        setToolbar(null);
        return;
      }
      if (raw.length > SELECTION_MAX_CHARS) {
        setToolbar({
          ...position,
          context: null,
          highlight: [],
          error: fmt(s.selection.tooLong, { n: raw.length.toLocaleString() }),
        });
        return;
      }
      // Chụp toàn bộ bounding rects của live Range NGAY TẠI ĐÂY trước khi nút nổi làm mất focus
      const capturedRects = captureSelectionHighlight(root);
      const context = extractSelectionContext(paper.paragraphs, SELECTION_MAX_CHARS, paper.paragraphRecords);
      setToolbar(context ? { ...position, context, highlight: capturedRects, error: null } : null);
    }, 140);
  };

  const startHelp = useCallback(
    (context: SelectionContext, mode: HelpMode, pendingHighlight: PdfSavedHighlight[] = []) => {
      const liveRects = pendingHighlight.length > 0 ? pendingHighlight : captureSelectionHighlight(readerRef.current);
      setHighlighted(context.selectedText);
      setSavedHighlight(liveRects);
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

  const jumpAnywhere = useCallback(
    async (quote: string, selectedText: string, paragraphIndex: number): Promise<boolean> => {
      if (!pdfSrc || !pdfReaderRef.current) return false;
      return (
        (await pdfReaderRef.current.jumpToQuote(quote, paragraphIndex)) ||
        (await pdfReaderRef.current.jumpToQuote(selectedText, paragraphIndex))
      );
    },
    [pdfSrc]
  );

  // Khôi phục nội dung panel phải ngay khi mở lại từ Lịch sử
  useEffect(() => {
    if (!pendingJump || !paper || pendingJump.paperId !== paper.id) return;
    const savedRec = pendingJump.record;
    const savedBoxes = savedRec?.highlights && savedRec.highlights.length > 0 ? savedRec.highlights : [];
    setHighlighted(pendingJump.selectedText);
    setSavedHighlight(savedBoxes);
    if (!savedRec) return;

    setRightOpen(true);
    setRightTab(savedRec.mode);
    const restoredCtx: SelectionContext = {
      selectedText: savedRec.selectedText,
      paragraph: savedRec.quote || savedRec.selectedText,
      paragraphId: `hist-${savedRec.id}`,
      section: savedRec.section || "",
      prevParagraph: "",
      nextParagraph: "",
      paragraphIndex: savedRec.paragraphIndex || 1,
    };
    const restoreFn = help.restore;
    const restoreTimer = setTimeout(() => {
      restoreFn(restoredCtx, savedRec.mode, savedRec.explanation, {
        quote: savedRec.quote || savedRec.selectedText,
        quality: savedRec.mode === "translate" ? "tm" : "explain",
        source: {
          section: savedRec.section || "",
          paragraphIndex: savedRec.paragraphIndex || 1,
          paragraphId: restoredCtx.paragraphId,
        },
      });
    }, 40);
    return () => clearTimeout(restoreTimer);
  }, [pendingJump, paper, help.restore]);

  // Chỉ cuộn & tô vàng khi PDF đã tải xong hoàn toàn (không dùng timeout cứng 650ms nữa)
  useEffect(() => {
    if (!pendingJump || !paper || pendingJump.paperId !== paper.id || !pdfReady) return;
    const savedBoxes = pendingJump.record?.highlights;
    if (savedBoxes && savedBoxes.length > 0) {
      pdfReaderRef.current?.scrollToPage(savedBoxes[0].pageNumber);
      onJumpDone();
      return;
    }
    let cancelled = false;
    void jumpAnywhere(pendingJump.quote, pendingJump.selectedText, pendingJump.paragraphIndex).then((ok) => {
      if (cancelled) return;
      if (!ok) onToast(s.explain.sourceMissing, "warn");
      onJumpDone();
    });
    return () => {
      cancelled = true;
    };
  }, [pendingJump, paper, pdfReady, jumpAnywhere, onJumpDone, onToast, s.explain.sourceMissing]);

  const handleJump = () => {
    const ctx = help.context;
    if (!ctx) return;
    if (savedHighlight.length > 0) {
      pdfReaderRef.current?.scrollToPage(savedHighlight[0].pageNumber);
      return;
    }
    const quote = help.current.meta?.quote || ctx.selectedText;
    void jumpAnywhere(quote, ctx.selectedText, ctx.paragraphIndex).then((ok) => {
      if (!ok) onToast(s.explain.sourceMissing, "warn");
    });
  };

  const handleSave = () => {
    const ctx = help.context;
    if (!ctx || !paper || rightTab === "history") return;
    const state = help.states[rightTab];
    onSave({
      paperId: paper.id,
      paperTitle: paper.title,
      topicKey,
      keywordId,
      keywordLabel,
      keywordLabelJa,
      selectedText: ctx.selectedText,
      quote: ctx.selectedText,
      section: state.meta?.source.section || ctx.section,
      paragraphIndex: state.meta?.source.paragraphIndex || ctx.paragraphIndex,
      mode: rightTab,
      explanation: state.text,
      lang,
      ...(savedHighlight.length > 0 ? { highlights: savedHighlight } : {}),
    });
  };

  const savedCurrent = paper && help.context ? isSaved(history, paper.id, help.context.selectedText) : false;
  const paperHistoryCount = paper ? history.filter((item) => item.paperId === paper.id).length : history.length;

  return (
    <div className="h-full flex overflow-hidden relative">
      {onUpload && (
        <input
          ref={uploadInputRef}
          type="file"
          accept=".pdf"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onUpload(file);
            e.target.value = "";
          }}
        />
      )}

      {/* ============ CỘT TRÁI (CHÍNH): CHỈ TRÌNH ĐỌC PDF GỐC ============ */}
      <section className="flex-1 min-w-0 flex flex-col overflow-hidden bg-slate-100/80">
        <div className="h-11 bg-white border-b border-slate-200 px-3 flex items-center gap-2.5 shrink-0 text-xs">
          <button
            type="button"
            onClick={onBackToMap}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-slate-700 hover:text-slate-900 hover:border-slate-400 shrink-0 transition"
          >
            <IconArrowLeft size={13} />
            <span className="hidden sm:inline font-medium">{s.workspace.backToMap}</span>
          </button>

          <span className="h-4 w-px bg-slate-200 shrink-0" />

          <span className="font-medium text-slate-800 truncate flex-1" title={paper?.title}>
            {paper ? paper.title : s.workspace.noPaper}
          </span>

          <OverflowMenu label={s.workspace.moreActions} widthClass="w-56" buttonClassName="p-1.5">
            {(close) => (
              <div className="py-1 text-xs">
                {pdfSrc && (
                  <a
                    href={pdfSrc}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={close}
                    className="w-full px-3.5 py-2 flex items-center gap-2.5 text-slate-700 hover:bg-slate-50"
                  >
                    <IconJump size={14} className="text-slate-500" />
                    <span>{s.workspace.openExternalPdf}</span>
                  </a>
                )}

                {paper?.sourceUrl && paper.sourceUrl.startsWith("http") && (
                  <a
                    href={paper.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={close}
                    className="w-full px-3.5 py-2 flex items-center gap-2.5 text-slate-700 hover:bg-slate-50"
                  >
                    <IconJump size={14} className="text-slate-500" />
                    <span>{s.workspace.openSource}</span>
                  </a>
                )}

                {onUpload && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      close();
                      uploadInputRef.current?.click();
                    }}
                    className="w-full px-3.5 py-2 flex items-center gap-2.5 text-slate-700 hover:bg-slate-50"
                  >
                    <IconUpload size={14} className="text-slate-500" />
                    <span>{s.workspace.uploadOwnPdf}</span>
                  </button>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setRightOpen(true);
                    setRightTab("history");
                    close();
                  }}
                  className="w-full px-3.5 py-2 flex items-center justify-between gap-2 text-slate-700 hover:bg-slate-50"
                >
                  <span className="flex items-center gap-2.5">
                    <IconArchive size={14} className="text-slate-500" />
                    <span>{s.workspace.historyForPaper}</span>
                  </span>
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                    {paperHistoryCount}
                  </span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    toggleRight();
                    close();
                  }}
                  className="w-full px-3.5 py-2 flex items-center gap-2.5 text-slate-700 hover:bg-slate-50"
                >
                  <IconPanelRight size={14} className="text-slate-500" />
                  <span>{rightOpen ? s.workspace.hideRight : s.workspace.showRight}</span>
                </button>
              </div>
            )}
          </OverflowMenu>

          {!rightOpen && (
            <button
              type="button"
              onClick={toggleRight}
              className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 shrink-0"
              title={s.workspace.showRight}
              aria-label={s.workspace.showRight}
            >
              <IconPanelRight size={14} />
            </button>
          )}
        </div>

        <div
          ref={readerRef}
          {...{ [READER_ROOT_ATTR]: "" }}
          onMouseDown={handleReaderMouseDown}
          onMouseUp={handleMouseUp}
          onScroll={() => toolbar && setToolbar(null)}
          className="flex-1 overflow-y-auto relative p-3 md:p-5"
        >
          {!paper && !loadingPaperId && (
            <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 px-6">
              <IconBookOpen size={30} className="text-slate-300 mb-3" />
              <p className="text-sm font-medium text-slate-700">{s.workspace.noPaper}</p>
              <button
                type="button"
                onClick={onBackToMap}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition"
              >
                <IconArrowLeft size={13} />
                <span>{s.workspace.backToMap}</span>
              </button>
            </div>
          )}

          {loadingPaperId && (
            <div className="max-w-3xl mx-auto bg-white rounded-lg border border-slate-200 p-10 space-y-3" aria-busy="true">
              <p className="text-xs text-slate-500">{s.workspace.loadingPaper}</p>
              <div className="skeleton h-6 w-3/4" />
              <div className="skeleton h-3 w-1/2" />
              {Array.from({ length: 10 }).map((_, i) => (
                <div key={i} className="skeleton h-3" style={{ width: `${70 + ((i * 37) % 30)}%` }} />
              ))}
            </div>
          )}

          {paper && !loadingPaperId && pdfSrc && (
            <PdfFaithfulReader
              ref={pdfReaderRef}
              pdfUrl={pdfSrc}
              title={paper.title}
              highlightedText={highlighted}
              savedHighlight={savedHighlight}
              scrollContainerRef={readerRef}
              s={s}
              onReady={setPdfReady}
            />
          )}

          {paper && !loadingPaperId && !pdfSrc && (
            <div className="max-w-xl mx-auto my-8 p-6 bg-amber-50 border border-amber-200 rounded-xl text-center space-y-2">
              <IconAlert size={20} className="mx-auto text-amber-700" />
              <p className="text-xs font-medium text-amber-900">{s.workspace.pdfFallback}</p>
            </div>
          )}

          {/* Nút nổi khi bôi đen */}
          {toolbar && (
            <div
              data-selection-toolbar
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
                <div className="flex items-center gap-0.5 p-1 rounded-xl bg-slate-900 text-white shadow-xl border border-slate-700/80">
                  <button
                    type="button"
                    onClick={() => toolbar.context && startHelp(toolbar.context, "explain", toolbar.highlight)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-[11.5px] font-medium rounded-lg hover:bg-white/15 transition whitespace-nowrap"
                  >
                    <IconHighlight size={12} />
                    {s.selection.explain}
                  </button>
                  <span className="w-px h-4 bg-white/20" />
                  <button
                    type="button"
                    onClick={() => toolbar.context && startHelp(toolbar.context, "translate", toolbar.highlight)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-[11.5px] font-medium rounded-lg hover:bg-white/15 transition whitespace-nowrap"
                  >
                    <IconTranslate size={12} />
                    {s.selection.translate}
                  </button>
                </div>
              )}
              <span
                className={`absolute left-1/2 -translate-x-1/2 w-2 h-2 rotate-45 ${
                  toolbar.error ? "bg-rose-600" : "bg-slate-900"
                } ${toolbar.below ? "-top-1" : "-bottom-1"}`}
              />
            </div>
          )}
        </div>
      </section>

      {/* ============ CỘT PHẢI: GIẢI THÍCH NGỮ CẢNH & DỊCH ============ */}
      {rightOpen && (
        <aside className="w-[380px] xl:w-[430px] shrink-0 border-l border-slate-200 bg-slate-50 flex flex-col overflow-hidden">
          <div className="h-11 px-2.5 flex items-center gap-1.5 border-b border-slate-200 bg-white shrink-0">
            {rightTab === "history" ? (
              <button
                type="button"
                onClick={() => setRightTab("explain")}
                className="flex-1 inline-flex items-center gap-1.5 px-2 py-1 text-xs font-medium text-slate-700 hover:text-slate-900"
              >
                <IconArrowLeft size={13} />
                <span>{s.workspace.tabExplain}</span>
              </button>
            ) : (
              <div className="flex-1 flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg border border-slate-200">
                {(
                  [
                    { id: "explain", label: s.workspace.tabExplain, icon: <IconHighlight size={13} /> },
                    { id: "translate", label: s.workspace.tabTranslate, icon: <IconTranslate size={13} /> },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setRightTab(tab.id);
                      help.switchMode(tab.id);
                    }}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-1 text-[11.5px] font-medium rounded-md transition ${
                      rightTab === tab.id ? "bg-slate-900 text-white shadow-sm font-semibold" : "text-slate-600 hover:text-slate-900"
                    }`}
                    aria-pressed={rightTab === tab.id}
                  >
                    {tab.icon}
                    {tab.label}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={toggleRight}
              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 shrink-0"
              title={s.workspace.hideRight}
              aria-label={s.workspace.hideRight}
            >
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
