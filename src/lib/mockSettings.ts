/**
 * Cấu hình "AI giả lập" phía trình duyệt — dùng trong buổi demo để tái hiện
 * phản hồi chậm hoặc lỗi kết nối mà không cần ngắt mạng thật.
 */
export type MockLatency = "fast" | "normal" | "slow";

export interface MockSettings {
  latency: MockLatency;
  /** Lần gọi AI kế tiếp sẽ trả lỗi 503 (tự tắt sau khi dùng). */
  failNext: boolean;
}

const KEY = "natsuki_mock_settings";
const DEFAULTS: MockSettings = { latency: "normal", failNext: false };
const listeners = new Set<(settings: MockSettings) => void>();

export function readMockSettings(): MockSettings {
  if (typeof window === "undefined") return DEFAULTS;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as Partial<MockSettings>;
    return {
      latency: parsed.latency === "fast" || parsed.latency === "slow" ? parsed.latency : "normal",
      failNext: parsed.failNext === true,
    };
  } catch {
    return DEFAULTS;
  }
}

export function writeMockSettings(next: MockSettings): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // bỏ qua khi trình duyệt chặn storage
  }
  listeners.forEach((listener) => listener(next));
}

export function subscribeMockSettings(listener: (settings: MockSettings) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Header gửi kèm mỗi request AI; "failNext" chỉ áp dụng cho đúng một request. */
export function consumeMockHeaders(): Record<string, string> {
  const settings = readMockSettings();
  const headers: Record<string, string> = { "x-mock-latency": settings.latency };
  if (settings.failNext) {
    headers["x-mock-fail"] = "1";
    writeMockSettings({ ...settings, failNext: false });
  }
  return headers;
}
