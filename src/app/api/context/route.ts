import { buildMessages, PROMPT_VERSION, type ContextPayload } from "@/lib/prompts";
import { getLlmConfig, LlmError, streamCompletion } from "@/lib/llm";
import { buildCacheKey, cacheGet, cacheSet } from "@/lib/context-cache";
import { cleanModelOutput } from "@/lib/text";
import { SELECTION_MAX_CHARS, SELECTION_MIN_CHARS, toInteger } from "@/lib/dataSchema";
import { findPaperForContext } from "@/server/catalog";
import { buildExplanation, buildTranslation } from "@/server/mockAi/contextEngine";
import { jitter, mockFailure, ndjsonResponse, readMockOptions, sleep, streamText } from "@/server/mockRuntime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_SELECTION_CHARS = 2_000;
const MAX_PARAGRAPH_CHARS = 6_000;
const MAX_NEIGHBOR_CHARS = 3_000;
const MAX_GLOSSARY_ENTRIES = 40;

interface ErrorBody {
  code: string;
  message: string;
}

function jsonError(status: number, code: string, message: string): Response {
  const body: ErrorBody = { code, message };
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function asString(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  const clean = value.trim();
  return clean.length > max ? clean.slice(0, max) : clean;
}

function asGlossary(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object") return {};
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([term, meaning]) => typeof term === "string" && typeof meaning === "string")
    .slice(0, MAX_GLOSSARY_ENTRIES);
  const glossary: Record<string, string> = {};
  for (const [term, meaning] of entries) {
    const cleanTerm = asString(term, 120);
    const cleanMeaning = asString(meaning, 400);
    if (cleanTerm && cleanMeaning) glossary[cleanTerm] = cleanMeaning;
  }
  return glossary;
}

/** Chuẩn hoá + validate body từ client; trả null nếu thiếu dữ liệu bắt buộc. */
function normalizePayload(body: unknown): ContextPayload | null {
  if (!body || typeof body !== "object") return null;
  const raw = body as Record<string, unknown>;

  const mode = raw.mode === "explain" ? "explain" : raw.mode === "translate" ? "translate" : null;
  const lang = raw.lang === "ja" ? "ja" : raw.lang === "vi" ? "vi" : null;
  const selectedText = asString(raw.selectedText, MAX_SELECTION_CHARS);
  if (!mode || !lang || !selectedText) return null;

  const paragraph = asString(raw.paragraph, MAX_PARAGRAPH_CHARS);

  return {
    mode,
    lang,
    selectedText,
    paragraph,
    paragraphId: asString(raw.paragraphId, 120) || buildCacheKey([paragraph]).slice(0, 16),
    section: asString(raw.section, 300),
    prevParagraph: asString(raw.prevParagraph, MAX_NEIGHBOR_CHARS),
    nextParagraph: asString(raw.nextParagraph, MAX_NEIGHBOR_CHARS),
    paperTitle: asString(raw.paperTitle, 400),
    paperAbstract: asString(raw.paperAbstract, 3_000),
    glossary: asGlossary(raw.glossary),
    customPrompt: asString(raw.customPrompt, 500) || undefined,
  };
}

function ndjsonHeaders(cache: "HIT" | "MISS"): HeadersInit {
  return {
    "Content-Type": "application/x-ndjson; charset=utf-8",
    "Cache-Control": "no-store, no-transform",
    "X-Accel-Buffering": "no",
    "X-Cache": cache,
  };
}

export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "BAD_JSON", "Dữ liệu gửi lên không phải JSON hợp lệ.");
  }

  const payload = normalizePayload(body);
  if (!payload) {
    return jsonError(400, "BAD_INPUT", "Thiếu đoạn văn bản được chọn hoặc tham số mode/lang không hợp lệ.");
  }

  const rawBody = body as Record<string, unknown>;
  const rawSelection = typeof rawBody.selectedText === "string" ? rawBody.selectedText.trim() : "";
  if (rawSelection.length < SELECTION_MIN_CHARS || rawSelection.length > SELECTION_MAX_CHARS) {
    return jsonError(
      422,
      "SELECTION_LENGTH",
      payload.lang === "ja"
        ? `選択範囲は${SELECTION_MIN_CHARS}〜${SELECTION_MAX_CHARS.toLocaleString()}文字にしてください（現在${rawSelection.length}文字）。`
        : `Đoạn bôi đen cần dài ${SELECTION_MIN_CHARS}–${SELECTION_MAX_CHARS.toLocaleString("vi-VN")} ký tự (hiện tại ${rawSelection.length} ký tự).`
    );
  }

  const config = getLlmConfig();
  if (!config) {
    // Không có API key → dùng AI giả lập (mặc định của MVP, chạy hoàn toàn offline)
    return mockContextResponse(request, payload, rawBody);
  }

  const cacheKey = buildCacheKey([
    PROMPT_VERSION,
    config.model,
    payload.mode,
    payload.lang,
    payload.paragraphId,
    payload.selectedText,
    payload.customPrompt,
  ]);

  const cached = cacheGet(cacheKey);
  if (cached) {
    return new Response(cleanModelOutput(cached), {
      status: 200,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Cache": "HIT" },
    });
  }

  const messages = buildMessages(payload);
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };

      let fullText = "";
      try {
        for await (const delta of streamCompletion(messages, config, request.signal)) {
          fullText += delta;
          send({ type: "delta", text: delta });
        }

        if (fullText.trim()) {
          cacheSet(cacheKey, cleanModelOutput(fullText));
          send({ type: "done" });
        } else {
          send({ type: "error", code: "EMPTY", message: "AI không trả về nội dung. Vui lòng thử lại." });
        }
      } catch (error) {
        if (request.signal.aborted) return;

        const llmError =
          error instanceof LlmError
            ? error
            : new LlmError("Lỗi không xác định khi gọi dịch vụ AI.", "UPSTREAM", 500);

        if (fullText.trim()) {
          // Đã có một phần kết quả: giữ lại phần đã dịch và báo kết thúc sớm
          send({ type: "done", truncated: true });
        } else {
          send({ type: "error", code: llmError.code, message: llmError.message });
        }
      } finally {
        try {
          controller.close();
        } catch {
          // Stream đã đóng do client huỷ
        }
      }
    },
  });

  return new Response(stream, { status: 200, headers: ndjsonHeaders("MISS") });
}

/** Trả lời bằng engine giả lập: event "meta" (nguyên văn + nguồn) → stream nội dung → "done". */
async function mockContextResponse(
  request: Request,
  payload: ContextPayload,
  raw: Record<string, unknown>
): Promise<Response> {
  const options = readMockOptions(request);
  if (options.fail) {
    await sleep(jitter(700, options), request.signal).catch(() => undefined);
    return mockFailure();
  }
  const paperId = typeof raw.paperId === "string" ? raw.paperId : "";
  const paper = paperId ? await findPaperForContext(paperId, payload.lang) : null;
  const engineRequest = {
    mode: payload.mode,
    lang: payload.lang,
    selectedText: payload.selectedText,
    paragraph: payload.paragraph,
    section: payload.section,
    prevParagraph: payload.prevParagraph,
    nextParagraph: payload.nextParagraph,
    paragraphIndex: Math.max(0, toInteger(raw.paragraphIndex) ?? 0),
    customPrompt: payload.customPrompt,
  };
  const answer = payload.mode === "translate" ? buildTranslation(engineRequest, paper) : buildExplanation(engineRequest, paper);

  return ndjsonResponse(
    async (send) => {
      // "Thời gian suy nghĩ" trước token đầu tiên, tỉ lệ với độ dài đoạn chọn
      await sleep(jitter(450 + Math.min(900, payload.selectedText.length * 2), options), request.signal);
      send({
        type: "meta",
        quote: answer.quote,
        quality: answer.quality,
        terms: answer.terms,
        source: { section: payload.section, paragraphIndex: engineRequest.paragraphIndex, paragraphId: payload.paragraphId },
      });
      await streamText(send, answer.text, options, request.signal);
      if (!request.signal.aborted) send({ type: "done" });
    },
    request.signal,
    { "X-Cache": "MISS" }
  );
}
