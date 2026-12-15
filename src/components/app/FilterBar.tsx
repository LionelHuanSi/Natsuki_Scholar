"use client";

import React from "react";
import { IconFilter, IconRefresh } from "@/components/Icons";
import { YEAR_MAX, YEAR_MIN } from "@/lib/dataSchema";
import { CURRENT_YEAR, DEFAULT_FILTERS, isFilterActive, validateFilters, type KeywordFilters, type YearMode } from "@/services/FilterService";
import type { UiStrings } from "@/i18n/ui";

interface FilterBarProps {
  filters: KeywordFilters;
  onChange: (next: KeywordFilters) => void;
  s: UiStrings;
  /** Dạng gọn cho cột trái của workspace. */
  compact?: boolean;
  summary?: string;
}

/** Thanh bộ lọc năm công bố + độ liên quan + nút đặt lại (课题① task 4). */
export const FilterBar: React.FC<FilterBarProps> = ({ filters, onChange, s, compact, summary }) => {
  const validation = validateFilters(filters);
  const active = isFilterActive(filters);
  const modes: Array<{ id: YearMode; label: string }> = [
    { id: "all", label: s.filter.all },
    { id: "recent5", label: s.filter.recent5 },
    { id: "custom", label: s.filter.custom },
  ];

  const setYear = (field: "yearFrom" | "yearTo", raw: string) => {
    const value = Number.parseInt(raw, 10);
    onChange({ ...filters, [field]: Number.isFinite(value) ? value : field === "yearFrom" ? YEAR_MIN : YEAR_MAX });
  };

  return (
    <div className={`bg-white border border-slate-200 rounded-xl ${compact ? "p-3 space-y-3" : "px-4 py-3"}`} role="group" aria-label={s.filter.title}>
      <div className={compact ? "space-y-3" : "flex flex-wrap items-center gap-x-6 gap-y-3"}>
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <IconFilter size={13} className="text-slate-500" />
          <span>{s.filter.title}</span>
        </div>

        {/* Năm công bố */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-slate-500 font-medium">{s.filter.year}</span>
          <div className="inline-flex p-0.5 bg-slate-100 border border-slate-200 rounded-lg">
            {modes.map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => onChange({ ...filters, yearMode: mode.id })}
                aria-pressed={filters.yearMode === mode.id}
                className={`px-2.5 py-1 text-[11px] rounded-md transition font-medium ${
                  filters.yearMode === mode.id ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>
          {filters.yearMode === "custom" && (
            <div className="flex items-center gap-1.5 text-[11px] text-slate-600">
              <label className="flex items-center gap-1">
                <span>{s.filter.from}</span>
                <input
                  type="number"
                  min={YEAR_MIN}
                  max={YEAR_MAX}
                  value={filters.yearFrom}
                  onChange={(e) => setYear("yearFrom", e.target.value)}
                  className={`w-16 px-1.5 py-1 rounded-md border bg-white text-slate-900 font-mono text-[11px] focus:outline-none focus:ring-1 focus:ring-slate-800 ${
                    validation.ok ? "border-slate-300" : "border-rose-400"
                  }`}
                />
              </label>
              <label className="flex items-center gap-1">
                <span>{s.filter.to}</span>
                <input
                  type="number"
                  min={YEAR_MIN}
                  max={YEAR_MAX}
                  value={filters.yearTo}
                  onChange={(e) => setYear("yearTo", e.target.value)}
                  className={`w-16 px-1.5 py-1 rounded-md border bg-white text-slate-900 font-mono text-[11px] focus:outline-none focus:ring-1 focus:ring-slate-800 ${
                    validation.ok ? "border-slate-300" : "border-rose-400"
                  }`}
                />
              </label>
            </div>
          )}
          {filters.yearMode === "recent5" && (
            <span className="text-[11px] font-mono text-slate-500">
              {CURRENT_YEAR - 4}–{CURRENT_YEAR}
            </span>
          )}
        </div>

        {/* Độ liên quan */}
        <label className="flex items-center gap-2 min-w-[220px]">
          <span className="text-[11px] text-slate-500 font-medium whitespace-nowrap">{s.filter.relevance}</span>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={filters.minRelevance}
            onChange={(e) => onChange({ ...filters, minRelevance: Number(e.target.value) })}
            className="flex-1 accent-slate-900 h-1.5"
            aria-valuetext={`${filters.minRelevance}%`}
          />
          <span className="w-10 text-right text-[11px] font-mono font-semibold text-slate-800">≥{filters.minRelevance}%</span>
        </label>

        <button
          type="button"
          onClick={() => onChange(DEFAULT_FILTERS)}
          disabled={!active}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:border-slate-500 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed transition"
        >
          <IconRefresh size={12} />
          <span>{s.filter.reset}</span>
        </button>

        {summary && !compact && <span className="ml-auto text-[11px] text-slate-500 font-mono">{summary}</span>}
      </div>
      {!validation.ok && (
        <p className="mt-2 text-[11px] text-rose-600" role="alert">
          {validation.error === "YEAR_ORDER" ? s.filter.yearOrder : s.filter.yearRange}
        </p>
      )}
      {summary && compact && <p className="text-[10px] text-slate-500 font-mono">{summary}</p>}
    </div>
  );
};
