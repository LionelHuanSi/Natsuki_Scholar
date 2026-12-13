"use client";

import React, { useMemo, useState } from "react";
import { IconArchive, IconArrowRight, IconEdit, IconSearch, IconTrash } from "@/components/Icons";
import { RichText } from "@/components/app/RichText";
import { NOTE_MAX_CHARS, type SavedExplanationRecord } from "@/lib/dataSchema";
import { queryHistory } from "@/services/HistoryStore";
import { fmt, type UiStrings } from "@/i18n/ui";

interface HistoryPanelProps {
  items: SavedExplanationRecord[];
  lang: "vi" | "ja";
  s: UiStrings;
  onOpen: (item: SavedExplanationRecord) => void;
  onDelete: (id: string) => void;
  onUpdateNote: (id: string, note: string) => void;
  /** Lọc sẵn theo bài báo đang đọc (trong sidebar workspace). */
  defaultPaperId?: string;
  dense?: boolean;
}

function formatTime(ms: number, lang: "vi" | "ja"): string {
  const date = new Date(ms);
  return date.toLocaleString(lang === "ja" ? "ja-JP" : "vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" });
}

/** Lịch sử giải thích: tìm kiếm, lọc theo bài báo, sửa ghi chú, xóa, mở lại đúng đoạn (课题② task 15). */
export const HistoryPanel: React.FC<HistoryPanelProps> = ({ items, lang, s, onOpen, onDelete, onUpdateNote, defaultPaperId = "", dense }) => {
  const [search, setSearch] = useState("");
  const [paperId, setPaperId] = useState(defaultPaperId);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);

  const papers = useMemo(() => {
    const map = new Map<string, string>();
    items.forEach((item) => map.set(item.paperId, item.paperTitle));
    return Array.from(map.entries());
  }, [items]);
  const visible = useMemo(() => queryHistory(items, search, paperId), [items, search, paperId]);

  if (items.length === 0) {
    return (
      <div className="m-4 bg-white border border-dashed border-slate-300 rounded-xl p-8 text-center">
        <IconArchive size={24} className="mx-auto mb-2 text-slate-300" />
        <p className="text-sm font-medium text-slate-700">{s.history.empty}</p>
        <p className="text-xs text-slate-500 mt-1">{s.history.emptyDesc}</p>
      </div>
    );
  }

  return (
    <div className={dense ? "p-4 space-y-3" : "space-y-4"}>
      <div className={`flex gap-2 ${dense ? "flex-col" : "flex-row"}`}>
        <label className="flex-1 flex items-center gap-2 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg focus-within:border-slate-800">
          <IconSearch size={13} className="text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={s.history.search}
            className="flex-1 bg-transparent text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
        </label>
        <select
          value={paperId}
          onChange={(e) => setPaperId(e.target.value)}
          className={`px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-700 ${dense ? "w-full" : "max-w-xs"}`}
          aria-label={s.history.allPapers}
        >
          <option value="">{s.history.allPapers}</option>
          {papers.map(([id, title]) => (
            <option key={id} value={id}>
              {title.length > 60 ? `${title.slice(0, 60)}…` : title}
            </option>
          ))}
        </select>
      </div>
      <p className="text-[10px] font-mono text-slate-400">{fmt(s.history.count, { n: visible.length })}</p>

      {visible.length === 0 ? (
        <p className="text-xs text-slate-500 text-center py-6">{s.history.noResult}</p>
      ) : (
        <ul className="space-y-3">
          {visible.map((item) => {
            const isEditing = editing === item.id;
            const isExpanded = expanded === item.id || !dense;
            return (
              <li key={item.id} className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2.5 hover:border-slate-300 transition">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[10px] font-mono text-slate-500 flex-wrap">
                      <span className={`px-1.5 py-0.5 rounded border ${item.mode === "translate" ? "border-indigo-200 bg-indigo-50 text-indigo-700" : "border-sky-200 bg-sky-50 text-sky-700"}`}>
                        {item.mode === "translate" ? s.history.translateTag : s.history.explainTag}
                      </span>
                      <span>{formatTime(item.createdAt, lang)}</span>
                      {item.section && <span className="truncate max-w-[160px]">· {item.section}</span>}
                    </div>
                    <p className="text-[11px] font-semibold text-slate-800 mt-1 line-clamp-1" title={item.paperTitle}>
                      {item.paperTitle}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => window.confirm(s.history.confirmDelete) && onDelete(item.id)}
                    className="p-1 text-slate-400 hover:text-rose-600 shrink-0"
                    title={s.history.delete}
                    aria-label={s.history.delete}
                  >
                    <IconTrash size={14} />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onOpen(item)}
                  className="w-full text-left border-l-[3px] border-slate-800 pl-2.5 text-[12px] italic font-serif text-slate-800 hover:bg-slate-50 rounded-r py-1"
                  title={s.history.open}
                >
                  “{item.selectedText.length > 220 ? `${item.selectedText.slice(0, 220)}…` : item.selectedText}”
                </button>

                <div className={isExpanded ? "" : "max-h-16 overflow-hidden relative"}>
                  <RichText text={item.explanation.replace(/^\[(Nguồn|出典):.*\]$/gm, "").trim()} />
                  {!isExpanded && <div className="absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-white to-transparent" />}
                </div>
                {dense && (
                  <button type="button" onClick={() => setExpanded(isExpanded ? null : item.id)} className="text-[10px] text-slate-500 underline">
                    {isExpanded ? (lang === "ja" ? "折りたたむ" : "Thu gọn") : lang === "ja" ? "全文を表示" : "Xem đầy đủ"}
                  </button>
                )}

                {/* Ghi chú cá nhân */}
                {isEditing ? (
                  <div className="space-y-1.5">
                    <textarea
                      value={draft}
                      onChange={(e) => setDraft(e.target.value.slice(0, NOTE_MAX_CHARS))}
                      rows={3}
                      autoFocus
                      placeholder={s.history.notePlaceholder}
                      className="w-full text-xs p-2 rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-slate-800 resize-y"
                    />
                    <div className="flex items-center justify-between">
                      <span className={`text-[10px] font-mono ${draft.length >= NOTE_MAX_CHARS ? "text-rose-600" : "text-slate-400"}`}>
                        {draft.length.toLocaleString()}/{NOTE_MAX_CHARS.toLocaleString()}
                      </span>
                      <div className="flex gap-1.5">
                        <button type="button" onClick={() => setEditing(null)} className="px-2.5 py-1 text-[11px] rounded-md border border-slate-300 text-slate-600">
                          {s.history.cancel}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateNote(item.id, draft.trim());
                            setEditing(null);
                          }}
                          className="px-2.5 py-1 text-[11px] rounded-md bg-slate-900 text-white"
                        >
                          {s.history.saveNote}
                        </button>
                      </div>
                    </div>
                  </div>
                ) : item.note ? (
                  <div className="rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono uppercase text-amber-800 font-semibold">{s.history.note}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setDraft(item.note);
                          setEditing(item.id);
                        }}
                        className="text-amber-800 hover:text-amber-900"
                        title={s.history.editNote}
                      >
                        <IconEdit size={12} />
                      </button>
                    </div>
                    <p className="text-[12px] text-slate-800 whitespace-pre-line mt-0.5">{item.note}</p>
                  </div>
                ) : null}

                <div className="flex items-center justify-between pt-1.5 border-t border-slate-100">
                  {!item.note && !isEditing ? (
                    <button
                      type="button"
                      onClick={() => {
                        setDraft("");
                        setEditing(item.id);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-900"
                    >
                      <IconEdit size={11} />
                      {s.history.addNote}
                    </button>
                  ) : (
                    <span />
                  )}
                  <button type="button" onClick={() => onOpen(item)} className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-900 hover:underline">
                    {s.history.open}
                    <IconArrowRight size={11} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
