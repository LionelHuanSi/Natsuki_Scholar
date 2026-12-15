"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { IconAlert, IconArrowLeft, IconCheck } from "@/components/Icons";
import { AppHeader, type ScreenId } from "@/components/app/AppHeader";
import { StartScreen, type AnalysisProgress } from "@/components/app/StartScreen";
import { KeywordMapScreen } from "@/components/app/KeywordMapScreen";
import { WorkspaceScreen, type PendingJump, type SaveDraft } from "@/components/app/WorkspaceScreen";
import { HistoryPanel } from "@/components/app/HistoryPanel";
import { LanguageProvider, useLanguage } from "@/i18n/LanguageContext";
import { ui } from "@/i18n/ui";
import type { AcademicPaper } from "@/models/AcademicPaper";
import type { KeywordNode } from "@/models/KeywordNode";
import type { ResearchTopicData } from "@/repositories/ResearchTopicRepository";
import type { SavedExplanationRecord } from "@/lib/dataSchema";
import { useTheme } from "@/lib/useTheme";
import { DEFAULT_FILTERS, filterTopic, type KeywordFilters } from "@/services/FilterService";
import { loadHistory, removeRecord, saveRecord, updateNote } from "@/services/HistoryStore";
import { analyzeResearchIdea, buildFullPaper, findPaperAnywhere, loadFullPaper, loadTopic } from "@/services/TopicClient";

const EMPTY_PROGRESS: AnalysisProgress = { steps: [], concepts: [], running: false, error: null, noMatch: null };

interface Toast {
  id: number;
  message: string;
  tone: "ok" | "warn";
}

function NatsukiScholarContent() {
  const { language: lang, setLanguage, t } = useLanguage();
  const s = ui[lang];
  const { theme, toggleTheme } = useTheme();

  const [screen, setScreen] = useState<ScreenId>("S1");
  const [ideaInput, setIdeaInput] = useState("");
  const [progress, setProgress] = useState<AnalysisProgress>(EMPTY_PROGRESS);
  const [topic, setTopic] = useState<ResearchTopicData | null>(null);
  const [filters, setFilters] = useState<KeywordFilters>(DEFAULT_FILTERS);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [selectedKeyword, setSelectedKeyword] = useState<KeywordNode | null>(null);
  const [paper, setPaper] = useState<AcademicPaper | null>(null);
  const [loadingPaperId, setLoadingPaperId] = useState<string | null>(null);
  const [history, setHistory] = useState<SavedExplanationRecord[]>([]);
  const [pendingJump, setPendingJump] = useState<PendingJump | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [uploading, setUploading] = useState(false);
  const analyzeAbort = useRef<AbortController | null>(null);
  const paperAbort = useRef<AbortController | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>();

  // Bộ lọc dùng chung cho bản đồ từ khóa, danh sách đề xuất và cột trái của workspace
  const items = useMemo(() => (topic ? filterTopic(topic, filters) : []), [topic, filters]);

  useEffect(() => setHistory(loadHistory()), []);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const showToast = useCallback((message: string, tone: "ok" | "warn" = "ok") => {
    clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), message, tone });
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const openTopic = useCallback((next: ResearchTopicData) => {
    setTopic(next);
    setFilters(DEFAULT_FILTERS);
    setCollapsed(new Set());
    const ranked = filterTopic(next, DEFAULT_FILTERS);
    setSelectedKeyword(ranked[0]?.node ?? next.keywords[0] ?? null);
  }, []);

  // ---------- S1: phân tích ý tưởng ----------
  const handleAnalyze = async (idea?: string) => {
    const raw = (idea ?? ideaInput).trim();
    if (raw.length < 3) {
      setProgress({ ...EMPTY_PROGRESS, error: t.toasts.minTopicInputError });
      return;
    }
    analyzeAbort.current?.abort();
    const controller = new AbortController();
    analyzeAbort.current = controller;
    setProgress({ ...EMPTY_PROGRESS, running: true });

    const outcome = await analyzeResearchIdea(
      raw,
      lang,
      {
        onStep: (label) => setProgress((prev) => ({ ...prev, steps: [...prev.steps, label] })),
        onConcepts: (concepts) => setProgress((prev) => ({ ...prev, concepts })),
      },
      controller.signal
    );
    if (controller.signal.aborted) return;

    if (outcome.status === "ok") {
      try {
        const next = await loadTopic(outcome.topicKey, controller.signal);
        openTopic(next);
        setProgress((prev) => ({ ...prev, running: false }));
        setScreen("S2");
        showToast(lang === "ja" ? "研究アイデアをキーワードツリーに分解しました" : "Đã phân giải ý tưởng thành bản đồ từ khóa học thuật");
      } catch (error) {
        setProgress((prev) => ({ ...prev, running: false, error: error instanceof Error ? error.message : String(error) }));
      }
    } else if (outcome.status === "no_match") {
      setProgress((prev) => ({ ...prev, running: false, noMatch: { message: outcome.message, suggestions: outcome.suggestions } }));
    } else {
      setProgress((prev) => ({ ...prev, running: false, error: outcome.message }));
    }
  };

  // ---------- Mở bài báo ----------
  const handleReadPaper = useCallback(
    async (card: AcademicPaper, keyword: KeywordNode | null) => {
      if (keyword) setSelectedKeyword(keyword);
      setScreen("S4");
      if (paper?.id === card.id) return;
      paperAbort.current?.abort();
      const controller = new AbortController();
      paperAbort.current = controller;
      setLoadingPaperId(card.id);
      try {
        const full = await loadFullPaper(card, controller.signal);
        if (!controller.signal.aborted) setPaper(full);
      } catch (error) {
        if (!controller.signal.aborted) showToast(error instanceof Error ? error.message : String(error), "warn");
      } finally {
        if (!controller.signal.aborted) setLoadingPaperId(null);
      }
    },
    [paper?.id, showToast]
  );

  const handleUpload = async (file: File) => {
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      showToast(lang === "ja" ? "PDFファイルのみ対応しています。" : "Hiện chỉ hỗ trợ tệp PDF có lớp văn bản.", "warn");
      return;
    }
    setUploading(true);
    try {
      const form = new FormData();
      form.set("file", file);
      const response = await fetch("/api/papers/process", { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Không xử lý được PDF.");
      setPaper(buildFullPaper(data));
      setScreen("S4");
      showToast(t.toasts.uploadedSuccess.replace("{fileName}", file.name));
    } catch (error) {
      showToast(error instanceof Error ? error.message : String(error), "warn");
    } finally {
      setUploading(false);
    }
  };

  // ---------- Lịch sử ----------
  const handleSave = (draft: SaveDraft) => {
    const result = saveRecord(history, draft);
    setHistory(result.list);
    if (result.status === "saved") showToast(s.explain.savedToast);
    else if (result.status === "duplicate") showToast(s.explain.duplicateToast, "warn");
  };

  const handleOpenHistory = async (item: SavedExplanationRecord) => {
    let card = findPaperAnywhere(item.paperId);
    let keyword: KeywordNode | null = null;
    try {
      if (item.topicKey && (!topic || topic.key !== item.topicKey)) {
        const next = await loadTopic(item.topicKey);
        openTopic(next);
        keyword = next.keywords.find((kw) => kw.id === item.keywordId) ?? null;
        card = card || next.keywords.flatMap((kw) => kw.papers).find((p) => p.id === item.paperId);
      } else if (topic) {
        keyword = topic.keywords.find((kw) => kw.id === item.keywordId) ?? null;
        card = card || topic.keywords.flatMap((kw) => kw.papers).find((p) => p.id === item.paperId);
      }
    } catch {
      // vẫn thử mở từ cache bên dưới
    }
    if (!card) {
      showToast(
        lang === "ja" ? "この論文はセッション外のアップロード文書のため再表示できません。" : "Không mở lại được: tài liệu tải lên không còn trong phiên làm việc.",
        "warn"
      );
      return;
    }
    setPendingJump({ paperId: item.paperId, quote: item.quote, selectedText: item.selectedText, paragraphIndex: item.paragraphIndex });
    void handleReadPaper(card, keyword);
  };

  const clearJump = useCallback(() => setPendingJump(null), []);

  const historyHandlers = {
    onDelete: (id: string) => {
      setHistory((list) => removeRecord(list, id));
      showToast(s.history.deletedToast);
    },
    onUpdateNote: (id: string, note: string) => {
      setHistory((list) => updateNote(list, id, note));
      showToast(s.history.noteSavedToast);
    },
  };

  return (
    <div className="flex flex-col h-screen w-screen bg-slate-50 text-slate-900 overflow-hidden">
      <AppHeader
        screen={screen}
        onNavigate={setScreen}
        hasTopic={Boolean(topic)}
        historyCount={history.length}
        lang={lang}
        onLang={setLanguage}
        theme={theme}
        onToggleTheme={toggleTheme}
        s={s}
      />

      {toast && (
        <div
          key={toast.id}
          className={`fixed bottom-5 right-5 z-50 text-xs px-4 py-2.5 rounded-lg shadow-lg flex items-center gap-2 animate-fade-in ${
            toast.tone === "warn" ? "bg-amber-50 text-amber-800 border border-amber-200" : "bg-slate-900 text-white"
          }`}
          role="status"
        >
          {toast.tone === "warn" ? <IconAlert size={14} /> : <IconCheck size={14} className="text-emerald-400" />}
          <span>{toast.message}</span>
        </div>
      )}

      <main className="flex-1 min-h-0 overflow-hidden">
        {screen === "S1" && (
          <StartScreen t={t} s={s} lang={lang} input={ideaInput} onInput={setIdeaInput} onAnalyze={handleAnalyze} progress={progress} onUpload={handleUpload} uploading={uploading} />
        )}

        {screen === "S2" && topic && (
          <KeywordMapScreen
            topic={topic}
            items={items}
            filters={filters}
            onFiltersChange={setFilters}
            collapsed={collapsed}
            onToggleCollapse={(id) =>
              setCollapsed((prev) => {
                const next = new Set(prev);
                if (next.has(id)) next.delete(id);
                else next.add(id);
                return next;
              })
            }
            onSetCollapsed={(ids) => setCollapsed(new Set(ids))}
            selectedKeyword={selectedKeyword}
            activePaperId={paper?.id}
            loadingPaperId={loadingPaperId}
            onSelectKeyword={setSelectedKeyword}
            onReadPaper={(card, keyword) => void handleReadPaper(card, keyword)}
            onBack={() => setScreen("S1")}
            onOpenWorkspace={() => setScreen("S4")}
            lang={lang}
            s={s}
          />
        )}

        {screen === "S4" && (
          <WorkspaceScreen
            topic={topic}
            items={items}
            filters={filters}
            onFiltersChange={setFilters}
            selectedKeyword={selectedKeyword}
            onSelectKeyword={setSelectedKeyword}
            paper={paper}
            loadingPaperId={loadingPaperId}
            onReadPaper={(card, keyword) => void handleReadPaper(card, keyword)}
            history={history}
            onSave={handleSave}
            onDeleteHistory={historyHandlers.onDelete}
            onUpdateNote={historyHandlers.onUpdateNote}
            onOpenHistory={(item) => void handleOpenHistory(item)}
            pendingJump={pendingJump}
            onJumpDone={clearJump}
            onToast={showToast}
            lang={lang}
            s={s}
          />
        )}

        {screen === "S6" && (
          <div className="h-full overflow-y-auto">
            <div className="max-w-4xl mx-auto px-6 py-8">
              <div className="flex items-center justify-between mb-6 pb-4 border-b border-slate-200">
                <button
                  type="button"
                  onClick={() => setScreen(paper ? "S4" : topic ? "S2" : "S1")}
                  className="inline-flex items-center gap-1.5 text-xs text-slate-600 hover:text-slate-900"
                >
                  <IconArrowLeft size={14} />
                  <span>{paper ? s.nav.workspace : topic ? s.nav.map : s.nav.start}</span>
                </button>
              </div>
              <h2 className="text-xl font-semibold text-slate-900">{s.history.title}</h2>
              <p className="text-xs text-slate-500 mt-1 mb-5">{s.history.desc}</p>
              <HistoryPanel items={history} lang={lang} s={s} onOpen={(item) => void handleOpenHistory(item)} {...historyHandlers} />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function NatsukiScholarApp() {
  return (
    <LanguageProvider>
      <NatsukiScholarContent />
    </LanguageProvider>
  );
}
