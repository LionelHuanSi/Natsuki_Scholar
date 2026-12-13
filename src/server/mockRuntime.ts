/**
 * Hạ tầng cho "AI giả lập": độ trễ mạng, streaming từng cụm chữ, lỗi giả lập.
 * Client gửi kèm header để người demo chủ động tái hiện tình huống chậm / mất kết nối:
 *   x-mock-latency: fast | normal | slow
 *   x-mock-fail: 1   (lần gọi này trả lỗi 503 như khi dịch vụ AI quá tải)
 */

export type MockLatency = "fast" | "normal" | "slow";

export interface MockOptions {
  latency: MockLatency;
  fail: boolean;
}

const FACTOR: Record<MockLatency, number> = { fast: 0.35, normal: 1, slow: 3.2 };

export function readMockOptions(request: Request): MockOptions {
  const raw = request.headers.get("x-mock-latency");
  const latency: MockLatency = raw === "fast" || raw === "slow" ? raw : "normal";
  return { latency, fail: request.headers.get("x-mock-fail") === "1" };
}

/** Độ trễ có dao động nhẹ (±25%) để không lặp lại máy móc. */
export function jitter(baseMs: number, options: MockOptions): number {
  const variance = 0.75 + Math.random() * 0.5;
  return Math.round(baseMs * FACTOR[options.latency] * variance);
}

export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException("Aborted", "AbortError"));
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export type NdjsonSend = (event: Record<string, unknown>) => void;

/** Tạo response NDJSON; hàm run gửi từng event, client đọc dần như stream của LLM thật. */
export function ndjsonResponse(
  run: (send: NdjsonSend) => Promise<void>,
  signal: AbortSignal,
  extraHeaders: HeadersInit = {}
): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send: NdjsonSend = (event) => {
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        } catch {
          // client đã đóng kết nối
        }
      };
      try {
        await run(send);
      } catch (error) {
        if (!signal.aborted) {
          send({ type: "error", code: "MOCK_INTERNAL", message: error instanceof Error ? error.message : "Lỗi giả lập." });
        }
      } finally {
        try {
          controller.close();
        } catch {
          // đã đóng
        }
      }
    },
  });
  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
      "X-Mock-AI": "1",
      ...extraHeaders,
    },
  });
}

/** Chia văn bản thành các cụm 1–3 từ (giữ nguyên xuống dòng) để mô phỏng token streaming. */
export function chunkForStreaming(text: string): string[] {
  const pieces = text.match(/\S+\s*|\n/g) ?? [text];
  const chunks: string[] = [];
  let buffer = "";
  let words = 0;
  const target = () => 1 + Math.floor(Math.random() * 3);
  let size = target();
  for (const piece of pieces) {
    buffer += piece;
    words += 1;
    if (words >= size || piece.includes("\n")) {
      chunks.push(buffer);
      buffer = "";
      words = 0;
      size = target();
    }
  }
  if (buffer) chunks.push(buffer);
  return chunks;
}

export async function streamText(
  send: NdjsonSend,
  text: string,
  options: MockOptions,
  signal: AbortSignal
): Promise<void> {
  for (const chunk of chunkForStreaming(text)) {
    if (signal.aborted) return;
    send({ type: "delta", text: chunk });
    await sleep(jitter(28, options), signal);
  }
}

export function mockFailure(): Response {
  return Response.json(
    { code: "UPSTREAM", message: "Dịch vụ AI đang quá tải (lỗi giả lập 503). Vui lòng thử lại." },
    { status: 503, headers: { "Cache-Control": "no-store", "X-Mock-AI": "1" } }
  );
}
