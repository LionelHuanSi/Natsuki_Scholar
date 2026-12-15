import type { AcademicPaper } from "@/models/AcademicPaper";
import type { KeywordNode } from "@/models/KeywordNode";
import type { SelectionContext } from "@/services/SelectionContextService";
import { consumeMockHeaders } from "@/lib/mockSettings";

/**
 * Client gọi các API AI (giả lập hoặc LLM thật — giao diện không cần biết).
 * Mọi request đều nhận AbortSignal để huỷ khi người dùng đổi lựa chọn liên tục.
 */

export interface ContextMeta {
  quote: string;
  quality: "tm" | "term" | "draft" | "explain";
  source: { section: string; paragraphIndex: number; paragraphId: string };
}

export type ContextOutcome =
  | { status: "ok"; text: string; meta: ContextMeta | null }
  | { status: "error"; message: string; retryable: boolean }
  | { status: "aborted" };

const MAX_GLOSSARY_TERMS = 12;

function pickGlossary(paper: AcademicPaper, context: SelectionContext, lang: "vi" | "ja"): Record<string, string> {
  const source = lang === "ja" ? { ...paper.translations, ...paper.translationsJa } : paper.translations;
  const haystack = `${context.selectedText} ${context.paragraph}`.toLowerCase();
  const glossary: Record<string, string> = {};
  for (const [term, meaning] of Object.entries(source)) {
    if (Object.keys(glossary).length >= MAX_GLOSSARY_TERMS) break;
    if (term && meaning && haystack.includes(term.toLowerCase())) glossary[term] = meaning.slice(0, 160);
  }
  return glossary;
}

export async function requestContextualHelp(params: {
  paper: AcademicPaper;
  context: SelectionContext;
  mode: "explain" | "translate";
  lang: "vi" | "ja";
  customPrompt?: string;
  onMeta: (meta: ContextMeta) => void;
  onDelta: (chunk: string) => void;
  signal: AbortSignal;
}): Promise<ContextOutcome> {
  const { paper, context, mode, lang, customPrompt, onMeta, onDelta, signal } = params;
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return {
      status: "error",
      retryable: true,
      message: lang === "ja" ? "オフラインです。ネットワーク接続を確認してから再試行してください。" : "Bạn đang offline. Kiểm tra kết nối mạng rồi thử lại.",
    };
  }

  let response: Response;
  try {
    response = await fetch("/api/context", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...consumeMockHeaders() },
      body: JSON.stringify({
        mode,
        lang,
        paperId: paper.id,
        paperTitle: paper.title,
        paperAbstract: paper.abstract || paper.relevance,
        selectedText: context.selectedText,
        paragraph: context.paragraph,
        paragraphId: context.paragraphId,
        paragraphIndex: context.paragraphIndex,
        section: context.section,
        prevParagraph: context.prevParagraph,
        nextParagraph: context.nextParagraph,
        glossary: pickGlossary(paper, context, lang),
        customPrompt,
      }),
      signal,
    });
  } catch {
    if (signal.aborted) return { status: "aborted" };
    return { status: "error", retryable: true, message: lang === "ja" ? "サーバーに接続できませんでした。" : "Không gửi được yêu cầu tới máy chủ." };
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { message?: string; code?: string };
    if (signal.aborted) return { status: "aborted" };
    return {
      status: "error",
      retryable: response.status >= 500 || response.status === 429,
      message: body.message || `HTTP ${response.status}`,
    };
  }

  // Kết quả cache của LLM thật trả về dạng text thuần
  const contentType = response.headers.get("Content-Type") ?? "";
  if (!contentType.includes("ndjson")) {
    const text = (await response.text()).trim();
    onDelta(text);
    return { status: "ok", text, meta: null };
  }

  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let fullText = "";
  let meta: ContextMeta | null = null;
  let streamError: string | null = null;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.trim()) continue;
        let event: Record<string, any>;
        try {
          event = JSON.parse(line);
        } catch {
          continue;
        }
        if (event.type === "meta") {
          meta = { quote: event.quote, quality: event.quality, source: event.source };
          onMeta(meta);
        } else if (event.type === "delta" && typeof event.text === "string") {
          fullText += event.text;
          onDelta(event.text);
        } else if (event.type === "error") {
          streamError = event.message || "AI không trả về nội dung.";
        }
      }
    }
  } catch {
    if (signal.aborted) return { status: "aborted" };
    if (!fullText) return { status: "error", retryable: true, message: lang === "ja" ? "接続が途中で切れました。" : "Kết nối bị ngắt giữa chừng." };
  }
  if (signal.aborted) return { status: "aborted" };
  if (!fullText.trim()) return { status: "error", retryable: true, message: streamError || "AI không trả về nội dung." };
  return { status: "ok", text: fullText, meta };
}

export interface TermExplanation {
  termEn: string;
  termVi: string;
  termJa: string;
  definition: string;
  example: string;
  related: Array<{ en: string; local: string; def: string }>;
}

export type TermOutcome = { status: "ok"; data: TermExplanation } | { status: "error"; message: string } | { status: "aborted" };

/** Giải thích thuật ngữ của từ khóa cho người mới (task 6). */
export async function requestTermExplanation(keyword: KeywordNode, lang: "vi" | "ja", signal: AbortSignal): Promise<TermOutcome> {
  try {
    const response = await fetch("/api/term", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...consumeMockHeaders() },
      body: JSON.stringify({ keywordId: keyword.id, term: keyword.labelEn.slice(0, 200), lang, level: "beginner" }),
      signal,
    });
    const body = await response.json();
    if (!response.ok) return { status: "error", message: body.message || `HTTP ${response.status}` };
    return { status: "ok", data: body as TermExplanation };
  } catch {
    if (signal.aborted) return { status: "aborted" };
    return { status: "error", message: lang === "ja" ? "用語解説を取得できませんでした。" : "Không lấy được giải thích thuật ngữ." };
  }
}
