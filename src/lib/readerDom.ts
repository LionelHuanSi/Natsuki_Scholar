/**
 * Tiện ích DOM cho trình đọc: nhảy tới đoạn gốc + giữ vị trí cuộn khi đổi bố cục.
 */

const BLOCK_SELECTOR = "p, li, blockquote, figcaption, h1, h2, h3, h4, td, div[data-caption]";

function norm(text: string): string {
  return text.replace(/\s+/g, " ").replace(/[“”]/g, '"').replace(/[’]/g, "'").trim().toLowerCase();
}

/**
 * Tìm phần tử chứa câu trích dẫn (ưu tiên khớp nội dung, dự phòng theo số thứ tự đoạn),
 * cuộn mượt tới giữa khung đọc và tô vàng 3 giây (课题② task 12).
 */
export function jumpToSource(root: HTMLElement | null, quote: string, paragraphIndex = 0): boolean {
  if (!root) return false;
  const blocks = Array.from(root.querySelectorAll<HTMLElement>(BLOCK_SELECTOR));
  const target = norm(quote);
  const probes = [target, target.slice(0, 80), target.slice(0, 40)].filter((probe) => probe.length >= 4);

  let match: HTMLElement | undefined;
  for (const probe of probes) {
    // Lấy phần tử sâu nhất (ngắn nhất) chứa đoạn trích để tô đúng đoạn văn, không tô cả cột
    const candidates = blocks.filter((el) => norm(el.textContent || "").includes(probe));
    if (candidates.length) {
      match = candidates.sort((a, b) => (a.textContent || "").length - (b.textContent || "").length)[0];
      break;
    }
  }
  if (!match && paragraphIndex > 0) {
    const paragraphs = Array.from(root.querySelectorAll<HTMLElement>("p, li, blockquote, figcaption")).filter((el) => !el.closest("[data-no-count]"));
    match = paragraphs[paragraphIndex - 1];
  }
  if (!match) return false;

  match.scrollIntoView({ behavior: "smooth", block: "center" });
  match.classList.remove("source-flash");
  // Ép trình duyệt khởi động lại animation nếu bấm liên tiếp
  void match.offsetWidth;
  match.classList.add("source-flash");
  window.setTimeout(() => match?.classList.remove("source-flash"), 3100);
  return true;
}

export interface ScrollAnchor {
  element: HTMLElement;
  offset: number;
}

/** Ghi nhớ đoạn đang ở đầu khung nhìn để khôi phục sau khi bố cục thay đổi (mở/đóng cột). */
export function captureAnchor(container: HTMLElement | null): ScrollAnchor | null {
  if (!container) return null;
  const top = container.getBoundingClientRect().top;
  const blocks = Array.from(container.querySelectorAll<HTMLElement>(BLOCK_SELECTOR));
  const element =
    blocks.find((el) => el.getBoundingClientRect().top >= top - 1) ?? blocks.find((el) => el.getBoundingClientRect().bottom > top + 4);
  return element ? { element, offset: element.getBoundingClientRect().top - top } : null;
}

export function restoreAnchor(container: HTMLElement | null, anchor: ScrollAnchor | null): void {
  if (!container || !anchor || !anchor.element.isConnected) return;
  const top = container.getBoundingClientRect().top;
  const delta = anchor.element.getBoundingClientRect().top - top - anchor.offset;
  container.scrollTop += delta;
}
