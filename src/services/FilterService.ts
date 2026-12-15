import { AcademicPaper } from "@/models/AcademicPaper";
import { KeywordNode } from "@/models/KeywordNode";
import type { ResearchTopicData } from "@/repositories/ResearchTopicRepository";
import { YEAR_MAX, YEAR_MIN } from "@/lib/dataSchema";

/**
 * Logic lọc cây từ khóa theo năm công bố và mức độ liên quan (课题① task 3)
 * và logic đề xuất bài báo nền tảng gắn với bộ lọc (task 8).
 * Viết dạng hàm thuần để cây từ khóa, danh sách đề xuất và workspace dùng chung một nguồn sự thật.
 */

export type YearMode = "all" | "recent5" | "custom";

export interface KeywordFilters {
  yearMode: YearMode;
  yearFrom: number;
  yearTo: number;
  /** Độ liên quan tối thiểu (0–100). */
  minRelevance: number;
}

export const CURRENT_YEAR = YEAR_MAX;
export const DEFAULT_FILTERS: KeywordFilters = { yearMode: "all", yearFrom: 2016, yearTo: CURRENT_YEAR, minRelevance: 0 };
export const MAX_RECOMMENDATIONS = 10;

export interface FilterValidation {
  ok: boolean;
  error?: "YEAR_ORDER" | "YEAR_RANGE";
}

export function validateFilters(filters: KeywordFilters): FilterValidation {
  if (filters.yearMode !== "custom") return { ok: true };
  const { yearFrom, yearTo } = filters;
  if (!Number.isInteger(yearFrom) || !Number.isInteger(yearTo) || yearFrom < YEAR_MIN || yearTo > YEAR_MAX) {
    return { ok: false, error: "YEAR_RANGE" };
  }
  if (yearFrom > yearTo) return { ok: false, error: "YEAR_ORDER" };
  return { ok: true };
}

export function clampRelevance(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
}

/** Khoảng năm hiệu lực của bộ lọc (bộ lọc sai sẽ không lọc gì để tránh trống màn hình). */
export function effectiveYearRange(filters: KeywordFilters): [number, number] {
  if (filters.yearMode === "recent5") return [CURRENT_YEAR - 4, CURRENT_YEAR];
  if (filters.yearMode === "custom" && validateFilters(filters).ok) return [filters.yearFrom, filters.yearTo];
  return [YEAR_MIN, YEAR_MAX];
}

export function isFilterActive(filters: KeywordFilters): boolean {
  return filters.yearMode !== "all" || filters.minRelevance > 0;
}

/** Bài báo đề xuất cho một từ khóa: lọc năm + độ liên quan, sắp xếp liên quan ↓ rồi năm ↓, tối đa 10. */
export function recommendPapers(keyword: KeywordNode, filters: KeywordFilters): AcademicPaper[] {
  const [from, to] = effectiveYearRange(filters);
  const minRelevance = clampRelevance(filters.minRelevance);
  return keyword.papers
    .filter((paper) => paper.year >= from && paper.year <= to && keyword.getPaperRelevance(paper.id) >= minRelevance)
    .sort((a, b) => keyword.getPaperRelevance(b.id) - keyword.getPaperRelevance(a.id) || b.year - a.year || a.title.localeCompare(b.title))
    .slice(0, MAX_RECOMMENDATIONS);
}

export interface FilteredKeyword {
  node: KeywordNode;
  /** Vị trí gốc trong chủ đề — giữ màu nhánh ổn định khi lọc. */
  colorIndex: number;
  papers: AcademicPaper[];
}

/**
 * Lọc toàn bộ cây: một từ khóa được giữ lại khi chính nó đạt ngưỡng liên quan
 * và còn ít nhất một bài báo thỏa điều kiện năm + liên quan. Trả mảng rỗng = empty state hợp lệ.
 */
export function filterTopic(topic: ResearchTopicData, filters: KeywordFilters): FilteredKeyword[] {
  const minRelevance = clampRelevance(filters.minRelevance);
  return topic.keywords
    .map((node, colorIndex) => ({ node, colorIndex, papers: recommendPapers(node, filters) }))
    .filter((item) => item.node.relevanceScore >= minRelevance && item.papers.length > 0)
    .sort((a, b) => b.node.relevanceScore - a.node.relevanceScore);
}
