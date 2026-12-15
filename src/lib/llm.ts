import type { ChatMessage } from "./prompts";

/**
 * Client tối giản cho mọi API tương thích OpenAI (Groq, Gemini free, OpenRouter, Ollama...).
 * Chỉ chạy ở server (API route) — API key không bao giờ lộ ra frontend.
 */

export type LlmErrorCode = "NO_KEY" | "AUTH" | "QUOTA" | "TIMEOUT" | "UPSTREAM" | "NETWORK";

export class LlmError extends Error {
  constructor(
    message: string,
    public readonly code: LlmErrorCode,
    public readonly status: number = 500
  ) {
    super(message);
    this.name = "LlmError";
  }
}

export interface LlmConfig {
  baseUrl: string;
  model: string;
  apiKey: string;
  timeoutMs: number;
  temperature: number;
}

const DEFAULT_BASE_URL = "https://api.groq.com/openai/v1";
const DEFAULT_MODEL = "openai/gpt-oss-120b";
const DEFAULT_TIMEOUT_MS = 30_000;
const DEFAULT_TEMPERATURE = 0.2;

function toNumber(value: string | undefined, fallback: number, min: number, max: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

/** Đọc cấu hình từ biến môi trường; trả null khi chưa có key (app sẽ dùng chế độ offline). */
export function getLlmConfig(): LlmConfig | null {
  const apiKey = (process.env.LLM_API_KEY ?? "").trim();
  if (!apiKey) return null;

  const baseUrl = (process.env.LLM_BASE_URL ?? DEFAULT_BASE_URL).trim().replace(/\/+$/, "");
  const model = (process.env.LLM_MODEL ?? DEFAULT_MODEL).trim() || DEFAULT_MODEL;

  return {
    baseUrl,
    model,
    apiKey,
    timeoutMs: toNumber(process.env.LLM_TIMEOUT_MS, DEFAULT_TIMEOUT_MS, 3_000, 120_000),
    temperature: toNumber(process.env.LLM_TEMPERATURE, DEFAULT_TEMPERATURE, 0, 1),
  };
}

function mapHttpError(status: number, detail: string, model: string): LlmError {
  const suffix = detail ? ` (${detail})` : "";
  if (status === 401 || status === 403) {
    return new LlmError(`API key không hợp lệ hoặc không có quyền gọi model${suffix}.`, "AUTH", 502);
  }
  if (status === 429) {
    return new LlmError(
      "Đã chạm giới hạn miễn phí của nhà cung cấp AI. Vui lòng thử lại sau ít phút hoặc đổi LLM_MODEL/LLM_BASE_URL.",
      "QUOTA",
      429
    );
  }
  if (status === 404) {
    return new LlmError(`Không tìm thấy model "${model}" tại LLM_BASE_URL đã cấu hình${suffix}.`, "UPSTREAM", 502);
  }
  return new LlmError(`Dịch vụ AI trả về lỗi ${status}${suffix}.`, "UPSTREAM", 502);
}

async function readErrorDetail(response: Response): Promise<string> {
  try {
    const raw = await response.text();
    const clean = raw.replace(/\s+/g, " ").trim();
    return clean.slice(0, 300);
  } catch {
    return "";
  }
}

/**
 * Gọi /chat/completions với stream=true và phát từng đoạn text.
 * Hỗ trợ timeout nội bộ và huỷ từ phía client (externalSignal).
 */
export async function* streamCompletion(
  messages: ChatMessage[],
  config: LlmConfig,
  externalSignal?: AbortSignal
): AsyncGenerator<string, void, unknown> {
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, config.timeoutMs);

  const forwardAbort = () => controller.abort();
  externalSignal?.addEventListener("abort", forwardAbort);

  try {
    const response = await fetch(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        messages,
        temperature: config.temperature,
        stream: true,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const detail = await readErrorDetail(response);
      throw mapHttpError(response.status, detail, config.model);
    }
    if (!response.body) {
      throw new LlmError("Dịch vụ AI không trả về nội dung.", "UPSTREAM", 502);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const data = trimmed.slice(5).trim();
        if (!data || data === "[DONE]") continue;

        try {
          const parsed = JSON.parse(data) as {
            choices?: Array<{ delta?: { content?: string | null } }>;
          };
          const delta = parsed.choices?.[0]?.delta?.content;
          if (typeof delta === "string" && delta.length > 0) {
            yield delta;
          }
        } catch {
          // Bỏ qua các dòng keep-alive hoặc JSON không đầy đủ
        }
      }
    }
  } catch (error) {
    if (error instanceof LlmError) throw error;
    if (externalSignal?.aborted) throw error;
    if (timedOut) {
      throw new LlmError(
        `AI phản hồi quá ${Math.round(config.timeoutMs / 1000)} giây. Vui lòng thử lại với đoạn ngắn hơn.`,
        "TIMEOUT",
        504
      );
    }
    throw new LlmError("Không kết nối được tới dịch vụ AI. Kiểm tra LLM_BASE_URL và kết nối mạng.", "NETWORK", 502);
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener("abort", forwardAbort);
  }
}
