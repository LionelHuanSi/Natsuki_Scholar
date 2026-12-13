import { dedupeKey, NOTE_MAX_CHARS, normalizeSavedRecord, type SavedExplanationRecord } from "@/lib/dataSchema";

/**
 * Lưu trữ lịch sử giải thích (课题② task 14) trong LocalStorage, theo từng bài báo.
 * - Chống trùng: cùng một đoạn văn bản trong cùng bài báo chỉ lưu một lần.
 * - Cho phép sửa ghi chú cá nhân (≤ 2.000 ký tự) và xoá mục.
 * - Tự chuyển đổi dữ liệu Phase 1 (khóa natsuki_mvp_saved_explanations) sang schema mới.
 */

const KEY = "natsuki_saved_explanations_v2";
const LEGACY_KEY = "natsuki_mvp_saved_explanations";

export type SaveResult =
  | { status: "saved"; list: SavedExplanationRecord[]; record: SavedExplanationRecord }
  | { status: "duplicate"; list: SavedExplanationRecord[]; record: SavedExplanationRecord }
  | { status: "invalid"; list: SavedExplanationRecord[]; reason: string };

function persist(list: SavedExplanationRecord[]): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // Storage đầy hoặc bị chặn: giữ dữ liệu trong bộ nhớ
  }
}

function migrateLegacy(): SavedExplanationRecord[] {
  try {
    const raw = window.localStorage.getItem(LEGACY_KEY);
    if (!raw) return [];
    const legacy = JSON.parse(raw) as Array<Record<string, unknown>>;
    return legacy
      .filter((item) => !String(item.id).startsWith("sample-"))
      .map((item, index) =>
        normalizeSavedRecord({
          ...item,
          keywordLabel: item.keywordLabel,
          keywordLabelJa: item.keywordLabelJa,
          createdAt: Date.now() - index * 60_000,
        })
      )
      .filter((item): item is SavedExplanationRecord => item !== null);
  } catch {
    return [];
  }
}

export function loadHistory(): SavedExplanationRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown[];
      return parsed.map(normalizeSavedRecord).filter((item): item is SavedExplanationRecord => item !== null);
    }
  } catch {
    // dữ liệu hỏng → bắt đầu lại
  }
  const migrated = migrateLegacy();
  if (migrated.length) persist(migrated);
  return migrated;
}

export function saveRecord(
  list: SavedExplanationRecord[],
  draft: Omit<SavedExplanationRecord, "id" | "createdAt" | "updatedAt" | "note"> & { note?: string }
): SaveResult {
  const selectedText = draft.selectedText.replace(/\s+/g, " ").trim();
  if (!selectedText) return { status: "invalid", list, reason: "EMPTY_SELECTION" };
  if (!draft.explanation.trim()) return { status: "invalid", list, reason: "EMPTY_EXPLANATION" };
  const note = (draft.note ?? "").slice(0, NOTE_MAX_CHARS);

  const key = dedupeKey(draft.paperId, selectedText);
  const existing = list.find((item) => dedupeKey(item.paperId, item.selectedText) === key);
  if (existing) return { status: "duplicate", list, record: existing };

  const now = Date.now();
  const record: SavedExplanationRecord = {
    ...draft,
    selectedText,
    note,
    id: `exp-${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: now,
    updatedAt: now,
  };
  const next = [record, ...list];
  persist(next);
  return { status: "saved", list: next, record };
}

export function updateNote(list: SavedExplanationRecord[], id: string, note: string): SavedExplanationRecord[] {
  const next = list.map((item) =>
    item.id === id ? { ...item, note: note.slice(0, NOTE_MAX_CHARS), updatedAt: Date.now() } : item
  );
  persist(next);
  return next;
}

export function removeRecord(list: SavedExplanationRecord[], id: string): SavedExplanationRecord[] {
  const next = list.filter((item) => item.id !== id);
  persist(next);
  return next;
}

export function isSaved(list: SavedExplanationRecord[], paperId: string, selectedText: string): boolean {
  const key = dedupeKey(paperId, selectedText);
  return list.some((item) => dedupeKey(item.paperId, item.selectedText) === key);
}

/** Tìm kiếm + lọc theo bài báo, mới nhất lên đầu (task 15). */
export function queryHistory(list: SavedExplanationRecord[], search: string, paperId: string): SavedExplanationRecord[] {
  const needle = search.trim().toLowerCase();
  return list
    .filter((item) => !paperId || item.paperId === paperId)
    .filter(
      (item) =>
        !needle ||
        item.selectedText.toLowerCase().includes(needle) ||
        item.explanation.toLowerCase().includes(needle) ||
        item.note.toLowerCase().includes(needle) ||
        item.paperTitle.toLowerCase().includes(needle)
    )
    .sort((a, b) => b.createdAt - a.createdAt);
}
