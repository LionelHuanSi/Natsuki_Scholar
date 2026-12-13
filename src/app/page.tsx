"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  NatsukiScholarLogo,
  IconSearch,
  IconTree,
  IconDocument,
  IconHighlight,
  IconArchive,
  IconBookOpen,
  IconArrowLeft,
  IconArrowRight,
  IconCheck,
  IconTrash,
  IconUpload,
  IconTranslate,
  IconSend,
} from "@/components/Icons";
import { ResearchWorkflowService } from "@/services/ResearchWorkflowService";
import { cleanModelOutput } from "@/lib/text";
import {
  buildContextFromText,
  extractSelectionContext,
  normalizeSelectionText,
  type SelectionContext,
} from "@/services/SelectionContextService";
import { ResearchTopicData } from "@/repositories/ResearchTopicRepository";
import { KeywordNode } from "@/models/KeywordNode";
import { AcademicPaper } from "@/models/AcademicPaper";
import { SavedExplanation } from "@/models/SavedExplanation";
import { InteractiveKeywordTree } from "@/components/InteractiveKeywordTree";
import { JournalPaperViewer } from "@/components/JournalPaperViewer";
import { RTDetrPaperViewer } from "@/components/RTDetrPaperViewer";
import { IP102PaperViewer } from "@/components/IP102PaperViewer";
import { LanguageProvider, useLanguage } from "@/i18n/LanguageContext";

export type ScreenId = "S1" | "S2" | "S3" | "S4" | "S6";

function hydrateTopic(dto: any): ResearchTopicData {
  const keywords = (dto.keywords || []).map((item: any) => new KeywordNode(
    item.id,
    item.labelEn,
    item.labelVi,
    item.level || item.labelVi,
    item.explanation || "",
    item.whyImportant || "",
    (item.papers || []).map((paper: any) => new AcademicPaper(
      paper.id, paper.title, paper.authors, paper.year, paper.venue,
      paper.relevance || "", paper.paragraphs || [], paper.dictionary || {}, paper.translations || {},
      paper.ranking || "arXiv preprint", paper.citations || 0, paper.keyFindings || [], paper.thesisValue || "",
      paper.relevanceJa || "", paper.keyFindingsJa || [], paper.dictionaryJa || {}, paper.translationsJa || {},
      paper.rankingJa || "", paper.sourceUrl || "", paper.pdfUrl || "", paper.abstract || "",
      paper.paragraphRecords || [], paper.figures || [], paper.tables || []
    )),
    item.selectionReason || "",
    item.academicContext || "",
    item.searchQuery || "",
    item.labelJa || "",
    item.explanationJa || "",
    item.selectionReasonJa || "",
    item.academicContextJa || "",
    item.levelJa || ""
  ));
  return {
    key: dto.key,
    title: dto.title,
    titleJa: dto.titleJa,
    subDomain: dto.subDomain,
    subDomainJa: dto.subDomainJa,
    keywords,
  };
}

function NatsukiScholarContent() {
  const { language, setLanguage, t } = useLanguage();
  const workflowService = useMemo(() => new ResearchWorkflowService(), []);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Điều hướng màn hình
  const [activeScreen, setActiveScreen] = useState<ScreenId>("S1");

  // State: Chủ đề và phân tích
  const [topicInput, setTopicInput] = useState<string>("");
  const [topicKey, setTopicKey] = useState<string>("pest-vision");
  const [searchError, setSearchError] = useState<string | null>(null);
  const [isAnalyzingTopic, setIsAnalyzingTopic] = useState<boolean>(false);
  const [s1Tab, setS1Tab] = useState<"idea" | "file">("idea");
  const [hasAnalyzedIdea, setHasAnalyzedIdea] = useState<boolean>(false);

  const currentTopic = useMemo(
    () => workflowService.getTopicByKey(topicKey),
    [workflowService, topicKey]
  );

  // State: Từ khóa & Bài báo đang chọn
  const [selectedKeyword, setSelectedKeyword] = useState<KeywordNode>(
    () => workflowService.getTopicByKey("pest-vision").keywords[0]
  );
  const [selectedPaper, setSelectedPaper] = useState<AcademicPaper>(
    () => workflowService.getTopicByKey("pest-vision").keywords[0].papers[0]
  );
  const hasOriginalPdf = Boolean(selectedPaper.pdfUrl) || [
    "paper-pest-rtdetr-2025",
    "paper-rtdetr-cvpr-2023",
    "paper-ip102-cvpr-2019",
  ].includes(selectedPaper.id);

  // State: Bôi đen, Dịch thuật & Giải thích ngữ cảnh
  const [highlightedText, setHighlightedText] = useState<string>("");
  const [explanationText, setExplanationText] = useState<string>("");
  const [translationText, setTranslationText] = useState<string>("");
  const [isTranslating, setIsTranslating] = useState<boolean>(false);
  const [translationNotice, setTranslationNotice] = useState<string | null>(null);
  const translationRequestId = useRef(0);
  const [explanationNotice, setExplanationNotice] = useState<string | null>(null);
  const [sidebarMode, setSidebarMode] = useState<"explain" | "translate">("explain");
  const [customPrompt, setCustomPrompt] = useState<string>("");
  const [isProcessingPrompt, setIsProcessingPrompt] = useState<boolean>(false);
  const [explanationStatus, setExplanationStatus] = useState<"idle" | "loading" | "done">("idle");
  const [translationStatus, setTranslationStatus] = useState<"idle" | "loading" | "done">("idle");
  const [readerViewMode, setReaderViewMode] = useState<"journal" | "pdf">("journal");
  const [isProcessingPaper, setIsProcessingPaper] = useState<boolean>(false);

  // Ngữ cảnh của lần bôi đen hiện tại + huỷ request cũ + cache kết quả phía client
  const selectionContextRef = useRef<SelectionContext | null>(null);
  const abortRef = useRef<Record<"explain" | "translate", AbortController | null>>({
    explain: null,
    translate: null,
  });

  const abortAllContextRequests = () => {
    abortRef.current.explain?.abort();
    abortRef.current.translate?.abort();
    abortRef.current.explain = null;
    abortRef.current.translate = null;
  };
  const clientCacheRef = useRef<Map<string, string>>(new Map());
  const customPromptRef = useRef<string>("");

  // State: Kho lưu trữ
  const [savedExplanations, setSavedExplanations] = useState<SavedExplanation[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    setSavedExplanations(workflowService.loadSavedExplanations());
  }, [workflowService]);

  // Đổi ngôn ngữ (VI/JA) ở header: dịch lại tab đang mở theo ngôn ngữ mới
  useEffect(() => {
    const context = selectionContextRef.current;
    if (!context) return;

    abortAllContextRequests();
    setExplanationText("");
    setTranslationText("");
    setExplanationStatus("idle");
    setTranslationStatus("idle");
    void runContextualHelp(sidebarMode, context, customPromptRef.current || undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language]);

  // Huỷ request đang chạy khi rời màn hình đọc
  useEffect(() => {
    return () => {
      abortRef.current.explain?.abort();
      abortRef.current.translate?.abort();
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  // Xử lý Phân giải chủ đề (S1 -> S2)
  const handleAnalyze = async () => {
    const defaultIdea = language === "ja"
      ? "AIによるリアルタイム物体検出について研究したい。"
      : "Tôi muốn tìm hiểu về phát hiện đối tượng theo thời gian thực bằng AI.";
    const raw = topicInput.trim() || defaultIdea;
    setSearchError(null);
    setIsAnalyzingTopic(true);
    try {
      const response = await fetch("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: raw }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || t.toasts.minTopicInputError);
      const topicData = hydrateTopic(data);
      if (!topicData.keywords.length) throw new Error("Không tìm thấy chủ đề con phù hợp.");
      workflowService.setTopic(topicData);
      setTopicInput(raw);
      setTopicKey(topicData.key);
      setSelectedKeyword(topicData.keywords[0]);
      setHasAnalyzedIdea(true);
      setActiveScreen("S2");
      showToast(language === "ja"
        ? "研究アイデアを体系的学術キーワードツリーに分解しました"
        : "Đã phân giải ý tưởng thành sơ đồ từ khóa học thuật");
    } catch (error) {
      setSearchError(error instanceof Error ? error.message : "Không thể phân tích chủ đề.");
    } finally {
      setIsAnalyzingTopic(false);
    }
  };

  // Tải lên bài báo tài liệu cá nhân (.pdf, .txt, .docx)
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".pdf")) {
      showToast("Hiện chỉ hỗ trợ xử lý PDF có thể chọn văn bản.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    try {
      showToast(language === "ja" ? "PDFを解析しています…" : "Đang trích xuất nội dung PDF…");
      const form = new FormData();
      form.set("file", file);
      const response = await fetch("/api/papers/process", { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Không xử lý được PDF.");
      const uploadTopic = hydrateTopic({ key: "upload", title: "", subDomain: "", keywords: [{
        id: "upload", labelEn: "Uploaded paper", labelVi: "Bài báo tải lên", labelJa: "アップロード論文", papers: [data],
      }] });
      setSelectedPaper(uploadTopic.keywords[0].papers[0]);
      setHighlightedText("");
      setExplanationText("");
      setTranslationText("");
      setExplanationNotice(null);
      setTranslationNotice(null);
      setActiveScreen("S4");
      showToast(t.toasts.uploadedSuccess.replace("{fileName}", file.name));
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Không xử lý được PDF.");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
    return;
  };


  const handleSelectKeyword = (node: KeywordNode) => {
    setSelectedKeyword(node);
    if (node.papers.length > 0) {
      setSelectedPaper(node.papers[0]);
    }
    setActiveScreen("S3");
  };

  // Chọn bài báo để đọc (S3 -> S4)
  const handleStartReading = async (paper: AcademicPaper) => {
    abortAllContextRequests();
    selectionContextRef.current = null;
    setSelectedPaper(paper);
    setHighlightedText("");
    setExplanationText("");
    setTranslationText("");
    setExplanationNotice(null);
    setExplanationStatus("idle");
    setTranslationStatus("idle");
    setReaderViewMode("journal");
    setActiveScreen("S4");
    const metadataOnly = paper.paragraphRecords.length === 1 &&
      paper.paragraphRecords[0].section === "Abstract" &&
      /^https:\/\/arxiv\.org\/pdf\//.test(paper.pdfUrl);
    if (!metadataOnly) return;

    setIsProcessingPaper(true);
    try {
      const response = await fetch("/api/papers/process", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paperId: paper.id }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Không tải hoặc trích xuất được PDF.");
      const processedTopic = hydrateTopic({ key: "processed", title: "", subDomain: "", keywords: [{
        id: "processed", labelEn: "Processed paper", labelVi: "Bài báo đã trích xuất", labelJa: "処理済み論文", papers: [data],
      }] });
      setSelectedPaper(processedTopic.keywords[0].papers[0]);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Không tải hoặc trích xuất được PDF.");
    } finally {
      setIsProcessingPaper(false);
    }
  };

  // Gọi LLM thật (có ngữ cảnh bài báo), cập nhật panel theo từng đoạn stream
  const runContextualHelp = async (
    mode: "explain" | "translate",
    context: SelectionContext,
    instruction?: string
  ) => {
    const cacheKey = [mode, language, context.paragraphId, context.selectedText, instruction ?? ""].join("|");

    const applyText = (text: string) => {
      if (mode === "translate") setTranslationText(text);
      else setExplanationText(text);
    };
    const setStatus = (status: "idle" | "loading" | "done") => {
      if (mode === "translate") setTranslationStatus(status);
      else setExplanationStatus(status);
    };

    const cached = clientCacheRef.current.get(cacheKey);
    if (cached) {
      applyText(cached);
      setStatus("done");
      return;
    }

    abortRef.current[mode]?.abort();
    const controller = new AbortController();
    abortRef.current[mode] = controller;

    setStatus("loading");
    let streamed = "";

    const outcome = await workflowService.requestContextualHelp(
      selectedPaper,
      {
        mode,
        selectedText: context.selectedText,
        paragraph: context.paragraph,
        paragraphId: context.paragraphId,
        section: context.section,
        prevParagraph: context.prevParagraph,
        nextParagraph: context.nextParagraph,
        customPrompt: instruction,
      },
      language,
      (chunk) => {
        if (controller.signal.aborted) return;
        streamed += chunk;
        applyText(streamed);
      },
      controller.signal
    );

    // Bỏ qua kết quả của request đã bị thay thế (selection mới, đổi tab, đổi ngôn ngữ...)
    if (controller.signal.aborted || outcome.status === "aborted" || abortRef.current[mode] !== controller) {
      return;
    }

    if (outcome.status === "ok") {
      const finalText = cleanModelOutput(outcome.text);
      clientCacheRef.current.set(cacheKey, finalText);
      applyText(finalText);
      setStatus("done");
      return;
    }

    if (outcome.status === "no-key") {
      // Chưa có API key: dùng bản dịch offline cũ để app vẫn hoạt động, kèm thông báo cấu hình
      const fallback = workflowService.explainHighlightedText(
        selectedPaper,
        context.selectedText,
        instruction,
        language
      );
      applyText(
        mode === "translate"
          ? fallback.translation || context.selectedText
          : fallback.explanation || ""
      );
      setStatus("done");
      setExplanationNotice(t.s4.noApiKeyNotice);
      return;
    }

    setStatus("idle");
    setExplanationNotice(outcome.message);
  };

  const startContextualHelp = (context: SelectionContext, instruction?: string) => {
    abortAllContextRequests();
    setExplanationNotice(null);
    setHighlightedText(context.selectedText);
    setExplanationText("");
    setTranslationText("");
    setExplanationStatus("idle");
    setTranslationStatus("idle");
    setCustomPrompt(instruction ?? "");
    customPromptRef.current = instruction ?? "";
    void runContextualHelp(sidebarMode, context, instruction);
  };

  // Bắt sự kiện bôi đen trong bài báo (chỉ kích hoạt khi có đoạn text thực sự, không xóa khi click chuột nhẹ)
  const handleTextSelection = () => {
    const context = extractSelectionContext(selectedPaper.paragraphs);
    if (!context) return;
    selectionContextRef.current = context;
    startContextualHelp(context);
  };

  // Giữ nguyên tên hàm cho các chip thuật ngữ trong viewer (onSelectTerm)
  const triggerExplanation = (text: string, customInstruction?: string) => {
    const clean = normalizeSelectionText(text);
    if (clean.length < 2) {
      setExplanationNotice(t.toasts.selectTextError);
      return;
    }

    const domSelection = normalizeSelectionText(window.getSelection()?.toString() ?? "");
    const domContext = selectionContextRef.current;
    const context =
      domSelection === clean && domContext?.selectedText === clean
        ? domContext
        : buildContextFromText(clean, selectedPaper.paragraphs);

    selectionContextRef.current = context;
    startContextualHelp(context, customInstruction);
  };

  // Chuyển tab Giải thích / Dịch thuật: tab còn lại được dịch bù khi cần
  const handleSwitchMode = (mode: "explain" | "translate") => {
    setSidebarMode(mode);
    const context = selectionContextRef.current;
    if (!context) return;

    const status = mode === "translate" ? translationStatus : explanationStatus;
    if (status === "idle") {
      void runContextualHelp(mode, context, customPromptRef.current || undefined);
    }
  };

  // Xử lý gửi yêu cầu giải thích tùy biến (Custom Prompt)
  const handleSendCustomPrompt = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!customPrompt.trim() || !highlightedText) return;

    const context =
      selectionContextRef.current ?? buildContextFromText(highlightedText, selectedPaper.paragraphs);
    selectionContextRef.current = context;
    setSidebarMode("explain");
    customPromptRef.current = customPrompt.trim();

    setIsProcessingPrompt(true);
    void runContextualHelp("explain", context, customPrompt.trim()).finally(() => {
      setIsProcessingPrompt(false);
      showToast(t.toasts.updatedExplanation);
    });
  };

  // Quick Action Prompts
  const handleQuickPrompt = (promptType: "deeper" | "example" | "summary") => {
    if (!highlightedText) return;
    let promptStr = "";
    if (promptType === "deeper") {
      promptStr =
        language === "ja"
          ? "原理をより詳細に解説"
          : "giải thích chi tiết rõ ràng hơn về nguyên lý";
    }
    if (promptType === "example") {
      promptStr =
        language === "ja"
          ? "具体的な応用例を提示"
          : "cho ví dụ thực tế minh họa cụ thể";
    }
    if (promptType === "summary") {
      promptStr = language === "ja" ? "1文で要約" : "tóm tắt ngắn gọn 1 câu";
    }

    setCustomPrompt(promptStr);
    customPromptRef.current = promptStr;
    setSidebarMode("explain");

    const context =
      selectionContextRef.current ?? buildContextFromText(highlightedText, selectedPaper.paragraphs);
    selectionContextRef.current = context;
    void runContextualHelp("explain", context, promptStr);
    showToast(t.toasts.appliedPrompt.replace("{prompt}", promptStr));
  };

  // Lưu trích dẫn vào Kho lưu trữ
  const handleSaveExplanation = () => {
    if (!highlightedText) return;
    const contentToSave = sidebarMode === "explain" ? explanationText : translationText;
    const updated = workflowService.saveExplanation(
      selectedPaper,
      selectedKeyword,
      highlightedText,
      contentToSave,
      savedExplanations,
      language
    );
    setSavedExplanations(updated);
    showToast(t.toasts.savedExplanationSuccess);
  };

  const handleDeleteSaved = (id: string) => {
    const updated = workflowService.deleteExplanation(id, savedExplanations);
    setSavedExplanations(updated);
    showToast(t.toasts.deletedExplanationSuccess);
  };

  // Giữ đánh dấu bôi đen trực quan bền vững trên bài báo cho đến khi bôi đen đoạn khác
  const renderHighlightedParagraph = (paragraph: string, target: string): React.ReactNode => {
    if (!target || !target.trim() || target.trim().length < 2) {
      return paragraph;
    }
    const cleanTarget = target.trim();
    const lowerPara = paragraph.toLowerCase();
    const lowerTarget = cleanTarget.toLowerCase();
    const index = lowerPara.indexOf(lowerTarget);
    if (index === -1) {
      return paragraph;
    }
    const before = paragraph.slice(0, index);
    const matched = paragraph.slice(index, index + cleanTarget.length);
    const after = paragraph.slice(index + cleanTarget.length);

    return (
      <>
        {before}
        <mark className="bg-amber-200/90 text-slate-900 px-1 py-0.5 rounded font-medium border-b-2 border-amber-400 select-text transition-all duration-150">
          {matched}
        </mark>
        {renderHighlightedParagraph(after, target)}
      </>
    );
  };

  return (
    <div className="flex flex-col h-screen w-screen bg-[#fafafa] text-slate-900 overflow-hidden font-sans select-text">
      {/* Input ẩn để tải tệp bài báo */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf"
        className="hidden"
        onChange={handleFileUpload}
      />

      {/* ======================================================== */}
      {/* HEADER TỐI GIẢN CHUẨN ACADEMIC */}
      {/* ======================================================== */}
      <header className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between shrink-0 z-30">
        <div className="flex items-center gap-6">
          <button
            onClick={() => setActiveScreen("S1")}
            className="hover:opacity-80 transition flex items-center"
            title={t.nav.returnHome}
          >
            <NatsukiScholarLogo />
          </button>

          {/* Stepper dạng text học thuật không đánh số */}
          <nav className="hidden md:flex items-center gap-1.5 text-xs text-slate-500">
            <button
              onClick={() => setActiveScreen("S1")}
              className={`px-3 py-1 rounded-md transition ${
                activeScreen === "S1"
                  ? "bg-slate-900 text-white font-semibold shadow-sm"
                  : "hover:text-slate-900 text-slate-700"
              }`}
            >
              {t.nav.step1}
            </button>
            <span>/</span>
            <button
              onClick={() => {
                if (!hasAnalyzedIdea) {
                  showToast(t.nav.requireIdeaToast);
                  return;
                }
                setActiveScreen("S2");
              }}
              title={hasAnalyzedIdea ? t.nav.step2 : t.nav.requireIdeaToast}
              className={`px-3 py-1 rounded-md transition ${
                activeScreen === "S2"
                  ? "bg-slate-900 text-white font-semibold shadow-sm"
                  : hasAnalyzedIdea
                  ? "hover:text-slate-900 text-slate-700 font-medium"
                  : "opacity-40 cursor-not-allowed text-slate-400"
              }`}
            >
              {t.nav.step2}
            </button>
            <span>/</span>
            <button
              onClick={() => {
                if (!hasAnalyzedIdea) {
                  showToast(t.nav.requireIdeaToast);
                  return;
                }
                setActiveScreen("S3");
              }}
              title={hasAnalyzedIdea ? t.nav.step3 : t.nav.requireIdeaToast}
              className={`px-3 py-1 rounded-md transition ${
                activeScreen === "S3"
                  ? "bg-slate-900 text-white font-semibold shadow-sm"
                  : hasAnalyzedIdea
                  ? "hover:text-slate-900 text-slate-700 font-medium"
                  : "opacity-40 cursor-not-allowed text-slate-400"
              }`}
            >
              {t.nav.step3}
            </button>
            <span>/</span>
            <button
              onClick={() => {
                setActiveScreen("S4");
              }}
              className={`px-3 py-1 rounded-md transition ${
                activeScreen === "S4"
                  ? "bg-slate-900 text-white font-semibold shadow-sm"
                  : "hover:text-slate-900 text-slate-700"
              }`}
            >
              {t.nav.step4}
            </button>
          </nav>
        </div>

        {/* Action Header: Language Switcher & Knowledge Base */}
        <div className="flex items-center gap-3">
          {/* Nút chuyển đổi ngôn ngữ Việt / Nhật */}
          <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-xs">
            <button
              type="button"
              onClick={() => setLanguage("vi")}
              className={`px-2.5 py-1 rounded-md transition text-xs font-mono font-medium ${
                language === "vi"
                  ? "bg-white text-slate-900 font-semibold shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
              title="Chuyển sang Tiếng Việt"
            >
              VI
            </button>
            <button
              type="button"
              onClick={() => setLanguage("ja")}
              className={`px-2.5 py-1 rounded-md transition text-xs font-mono font-medium ${
                language === "ja"
                  ? "bg-white text-slate-900 font-semibold shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
              title="日本語に切り替え"
            >
              JA
            </button>
          </div>

          <button
            onClick={() => setActiveScreen("S6")}
            className={`flex items-center gap-2 px-3 py-1.5 text-xs font-medium border rounded-lg transition ${
              activeScreen === "S6"
                ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                : "bg-white text-slate-700 border-slate-300 hover:border-slate-400"
            }`}
          >
            <IconArchive size={14} />
            <span>{t.nav.knowledgeBase}</span>
            <span className="font-mono bg-slate-100 text-slate-800 px-1.5 py-0.5 rounded text-[11px] font-semibold">
              {savedExplanations.length}
            </span>
          </button>
        </div>
      </header>

      {/* TOAST THÔNG BÁO */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs px-4 py-2.5 rounded shadow-lg border border-slate-700 flex items-center gap-2 animate-fade-in">
          <IconCheck size={14} className="text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* MAIN CONTAINER */}
      <main className="flex-1 overflow-auto">
        {/* ==================================================== */}
        {/* MÀN HÌNH 1: KHỞI TẠO ĐỀ TÀI / TẢI TÀI LIỆU */}
        {/* ==================================================== */}
        {activeScreen === "S1" && (
          <div className="max-w-2xl mx-auto px-6 py-12 flex flex-col items-center">
            {/* Tiêu đề chính */}
            <div className="text-center mb-6">
              <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-slate-900 mb-2">
                {t.s1.title}
              </h1>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                {t.s1.subtitle}
              </p>
            </div>

            {/* Segmented Control - Chuyển đổi 2 chế độ */}
            <div className="inline-flex p-1 bg-slate-100 rounded-xl border border-slate-200/80 mb-7">
              <button
                onClick={() => setS1Tab("idea")}
                className={`flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg transition ${
                  s1Tab === "idea"
                    ? "bg-white text-slate-900 shadow-sm font-semibold"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <IconSearch size={14} />
                <span>{t.s1.tabIdea}</span>
              </button>
              <button
                onClick={() => setS1Tab("file")}
                className={`flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg transition ${
                  s1Tab === "file"
                    ? "bg-white text-slate-900 shadow-sm font-semibold"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <IconUpload size={14} />
                <span>{t.s1.tabFile}</span>
              </button>
            </div>

            {/* TAB 1: KHỞI TẠO TỪ Ý TƯỞNG */}
            {s1Tab === "idea" && (
              <div className="w-full space-y-4">
                <div className="w-full bg-white border border-slate-200 rounded-xl p-4 shadow-sm hover:border-slate-300 focus-within:border-slate-800 focus-within:ring-1 focus-within:ring-slate-800 transition">
                  <textarea
                    value={topicInput}
                    onChange={(e) => setTopicInput(e.target.value)}
                    placeholder={t.s1.inputPlaceholder}
                    rows={3}
                    className="w-full text-slate-900 placeholder:text-slate-400 text-sm leading-relaxed resize-none focus:outline-none bg-transparent"
                  />
                  <div className="flex items-center justify-end pt-3 border-t border-slate-100 mt-2">
                    <button
                      onClick={handleAnalyze}
                      disabled={isAnalyzingTopic}
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-medium rounded-lg shadow-sm transition"
                    >
                      <span>{isAnalyzingTopic ? (language === "ja" ? "検索中…" : "Đang phân tích và tìm bài báo…") : t.s1.analyzeBtn}</span>
                      <IconArrowRight size={14} />
                    </button>
                  </div>
                </div>

                {searchError && (
                  <div className="w-full text-xs text-rose-600 bg-rose-50 border border-rose-200 px-4 py-2.5 rounded-lg">
                    {searchError}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: ĐỌC TÀI LIỆU CÓ SẴN (DROPZONE) */}
            {s1Tab === "file" && (
              <div className="w-full">
                <div
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const file = e.dataTransfer.files?.[0];
                    if (file) {
                      const fakeEvent = {
                        target: { files: [file] },
                      } as unknown as React.ChangeEvent<HTMLInputElement>;
                      handleFileUpload(fakeEvent);
                    }
                  }}
                  className="w-full py-14 px-6 border-2 border-dashed border-slate-200 hover:border-slate-400 bg-white hover:bg-slate-50/80 rounded-2xl cursor-pointer transition flex flex-col items-center justify-center text-center group"
                >
                  <div className="w-12 h-12 rounded-full bg-slate-100 group-hover:bg-slate-200 flex items-center justify-center text-slate-700 mb-3.5 transition">
                    <IconUpload size={22} />
                  </div>
                  <div className="text-sm font-semibold text-slate-900 mb-1">
                    {t.s1.dropzoneTitle}
                  </div>
                  <div className="text-xs text-slate-500">
                    {t.s1.dropzoneDesc}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ==================================================== */}
        {/* MÀN HÌNH 2: BẢN ĐỒ TỪ KHÓA DẠNG CÂY TƯƠNG TÁC (BEZIER TREE) */}
        {/* ==================================================== */}
        {activeScreen === "S2" && (
          <div className="max-w-6xl mx-auto px-6 py-6">
            {/* Header điều hướng */}
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-200/80">
              <button
                onClick={() => setActiveScreen("S1")}
                className="inline-flex items-center gap-1.5 text-xs text-slate-600 hover:text-slate-900 transition font-medium"
              >
                <IconArrowLeft size={14} />
                <span>{t.s2.backBtn}</span>
              </button>
            </div>

            {/* SƠ ĐỒ CÂY TƯƠNG TÁC (HORIZONTAL BEZIER TREE CANVAS) */}
            <InteractiveKeywordTree
              topic={currentTopic}
              selectedKeywordId={selectedKeyword.id}
              selectedPaperId={selectedPaper.id}
              language={language}
              onSelectKeyword={handleSelectKeyword}
              onSelectPaper={(paper, kw) => {
                setSelectedKeyword(kw);
                handleStartReading(paper);
                showToast(
                  language === "ja"
                    ? `論文を開いています: "${paper.title.slice(0, 36)}..."`
                    : `Đang mở bài báo: "${paper.title.slice(0, 40)}..."`
                );
              }}
            />
          </div>
        )}

        {/* ==================================================== */}
        {/* MÀN HÌNH 3: CHI TIẾT TỪ KHÓA & BÀI BÁO ĐỀ XUẤT */}
        {/* ==================================================== */}
        {activeScreen === "S3" && (
          <div className="max-w-4xl mx-auto px-6 py-8">
            {/* Header điều hướng */}
            <div className="flex items-center justify-between mb-6 pb-4 border-b border-slate-200">
              <button
                onClick={() => setActiveScreen("S2")}
                className="inline-flex items-center gap-1.5 text-xs text-slate-600 hover:text-slate-900 transition font-medium"
              >
                <IconArrowLeft size={14} />
                <span>{t.s3.backBtn}</span>
              </button>
            </div>

            {/* Chi tiết từ khóa & Phân tích chuyên sâu (Swiss Minimalist) */}
            <div className="bg-white border border-slate-200 p-6 rounded-xl mb-8 shadow-xs">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-[11px] font-mono px-2 py-0.5 bg-slate-100 text-slate-700 border border-slate-200 rounded font-medium">
                  {selectedKeyword.getLevel(language)}
                </span>
                <span className="text-xs text-slate-500 font-medium">
                  {selectedKeyword.getLabel(language)}
                </span>
              </div>
              <h2 className="text-2xl font-semibold text-slate-900 mb-4 tracking-tight">
                {selectedKeyword.labelEn}
              </h2>

              <div className="space-y-4 text-xs text-slate-700">
                {/* 1. Cơ sở chọn lọc thuật ngữ */}
                <div className="border-t border-slate-100 pt-3.5">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-slate-500 font-semibold block mb-1">
                    {t.s3.selectionReasonTitle}
                  </span>
                  <p className="text-slate-800 text-sm leading-relaxed text-justify">
                    {selectedKeyword.getSelectionReason(language) ||
                      selectedKeyword.getExplanation(language)}
                  </p>
                </div>

                {/* 2. Bối cảnh nghiên cứu & Thách thức kỹ thuật */}
                <div className="border-t border-slate-100 pt-3.5">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-slate-500 font-semibold block mb-1">
                    {t.s3.academicContextTitle}
                  </span>
                  <p className="text-slate-800 text-sm leading-relaxed text-justify">
                    {selectedKeyword.getAcademicContext(language) ||
                      selectedKeyword.getExplanation(language)}
                  </p>
                </div>
              </div>
            </div>

            {/* Danh sách bài báo nền tảng */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-mono uppercase text-slate-700 font-semibold flex items-center gap-1.5">
                  <IconDocument size={15} className="text-slate-500" />
                  <span>{t.s3.foundationalPapersTitle}</span>
                </span>
              </div>

              <div className="space-y-4">
                {selectedKeyword.papers.map((paper) => (
                  <div
                    key={paper.id}
                    className="p-5 bg-white border border-slate-200 rounded-xl hover:border-slate-400 shadow-xs transition group"
                  >
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                      <div className="space-y-2.5 flex-1">
                        <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                          <span
                            className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded border ${
                              paper.ranking.includes("A*")
                                ? "bg-slate-900 text-white border-slate-900"
                                : "bg-slate-100 text-slate-800 border-slate-200"
                            }`}
                          >
                            {paper.getRanking(language)}
                          </span>
                          <span className="text-[11px] font-mono text-slate-500">
                            {paper.venue} • {paper.year}
                          </span>
                          {paper.citations > 0 && (
                            <span className="text-[11px] font-mono text-slate-400">
                              • {paper.citations} {t.s3.citationsLabel}
                            </span>
                          )}
                        </div>

                        <h3 className="text-base font-semibold text-slate-900 leading-snug">
                          {paper.title}
                        </h3>

                        <div className="text-xs text-slate-500">
                          <span className="font-medium text-slate-600">
                            {t.s3.authorsLabel}
                          </span>{" "}
                          {paper.authors}
                        </div>

                        {/* Đóng góp chính */}
                        <div className="pt-2 border-t border-slate-100">
                          <span className="font-semibold text-slate-900 text-xs block mb-0.5">
                            {t.s3.keyContributions}
                          </span>
                          <p className="text-xs text-slate-700 leading-relaxed text-justify">
                            {paper.getRelevance(language)}
                          </p>
                        </div>

                        {/* Kết quả thực nghiệm */}
                        {paper.getKeyFindings(language) &&
                          paper.getKeyFindings(language).length > 0 && (
                            <div className="pt-1">
                              <span className="font-semibold text-slate-900 text-xs block mb-1">
                                {t.s3.experimentalResults}
                              </span>
                              <ul className="space-y-1 list-disc list-inside text-xs text-slate-600">
                                {paper.getKeyFindings(language).map((finding, fIdx) => (
                                  <li key={fIdx} className="leading-relaxed">
                                    {finding}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                      </div>

                      <div className="shrink-0 flex md:flex-col justify-end">
                        <button
                          onClick={() => handleStartReading(paper)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-lg transition shadow-xs"
                        >
                          <IconBookOpen size={13} />
                          <span>{t.s3.readPaperBtn}</span>
                          <IconArrowRight size={12} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* MÀN HÌNH 4: KHÔNG GIAN ĐỌC SPLIT-VIEW (DỊCH & GIẢI THÍCH) */}
        {/* ==================================================== */}
        {activeScreen === "S4" && (
          <div className="h-full flex flex-col">
            {/* Thanh điều hướng bài đọc */}
            <div className="h-11 bg-white border-b border-slate-200 px-6 flex items-center justify-between shrink-0 text-xs">
              <div className="flex items-center gap-3">
                {selectedPaper.id.startsWith("upload-") || !hasAnalyzedIdea ? (
                  <button
                    onClick={() => setActiveScreen("S1")}
                    className="inline-flex items-center gap-1.5 text-slate-600 hover:text-slate-900 font-mono transition"
                    title={t.s4.backToInit}
                  >
                    <IconArrowLeft size={13} />
                    <span>{t.s4.backToInit}</span>
                  </button>
                ) : (
                  <button
                    onClick={() => setActiveScreen("S3")}
                    className="inline-flex items-center gap-1.5 text-slate-600 hover:text-slate-900 font-mono transition"
                    title={t.s4.backToPapers}
                  >
                    <IconArrowLeft size={13} />
                    <span>{t.s4.backToPapers}</span>
                  </button>
                )}
                <span className="text-slate-300">|</span>
                <span className="text-slate-700 truncate max-w-md font-medium">
                  {selectedPaper.title}
                </span>
                {isProcessingPaper && (
                  <span className="text-slate-500 whitespace-nowrap">{language === "ja" ? "PDFを取得・解析中…" : "Đang tải và trích xuất PDF…"}</span>
                )}
              </div>

              <div className="flex items-center gap-3">
                {hasOriginalPdf && (
                  <div className="inline-flex items-center rounded-md border border-slate-200 p-0.5 bg-slate-100 mr-1">
                    <button
                      type="button"
                      onClick={() => setReaderViewMode("journal")}
                      className={`px-2.5 py-1 text-xs font-medium rounded transition flex items-center gap-1.5 ${
                        readerViewMode === "journal"
                          ? "bg-white text-slate-900 shadow-sm font-semibold"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                      title={language === "ja" ? "ジャーナル・学会形式（2列組、全図表・数式埋め込み）" : "Bố cục học thuật 2 cột, nhúng đầy đủ toàn bộ hình ảnh & bảng biểu"}
                    >
                      <IconBookOpen size={12} />
                      <span>{language === "ja" ? "学術形式 (2列・図表)" : "Bố cục Học thuật (2 cột + Hình ảnh & Bảng)"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setReaderViewMode("pdf")}
                      className={`px-2.5 py-1 text-xs font-medium rounded transition flex items-center gap-1.5 ${
                        readerViewMode === "pdf"
                          ? "bg-white text-slate-900 shadow-sm font-semibold"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                      title={language === "ja" ? "原本PDFビューアー" : "Xem file PDF gốc qua trình xem tài liệu"}
                    >
                      <IconDocument size={12} />
                      <span>{language === "ja" ? "原本 PDF" : "Bản PDF Gốc"}</span>
                    </button>
                  </div>
                )}
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 rounded-md transition text-xs"
                >
                  <IconUpload size={13} />
                  <span>
                    {selectedPaper.id.startsWith("upload-")
                      ? t.s4.uploadAnotherFile
                      : t.s4.uploadPaper}
                  </span>
                </button>
              </div>
            </div>

            {/* Split View */}
            <div className="flex-1 flex overflow-hidden">
              {/* BÊN TRÁI: NỘI DUNG BÀI BÁO (60%) */}
              <section
                onMouseUp={handleTextSelection}
                className={`flex-1 overflow-y-auto border-r border-slate-200 ${
                  hasOriginalPdf && readerViewMode === "pdf"
                    ? "p-0 bg-slate-100 flex flex-col"
                    : hasOriginalPdf
                    ? "p-3 md:p-6 bg-slate-100/70"
                    : "px-8 py-10 bg-white"
                }`}
              >
                {hasOriginalPdf && readerViewMode === "pdf" ? (
                  <div className="w-full h-full flex flex-col">
                    <div className="px-4 py-2 bg-slate-200/90 border-b border-slate-300 flex items-center justify-between text-xs text-slate-700 shrink-0">
                      <span className="font-medium">
                        {selectedPaper.id === "paper-pest-rtdetr-2025"
                          ? language === "ja"
                            ? "Multi-species insect recognition (Elsevier 2025, 12ページ)"
                            : "Tài liệu PDF gốc: Ecological Informatics 88 (2025) 103125 (12 trang PDF)"
                          : selectedPaper.id === "paper-rtdetr-cvpr-2023"
                          ? language === "ja"
                            ? "DETRs Beat YOLOs on Real-time Object Detection (CVPR 2024, 10ページ)"
                            : "Tài liệu PDF gốc: CVPR 2024 · Baidu Research (10 trang PDF)"
                          : language === "ja"
                            ? selectedPaper.id === "paper-ip102-cvpr-2019"
                              ? "IP102: Benchmark Dataset for Insect Pest Recognition (CVPR 2019, 10ページ)"
                              : `${selectedPaper.title} (arXiv PDF)`
                            : selectedPaper.id === "paper-ip102-cvpr-2019"
                              ? "Tài liệu PDF gốc: CVPR 2019 · Nankai & Cardiff (10 trang PDF)"
                              : `Tài liệu PDF gốc: ${selectedPaper.title}`}
                      </span>
                      <a
                        href={
                          selectedPaper.id === "paper-pest-rtdetr-2025"
                            ? "/papers/pest-rtdetr/paper.pdf"
                            : selectedPaper.id === "paper-rtdetr-cvpr-2023"
                            ? "/papers/rtdetr/paper.pdf"
                            : selectedPaper.id === "paper-ip102-cvpr-2019"
                            ? "/papers/ip102/paper.pdf"
                            : selectedPaper.pdfUrl || selectedPaper.sourceUrl || "/papers/ip102/paper.pdf"
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline hover:text-blue-600 font-mono text-[11px]"
                      >
                        {language === "ja" ? "別タブで開く ↗" : "Mở tab mới ↗"}
                      </a>
                    </div>
                    <iframe
                      src={
                        selectedPaper.id === "paper-pest-rtdetr-2025"
                          ? "/papers/pest-rtdetr/paper.pdf#toolbar=1&navpanes=0"
                          : selectedPaper.id === "paper-rtdetr-cvpr-2023"
                          ? "/papers/rtdetr/paper.pdf#toolbar=1&navpanes=0"
                          : selectedPaper.id === "paper-ip102-cvpr-2019"
                          ? "/papers/ip102/paper.pdf#toolbar=1&navpanes=0"
                          : selectedPaper.pdfUrl || selectedPaper.sourceUrl || "/papers/ip102/paper.pdf#toolbar=1&navpanes=0"
                      }
                      className="w-full flex-1 border-0"
                      title="Original PDF Document"
                    />
                  </div>
                ) : selectedPaper.id === "paper-pest-rtdetr-2025" ? (
                  <div className="max-w-5xl mx-auto shadow-sm border border-slate-200/80 rounded bg-white">
                    <JournalPaperViewer
                      paper={selectedPaper}
                      highlightedText={highlightedText}
                      renderHighlightedParagraph={renderHighlightedParagraph}
                      language={language}
                      onSelectTerm={triggerExplanation}
                    />
                  </div>
                ) : selectedPaper.id === "paper-rtdetr-cvpr-2023" ? (
                  <div className="max-w-5xl mx-auto shadow-sm border border-slate-200/80 rounded bg-white">
                    <RTDetrPaperViewer
                      paper={selectedPaper}
                      highlightedText={highlightedText}
                      renderHighlightedParagraph={renderHighlightedParagraph}
                      language={language}
                      onSelectTerm={triggerExplanation}
                    />
                  </div>
                ) : selectedPaper.id === "paper-ip102-cvpr-2019" ? (
                  <div className="max-w-5xl mx-auto shadow-sm border border-slate-200/80 rounded bg-white">
                    <IP102PaperViewer
                      paper={selectedPaper}
                      highlightedText={highlightedText}
                      renderHighlightedParagraph={renderHighlightedParagraph}
                      language={language}
                      onSelectTerm={triggerExplanation}
                    />
                  </div>
                ) : (
                  <div className="max-w-2xl mx-auto space-y-6">
                    <div className="border-b border-slate-200 pb-5">
                      <div className="flex items-center gap-2 mb-2 flex-wrap">
                        <span
                          className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded border ${
                            selectedPaper.id.startsWith("upload-")
                              ? "bg-slate-100 text-slate-700 border-slate-200"
                              : selectedPaper.ranking.includes("A*")
                              ? "bg-slate-900 text-white border-slate-900"
                              : "bg-slate-100 text-slate-800 border-slate-200"
                          }`}
                        >
                          {selectedPaper.id.startsWith("upload-")
                            ? t.s4.userUploadBadge
                            : selectedPaper.getRanking(language)}
                        </span>
                        <span className="text-xs font-mono uppercase text-slate-500">
                          {selectedPaper.venue} ({selectedPaper.year})
                        </span>
                        {selectedPaper.citations > 0 && (
                          <span className="text-xs font-mono text-slate-400">
                            • {selectedPaper.citations} {t.s4.citationsLabel}
                          </span>
                        )}
                      </div>
                      <h1 className="text-xl md:text-2xl font-bold text-slate-900 leading-snug">
                        {selectedPaper.title}
                      </h1>
                      <p className="text-xs text-slate-600 mt-2">
                        <span className="font-semibold text-slate-700">
                          {t.s4.authorsLabel}
                        </span>{" "}
                        {selectedPaper.authors}
                      </p>
                    </div>

                    {/* Thanh gợi ý từ khóa */}
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded text-xs text-slate-600 flex flex-col gap-2">
                      <div className="flex items-center justify-between font-medium">
                        <span>{t.s4.highlightHint}</span>
                        <span className="font-mono text-[10px] text-slate-400">
                          {Object.keys(selectedPaper.getDictionary(language)).length > 14
                            ? language === "ja" ? "主要キーワード 14選" : "14 từ khóa trọng tâm"
                            : ""}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {Object.keys(selectedPaper.getDictionary(language))
                          .slice(0, 14)
                          .map((term) => (
                            <button
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              key={term}
                              onClick={() => triggerExplanation(term)}
                              className="academic-highlight text-xs font-medium text-slate-900"
                              title={language === "ja" ? "クリックして翻訳・解説を表示" : "Bấm để dịch và giải thích ngữ cảnh"}
                            >
                              {term}
                            </button>
                          ))}
                      </div>
                    </div>

                    {/* Đoạn văn bản bài báo (Format chuẩn Journal Paper: Tiêu đề mục, bảng biểu, đoạn văn) */}
                    <article className="paper-body space-y-4 text-slate-800 text-justify">
                      {selectedPaper.paragraphs.map((p, idx) => {
                        const trimmed = p.trim();
                        // 1. Tiêu đề mục chính (Section level 1)
                        if (/^[1-5]\.\s+[A-Z]/.test(trimmed) || /^(?:Introduction|Materials and methods|Results|Discussion|Conclusion)$/i.test(trimmed)) {
                          return (
                            <h2
                              key={idx}
                              className="text-base md:text-lg font-bold font-sans text-slate-900 pt-5 pb-1 border-b border-slate-200 mt-6 tracking-tight first:mt-2 first:pt-0"
                            >
                              {renderHighlightedParagraph(p, highlightedText)}
                            </h2>
                          );
                        }
                        // 2. Tiêu đề mục phụ (Section level 2 & 3: e.g. 2.1. Datasets, 2.3.1. The backbone network)
                        if (/^(?:\d\.\d\.|\d\.\d\.\d\.)\s+[A-Z]/.test(trimmed)) {
                          return (
                            <h3
                              key={idx}
                              className="text-sm md:text-base font-semibold font-sans text-slate-900 pt-3 pb-0.5 mt-4 tracking-tight"
                            >
                              {renderHighlightedParagraph(p, highlightedText)}
                            </h3>
                          );
                        }
                        // 3. Chú thích Hình / Bảng biểu (Figure / Table captions)
                        if (/^(?:Fig(?:ure)?\.?|Table|Algorithm)\s+\d+/i.test(trimmed)) {
                          const captionMatch = trimmed.match(/^((?:Fig(?:ure)?\.?|Table|Algorithm)\s+\d+)\s*[.:]?\s*(.*)$/i);
                          const captionLabel = captionMatch?.[1] || trimmed.split(":")[0]?.split(".")[0] || "";
                          const captionBody = (captionMatch?.[2] || trimmed).replace(/^(?:Fig(?:ure)?\.?|Table|Algorithm)\s+\d+\s*[.:]\s*/i, "");
                          const figureNumber = Number(captionLabel.match(/^(?:Fig\.?|Figure)\s+(\d+)/i)?.[1]);
                          const figure = Number.isFinite(figureNumber)
                            ? selectedPaper.figures.find((item) => item.number === figureNumber && item.extractionType === "rendered-page-crop")
                            : undefined;
                          const tableNumber = Number(trimmed.match(/^Table\s+(\d+)/i)?.[1]);
                          const table = Number.isFinite(tableNumber)
                            ? selectedPaper.tables.find((item) => item.number === tableNumber)
                            : undefined;
                          return (
                            <div
                              key={idx}
                              className="text-[11px] font-mono text-slate-600 bg-slate-50 border border-slate-200 p-2.5 rounded my-2 leading-relaxed"
                            >
                              <span className="font-bold text-slate-800">{captionLabel}. </span>
                              {renderHighlightedParagraph(captionBody, highlightedText)}
                              {figure && (
                                <div className="mt-3 flex justify-center bg-white border border-slate-200 rounded p-2">
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img src={figure.path} alt={figure.caption.en || `Figure ${figure.number}`} className="max-w-full max-h-[30rem] object-contain" loading="lazy" />
                                </div>
                              )}
                              {table && (
                                <div className="mt-3 overflow-x-auto bg-white border border-slate-200 rounded p-2">
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img src={table.path} alt={table.caption.en || `Table ${table.number}`} className="max-w-full max-h-[34rem] object-contain mx-auto" loading="lazy" />
                                </div>
                              )}
                            </div>
                          );
                        }
                        // 4. Các điểm đóng góp chính đánh số (Contributions)
                        if (/^[1-4]\.\s+We\s+/i.test(trimmed)) {
                          return (
                            <div
                              key={idx}
                              className="pl-4 border-l-2 border-slate-400 text-slate-800 text-xs md:text-sm leading-relaxed my-1.5 italic bg-slate-50/60 py-1"
                            >
                              {renderHighlightedParagraph(p, highlightedText)}
                            </div>
                          );
                        }
                        // 5. Đoạn văn nội dung thông thường
                        return (
                          <p key={idx} className="leading-relaxed">
                            {renderHighlightedParagraph(p, highlightedText)}
                          </p>
                        );
                      })}
                    </article>
                  </div>
                )}
              </section>

              {/* BÊN PHẢI: KHUNG DỊCH THUẬT & GIẢI THÍCH NGỮ CẢNH (40%) */}
              <aside className="w-96 md:w-[460px] bg-[#fafafa] flex flex-col justify-between shrink-0 overflow-hidden border-l border-slate-200">
                {/* Header chuyển Tab: Dịch thuật vs Giải thích */}
                <div className="p-4 bg-white border-b border-slate-200 shrink-0">
                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded border border-slate-200">
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleSwitchMode("explain")}
                      className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded transition ${
                        sidebarMode === "explain"
                          ? "bg-slate-900 text-white font-semibold"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      <IconHighlight size={14} />
                      <span>{t.s4.tabExplain}</span>
                    </button>

                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleSwitchMode("translate")}
                      className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded transition ${
                        sidebarMode === "translate"
                          ? "bg-slate-900 text-white font-semibold"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      <IconTranslate size={14} />
                      <span>{t.s4.tabTranslate}</span>
                    </button>
                  </div>
                </div>

                {/* Nội dung diễn giải */}
                <div className="p-5 flex-1 overflow-y-auto space-y-4">
                  {explanationNotice && (
                    <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 p-2.5 rounded">
                      {explanationNotice}
                    </div>
                  )}

                  {!highlightedText ? (
                    <div className="h-64 flex flex-col items-center justify-center text-center p-6 border border-dashed border-slate-300 rounded text-slate-500">
                      <IconHighlight size={24} className="mb-2 text-slate-400" />
                      <span className="text-xs font-medium text-slate-700 mb-1">
                        {t.s4.emptySelectionTitle}
                      </span>
                      <p className="text-[11px] text-slate-500 max-w-xs leading-relaxed">
                        {t.s4.emptySelectionDesc}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {/* Đoạn văn gốc */}
                      <div className="bg-white border border-slate-200 p-3 rounded">
                        <span className="text-[10px] font-mono uppercase text-slate-400 font-semibold block mb-1">
                          {t.s4.originalQuoteTitle}
                        </span>
                        <p className="text-xs font-mono text-slate-900 bg-slate-50 p-2 rounded border border-slate-100">
                          "{highlightedText}"
                        </p>
                      </div>

                      {/* TAB 1: GIẢI THÍCH NGỮ CẢNH */}
                      {sidebarMode === "explain" && (
                        <div className="space-y-3">
                          <div className="bg-white border border-slate-900 p-4 rounded shadow-sm">
                            <span className="text-[10px] font-mono uppercase text-slate-500 font-semibold block mb-1.5">
                              {t.s4.explainTitle}
                            </span>
                            <p className="text-xs leading-relaxed text-slate-800 whitespace-pre-line">
                              {explanationText ||
                                (explanationStatus === "loading" ? (
                                  <span className="text-slate-400 italic">{t.s4.loadingExplanation}</span>
                                ) : null)}
                            </p>
                          </div>

                          {/* Quick Action Prompt Pills */}
                          <div className="space-y-1.5">
                            <span className="text-[10px] font-mono uppercase text-slate-400 block font-semibold">
                              {t.s4.quickPromptTitle}
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => handleQuickPrompt("deeper")}
                                className="px-2.5 py-1 text-[11px] bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded transition"
                              >
                                {t.s4.quickPromptDeeper}
                              </button>
                              <button
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => handleQuickPrompt("example")}
                                className="px-2.5 py-1 text-[11px] bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded transition"
                              >
                                {t.s4.quickPromptExample}
                              </button>
                              <button
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => handleQuickPrompt("summary")}
                                className="px-2.5 py-1 text-[11px] bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded transition"
                              >
                                {t.s4.quickPromptSummary}
                              </button>
                            </div>
                          </div>

                          {/* Ô nhập yêu cầu giải thích tùy biến */}
                          <form onSubmit={handleSendCustomPrompt} className="pt-2">
                            <span className="text-[10px] font-mono uppercase text-slate-500 block font-semibold mb-1">
                              {t.s4.customPromptLabel}
                            </span>
                            <div className="flex items-center gap-1.5 bg-white border border-slate-300 focus-within:border-slate-800 p-1.5 rounded">
                              <input
                                type="text"
                                value={customPrompt}
                                onChange={(e) => setCustomPrompt(e.target.value)}
                                placeholder={t.s4.customPromptPlaceholder}
                                className="flex-1 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none px-1.5 bg-transparent"
                              />
                              <button
                                type="submit"
                                disabled={isProcessingPrompt || !customPrompt.trim()}
                                className="p-1.5 bg-slate-900 text-white rounded hover:bg-slate-800 disabled:opacity-40 transition shrink-0"
                                title={t.s4.sendPromptBtn}
                              >
                                <IconSend size={13} />
                              </button>
                            </div>
                          </form>
                        </div>
                      )}

                      {/* TAB 2: DỊCH THUẬT HỌC THUẬT */}
                      {sidebarMode === "translate" && (
                        <div className="space-y-3">
                          <div className="bg-white border border-slate-900 p-4 rounded shadow-sm">
                            <div className="mb-2">
                              <span className="text-[10px] font-mono uppercase text-slate-500 font-semibold">
                                {t.s4.translateTitle}
                              </span>
                              {isTranslating && (
                                <span className="ml-2 text-[10px] text-slate-500">Gemini đang dịch…</span>
                              )}
                            </div>
                            <p className="text-xs leading-relaxed text-slate-800 font-medium whitespace-pre-line">
                              {translationText ||
                                (translationStatus === "loading" ? (
                                  <span className="text-slate-400 italic font-normal">{t.s4.loadingTranslation}</span>
                                ) : null)}
                            </p>
                            {translationNotice && (
                              <p className="mt-2 text-[11px] text-amber-700" role="status">{translationNotice}</p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Footer nút hành động: Lưu giải thích */}
                <div className="p-4 bg-white border-t border-slate-200 shrink-0 flex items-center justify-between">
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    disabled={!highlightedText}
                    onClick={handleSaveExplanation}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-medium rounded transition"
                  >
                    <IconArchive size={14} />
                    <span>{t.s4.saveToKnowledgeBtn}</span>
                  </button>
                </div>
              </aside>
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* MÀN HÌNH 6: KHO LƯU TRỮ TRÍCH DẪN */}
        {/* ==================================================== */}
        {activeScreen === "S6" && (
          <div className="max-w-4xl mx-auto px-6 py-8">
            {/* Header điều hướng */}
            <div className="flex items-center justify-between mb-6 pb-4 border-b border-slate-200">
              <button
                onClick={() => setActiveScreen("S4")}
                className="inline-flex items-center gap-1.5 text-xs text-slate-600 hover:text-slate-900 transition font-mono"
              >
                <IconArrowLeft size={14} />
                <span>{t.s6.backBtn}</span>
              </button>
              <span className="text-xs font-mono text-slate-500 uppercase">
                {t.s6.headerBadge}
              </span>
            </div>

            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-xl font-semibold text-slate-900">
                  {t.s6.title}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t.s6.description}
                </p>
              </div>
              <span className="text-xs font-mono px-2.5 py-1 bg-white border border-slate-200 rounded text-slate-700">
                {savedExplanations.length} {t.s6.savedCount}
              </span>
            </div>

            {savedExplanations.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded p-12 text-center text-slate-500">
                <IconArchive size={28} className="mx-auto mb-2 text-slate-300" />
                <p className="text-sm font-medium text-slate-700">{t.s6.emptyTitle}</p>
                <p className="text-xs text-slate-500 mt-1">
                  {t.s6.emptyDesc}
                </p>
                <button
                  onClick={() => setActiveScreen("S4")}
                  className="mt-4 px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded hover:bg-slate-800 transition"
                >
                  {t.s6.backBtn}
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {savedExplanations.map((item) => (
                  <div
                    key={item.id}
                    className="p-5 bg-white border border-slate-200 rounded space-y-3"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1">
                        <span className="text-[11px] font-mono text-slate-500">
                          {item.getKeywordLabel(language)} • {item.getCreatedAt(language)}
                        </span>
                        <h4 className="text-xs font-semibold text-slate-900">
                          {language === "ja" ? "論文" : "Bài báo"}: {item.paperTitle}
                        </h4>
                      </div>
                      <button
                        onClick={() => handleDeleteSaved(item.id)}
                        className="text-slate-400 hover:text-rose-600 transition p-1"
                        title={t.s6.deleteBtn}
                      >
                        <IconTrash size={15} />
                      </button>
                    </div>

                    <div className="p-2.5 bg-slate-50 border-l-2 border-slate-900 rounded-r text-xs font-mono text-slate-800">
                      "{item.selectedText}"
                    </div>

                    <p className="text-xs leading-relaxed text-slate-700 bg-white border border-slate-100 p-3 rounded whitespace-pre-line">
                      {item.getExplanation(language)}
                    </p>

                    <div className="flex items-center justify-end pt-2 border-t border-slate-100">
                      <button
                        onClick={() => setActiveScreen("S4")}
                        className="inline-flex items-center gap-1.5 text-xs text-slate-900 hover:underline font-medium"
                      >
                        <span>{language === "ja" ? "この論文の読解を続ける" : "Đọc tiếp bài này"}</span>
                        <IconArrowRight size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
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
