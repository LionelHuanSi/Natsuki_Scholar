/**
 * Trích ngữ cảnh đọc hiểu ngay tại thời điểm bôi đen:
 * đoạn văn chứa đoạn được chọn, tên mục gần nhất và 1 đoạn trước/sau.
 * Chạy hoàn toàn ở client nên không cần thay đổi cấu trúc dữ liệu bài báo.
 */

export interface SelectionContext {
  selectedText: string;
  paragraph: string;
  paragraphId: string;
  section: string;
  prevParagraph: string;
  nextParagraph: string;
  /** Số thứ tự đoạn (1-based) trong trình đọc — dùng cho nhãn trích dẫn "[Nguồn: Đoạn X]". */
  paragraphIndex: number;
}

/** Thuộc tính đánh dấu vùng trình đọc bài báo để đếm số thứ tự đoạn. */
export const READER_ROOT_ATTR = "data-reader-root";
const PARAGRAPH_SELECTOR = "p, li, blockquote, figcaption";

function paragraphIndexOf(block: HTMLElement): number {
  const root = block.closest(`[${READER_ROOT_ATTR}]`);
  if (!root) return 0;
  const blocks = Array.from(root.querySelectorAll(PARAGRAPH_SELECTOR)).filter((el) => !el.closest("[data-no-count]"));
  const index = blocks.findIndex((el) => el === block || el.contains(block) || block.contains(el));
  return index >= 0 ? index + 1 : 0;
}

const BLOCK_TAGS = new Set([
  "P",
  "LI",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "BLOCKQUOTE",
  "FIGCAPTION",
  "TD",
  "DD",
  "DT",
]);

const HEADING_SELECTOR = "h1, h2, h3, h4, h5, h6";
const CAPTION_PREFIX = /^(fig\.?|figure|table|hình|bảng|図|表)\b/i;
const HEADING_PATTERN = /^\d+(\.\d+)*\.?\s/;
/** Metadata (tác giả, đơn vị, DOI, bản quyền) không phải đoạn thân bài → bỏ qua khi chọn đoạn lân cận. */
const NON_BODY_PATTERN =
  /(@|doi\.org|https?:\/\/|\b(?:University|College|Institute|Department|Laboratory|Corresponding author|Open Access)\b|Vol\.\s*\d)/i;
const MIN_NEIGHBOR_CHARS = 40;
const SENTENCE_END = /[.!?](\s|$)/;
const MAX_PARAGRAPH_CHARS = 4000;

function normalize(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/** Ký tự thuộc một "từ": chữ (kể cả dấu tiếng Việt), số, gạch nối, nháy đơn. */
const WORD_CHAR = new RegExp("[\\p{L}\\p{N}_'’-]", "u");

function isWordChar(char: string | undefined): boolean {
  return !!char && WORD_CHAR.test(char);
}

/**
 * Người dùng hay kéo chuột cắt giữa chữ ("in agri"). Nới hai đầu range ra ranh giới từ
 * để đoạn gửi AI luôn là một từ trọn vẹn và phần highlight cũng hiển thị đúng như vậy.
 */
function expandRangeToWordBoundaries(range: Range): boolean {
  let changed = false;

  const startNode = range.startContainer;
  if (startNode.nodeType === Node.TEXT_NODE) {
    const text = startNode.nodeValue ?? "";
    let offset = range.startOffset;
    if (offset > 0 && offset < text.length && isWordChar(text[offset - 1]) && isWordChar(text[offset])) {
      while (offset > 0 && isWordChar(text[offset - 1])) offset -= 1;
      range.setStart(startNode, offset);
      changed = true;
    }
  }

  const endNode = range.endContainer;
  if (endNode.nodeType === Node.TEXT_NODE) {
    const text = endNode.nodeValue ?? "";
    let offset = range.endOffset;
    if (offset > 0 && offset < text.length && isWordChar(text[offset - 1]) && isWordChar(text[offset])) {
      while (offset < text.length && isWordChar(text[offset])) offset += 1;
      range.setEnd(endNode, offset);
      changed = true;
    }
  }

  return changed;
}

/** Hash ngắn, ổn định theo nội dung — dùng làm paragraphId cho cache. */
function shortHash(input: string): string {
  let hash = 5381;
  for (let index = 0; index < input.length; index += 1) {
    hash = ((hash << 5) + hash + input.charCodeAt(index)) | 0;
  }
  return (hash >>> 0).toString(36);
}

function closestBlock(node: Node | null): HTMLElement | null {
  let element: Element | null = node instanceof Element ? node : node?.parentElement ?? null;

  while (element) {
    if (BLOCK_TAGS.has(element.tagName)) return element as HTMLElement;
    element = element.parentElement;
  }

  return null;
}

function findSectionHeading(block: HTMLElement, boundary: Element | null): string {
  let node: Element | null = block;

  for (let depth = 0; node && depth < 8; depth += 1) {
    let sibling: Element | null = node.previousElementSibling;

    while (sibling) {
      if (HEADING_SELECTOR.split(", ").includes(sibling.tagName.toLowerCase())) {
        return normalize(sibling.textContent ?? "");
      }
      const nested = sibling.querySelector(HEADING_SELECTOR);
      if (nested) return normalize(nested.textContent ?? "");
      sibling = sibling.previousElementSibling;
    }

    node = node.parentElement;
    if (!node || node === boundary || node.tagName === "BODY") break;
  }

  return "";
}

function findNeighborParagraph(block: HTMLElement, direction: -1 | 1, boundary: Element | null): string {
  let node: Element | null = block;

  for (let depth = 0; node && depth < 6; depth += 1) {
    let sibling = direction === -1 ? node.previousElementSibling : node.nextElementSibling;

    while (sibling) {
      const candidates: Element[] = [];
      if (sibling.tagName === "P") candidates.push(sibling);
      candidates.push(...Array.from(sibling.querySelectorAll("p")));

      const ordered = direction === -1 ? candidates.reverse() : candidates;
      for (const candidate of ordered) {
        const text = normalize(candidate.textContent ?? "");
        if (
          text.length >= MIN_NEIGHBOR_CHARS &&
          SENTENCE_END.test(text) &&
          !CAPTION_PREFIX.test(text) &&
          !NON_BODY_PATTERN.test(text)
        ) {
          return text;
        }
      }

      sibling = direction === -1 ? sibling.previousElementSibling : sibling.nextElementSibling;
    }

    node = node.parentElement;
    if (!node || node === boundary || node.tagName === "BODY") break;
  }

  return "";
}

function isHeadingEntry(text: string): boolean {
  const clean = normalize(text);
  return clean.length < 120 && (HEADING_PATTERN.test(clean) || !/[.!?]$/.test(clean));
}

/** Fallback khi không lấy được DOM (ví dụ click chip thuật ngữ): dò ngược trong paper.paragraphs. */
export function buildContextFromText(text: string, paragraphs: string[] = []): SelectionContext {
  const selectedText = normalize(text);
  const index = paragraphs.findIndex((paragraph) =>
    normalize(paragraph).toLowerCase().includes(selectedText.toLowerCase())
  );

  if (index === -1) {
    return {
      selectedText,
      paragraph: selectedText,
      paragraphId: shortHash(selectedText),
      section: "",
      prevParagraph: "",
      nextParagraph: "",
      paragraphIndex: 0,
    };
  }

  const paragraph = normalize(paragraphs[index]);

  let section = "";
  for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
    if (isHeadingEntry(paragraphs[cursor])) {
      section = normalize(paragraphs[cursor]);
      break;
    }
  }

  const findNeighbor = (direction: -1 | 1): string => {
    for (let cursor = index + direction; cursor >= 0 && cursor < paragraphs.length; cursor += direction) {
      const candidate = normalize(paragraphs[cursor]);
      if (
        !isHeadingEntry(candidate) &&
        candidate.length >= MIN_NEIGHBOR_CHARS &&
        SENTENCE_END.test(candidate) &&
        !NON_BODY_PATTERN.test(candidate)
      ) {
        return candidate;
      }
    }
    return "";
  };

  return {
    selectedText,
    paragraph,
    paragraphId: shortHash(`${section}|${paragraph}`),
    section,
    prevParagraph: findNeighbor(-1),
    nextParagraph: findNeighbor(1),
    paragraphIndex: index + 1,
  };
}

/** Đọc selection hiện tại của trình duyệt và dựng ngữ cảnh đầy đủ. */
export function extractSelectionContext(paragraphs: string[] = [], maxChars = Infinity): SelectionContext | null {
  if (typeof window === "undefined") return null;

  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return null;

  const range = selection.getRangeAt(0);
  // Chỉ nhận selection nằm trong trình đọc bài báo
  const anchor = range.commonAncestorContainer instanceof Element ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement;
  if (anchor && !anchor.closest(`[${READER_ROOT_ATTR}]`)) return null;
  if (selection.toString().length > maxChars) {
    const text = normalize(selection.toString());
    return { selectedText: text, paragraph: "", paragraphId: shortHash(text), section: "", prevParagraph: "", nextParagraph: "", paragraphIndex: 0 };
  }
  if (expandRangeToWordBoundaries(range)) {
    // Cập nhật luôn highlight để người dùng thấy đoạn đã được nới ra
    selection.removeAllRanges();
    selection.addRange(range);
  }

  const selectedText = normalize(selection.toString());
  if (selectedText.length < 2) return null;

  const block = closestBlock(range.startContainer);
  const boundary = block?.closest("section") ?? null;
  const paragraph = block ? normalize(block.textContent ?? "") : "";

  if (block && paragraph.length >= 2 && paragraph.length <= MAX_PARAGRAPH_CHARS) {
    const section = findSectionHeading(block, boundary);
    return {
      selectedText,
      paragraph,
      paragraphId: shortHash(`${section}|${paragraph}`),
      section,
      prevParagraph: findNeighborParagraph(block, -1, boundary),
      nextParagraph: findNeighborParagraph(block, 1, boundary),
      paragraphIndex: paragraphIndexOf(block),
    };
  }

  return buildContextFromText(selectedText, paragraphs);
}

/** Chuẩn hoá text để so sánh selection hiện tại với text do chip thuật ngữ truyền vào. */
export function normalizeSelectionText(text: string): string {
  return normalize(text);
}
