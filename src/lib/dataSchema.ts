/**
 * JSON schema dùng chung cho cây từ khóa, trình đọc bài báo và lịch sử giải thích.
 * Mọi dữ liệu đi vào giao diện (mock data, API giả lập, dữ liệu LocalStorage) đều qua các hàm
 * chuẩn hoá ở đây để tránh lỗi "năm là chuỗi", "điểm liên quan vượt 100"... khi lọc.
 */

export const YEAR_MIN = 1990;
export const YEAR_MAX = 2026;
export const NOTE_MAX_CHARS = 2000;
export const TERM_MAX_CHARS = 200;
export const SELECTION_MIN_CHARS = 2;
export const SELECTION_MAX_CHARS = 2000;

export interface PaperCardDTO {
  id: string;
  title: string;
  authors: string;
  year: number;
  venue: string;
  /** Mức độ liên quan của bài báo với từ khóa cha (0–100). */
  relevanceScore: number;
  abstract: string;
  /** Tóm tắt một câu (do "AI" sinh) hiển thị trên thẻ bài báo. */
  summaryVi: string;
  summaryJa: string;
  ranking: string;
  citations: number;
  sourceUrl: string;
  pdfUrl: string;
  keyFindings?: string[];
  keyFindingsJa?: string[];
  pageCount?: number;
}

export interface KeywordDTO {
  id: string;
  labelEn: string;
  labelVi: string;
  labelJa: string;
  level: string;
  levelJa: string;
  relevanceScore: number;
  explanation: string;
  explanationJa: string;
  selectionReason: string;
  selectionReasonJa: string;
  academicContext: string;
  academicContextJa: string;
  searchQuery: string;
  papers: PaperCardDTO[];
}

export interface TopicDTO {
  key: string;
  title: string;
  titleJa: string;
  subDomain: string;
  subDomainJa: string;
  keywords: KeywordDTO[];
}

export interface SavedHighlightPage {
  pageNumber: number;
  rects: Array<{ left: number; top: number; width: number; height: number }>;
}

/** Lịch sử giải thích lưu trong LocalStorage (schema v2). */
export interface SavedExplanationRecord {
  id: string;
  paperId: string;
  paperTitle: string;
  topicKey: string;
  keywordId: string;
  keywordLabel: string;
  keywordLabelJa: string;
  selectedText: string;
  /** Đoạn nguyên văn chứa vùng bôi đen (dùng để cuộn tới đúng chỗ). */
  quote: string;
  section: string;
  paragraphIndex: number;
  mode: "explain" | "translate";
  explanation: string;
  lang: "vi" | "ja";
  note: string;
  createdAt: number;
  updatedAt: number;
  /** Tọa độ chuẩn hóa 0..1 theo từng trang PDF để khôi phục chính xác 100% vùng tô vàng. */
  highlights?: SavedHighlightPage[];
}

export interface ValidationIssue {
  path: string;
  message: string;
}

/** Ép giá trị về số nguyên; trả null nếu không thể (ví dụ "2O24", "", NaN). */
export function toInteger(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? Math.round(value) : null;
  if (typeof value === "string") {
    const trimmed = value.trim().replace(/%$/, "");
    if (!/^-?\d+(\.\d+)?$/.test(trimmed)) return null;
    return Math.round(Number(trimmed));
  }
  return null;
}

export function normalizeYear(value: unknown, path: string, issues: ValidationIssue[]): number {
  const year = toInteger(value);
  if (year === null) {
    issues.push({ path, message: `Năm xuất bản không phải số: ${JSON.stringify(value)}` });
    return YEAR_MIN;
  }
  if (year < YEAR_MIN || year > YEAR_MAX) {
    issues.push({ path, message: `Năm xuất bản ${year} nằm ngoài khoảng ${YEAR_MIN}–${YEAR_MAX}` });
    return Math.min(YEAR_MAX, Math.max(YEAR_MIN, year));
  }
  return year;
}

export function normalizeScore(value: unknown, path: string, issues: ValidationIssue[], fallback = 0): number {
  const score = toInteger(value);
  if (score === null) {
    issues.push({ path, message: `Điểm liên quan không phải số: ${JSON.stringify(value)}` });
    return fallback;
  }
  if (score < 0 || score > 100) {
    issues.push({ path, message: `Điểm liên quan ${score} nằm ngoài khoảng 0–100` });
    return Math.min(100, Math.max(0, score));
  }
  return score;
}

function str(value: unknown): string {
  return typeof value === "string" ? value : value == null ? "" : String(value);
}

export function normalizePaperCard(raw: Record<string, unknown>, path: string, issues: ValidationIssue[]): PaperCardDTO {
  const id = str(raw.id);
  if (!id) issues.push({ path: `${path}.id`, message: "Thiếu mã bài báo" });
  const title = str(raw.title);
  if (!title) issues.push({ path: `${path}.title`, message: "Thiếu tiêu đề bài báo" });
  return {
    id,
    title,
    authors: str(raw.authors),
    year: normalizeYear(raw.year, `${path}.year`, issues),
    venue: str(raw.venue),
    relevanceScore: normalizeScore(raw.relevanceScore, `${path}.relevanceScore`, issues, 50),
    abstract: str(raw.abstract),
    summaryVi: str(raw.summaryVi),
    summaryJa: str(raw.summaryJa),
    ranking: str(raw.ranking),
    citations: Math.max(0, toInteger(raw.citations) ?? 0),
    sourceUrl: str(raw.sourceUrl),
    pdfUrl: str(raw.pdfUrl),
  };
}

/** Kiểm tra một bản ghi lịch sử đọc từ LocalStorage; trả null nếu hỏng. */
export function normalizeSavedRecord(raw: unknown): SavedExplanationRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const selectedText = str(r.selectedText).trim();
  const explanation = str(r.explanation);
  const paperId = str(r.paperId);
  if (!selectedText || !paperId || !str(r.id)) return null;
  const createdAt = toInteger(r.createdAt) ?? Date.now();
  const rawHighlights = Array.isArray(r.highlights) ? r.highlights : [];
  const highlights: SavedHighlightPage[] = [];
  for (const h of rawHighlights) {
    if (!h || typeof h !== "object") continue;
    const pageNumber = toInteger((h as Record<string, unknown>).pageNumber) ?? 0;
    const rawRects = (h as Record<string, unknown>).rects;
    if (pageNumber < 1 || !Array.isArray(rawRects)) continue;
    const rects = rawRects
      .map((rect) => {
        if (!rect || typeof rect !== "object") return null;
        const rc = rect as Record<string, unknown>;
        const left = Number(rc.left);
        const top = Number(rc.top);
        const width = Number(rc.width);
        const height = Number(rc.height);
        if (![left, top, width, height].every(Number.isFinite) || width <= 0 || height <= 0) return null;
        return {
          left: Math.min(1, Math.max(0, left)),
          top: Math.min(1, Math.max(0, top)),
          width: Math.min(1, width),
          height: Math.min(1, height),
        };
      })
      .filter((x): x is { left: number; top: number; width: number; height: number } => x !== null);
    if (rects.length > 0) highlights.push({ pageNumber, rects });
  }

  return {
    id: str(r.id),
    paperId,
    paperTitle: str(r.paperTitle),
    topicKey: str(r.topicKey) || "pest-vision",
    keywordId: str(r.keywordId),
    keywordLabel: str(r.keywordLabel),
    keywordLabelJa: str(r.keywordLabelJa),
    selectedText,
    quote: str(r.quote) || selectedText,
    section: str(r.section),
    paragraphIndex: toInteger(r.paragraphIndex) ?? 0,
    mode: r.mode === "translate" ? "translate" : "explain",
    explanation,
    lang: r.lang === "ja" ? "ja" : "vi",
    note: str(r.note).slice(0, NOTE_MAX_CHARS),
    createdAt,
    updatedAt: toInteger(r.updatedAt) ?? createdAt,
    ...(highlights.length > 0 ? { highlights } : {}),
  };
}

/** Khóa chống trùng: cùng một đoạn văn bản trong cùng một bài báo. */
export function dedupeKey(paperId: string, selectedText: string): string {
  return `${paperId}::${selectedText.replace(/\s+/g, " ").trim().toLowerCase()}`;
}
