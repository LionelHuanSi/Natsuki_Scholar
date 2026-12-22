/**
 * Giữ giao diện tương thích cho các client hiện có nhưng KHÔNG còn lộ bất kỳ
 * tùy chọn "giả lập demo" hay lỗi 503 nhân tạo nào ra UI người dùng.
 * Tốc độ phản hồi luôn ở mức mặc định tự nhiên ("normal").
 */
export type MockLatency = "fast" | "normal" | "slow";

export interface MockSettings {
  latency: MockLatency;
  failNext: boolean;
}

const DEFAULTS: MockSettings = { latency: "normal", failNext: false };

export function readMockSettings(): MockSettings {
  return DEFAULTS;
}

export function writeMockSettings(_next: MockSettings): void {
  // Đã vô hiệu hóa: không cho phép thay đổi chế độ demo từ UI.
}

export function subscribeMockSettings(_listener: (settings: MockSettings) => void): () => void {
  return () => undefined;
}

export function consumeMockHeaders(): Record<string, string> {
  return { "x-mock-latency": "normal" };
}
