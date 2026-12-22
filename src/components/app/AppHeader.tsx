"use client";

import React from "react";
import { IconArchive, IconChevronRight, IconMoon, IconSun, NatsukiScholarLogo } from "@/components/Icons";
import { OverflowMenu } from "@/components/app/OverflowMenu";
import type { Theme } from "@/lib/useTheme";
import type { UiStrings } from "@/i18n/ui";

export type ScreenId = "S1" | "S2" | "S4" | "S6";

interface AppHeaderProps {
  screen: ScreenId;
  onNavigate: (screen: ScreenId) => void;
  hasTopic: boolean;
  historyCount: number;
  lang: "vi" | "ja";
  onLang: (lang: "vi" | "ja") => void;
  theme: Theme;
  onToggleTheme: () => void;
  s: UiStrings;
}

/**
 * Header tối giản hướng tới người dùng cuối:
 * Ngoài cùng chỉ giữ Logo | Luồng 3 bước rõ ràng | VI/JA | Menu "…".
 * Menu "…" chỉ chứa Lịch sử giải thích và Sáng/Tối.
 */
export const AppHeader: React.FC<AppHeaderProps> = ({
  screen,
  onNavigate,
  hasTopic,
  historyCount,
  lang,
  onLang,
  theme,
  onToggleTheme,
  s,
}) => {
  const steps: Array<{ id: ScreenId; label: string; needsTopic: boolean }> = [
    { id: "S1", label: s.nav.start, needsTopic: false },
    { id: "S2", label: s.nav.map, needsTopic: true },
    { id: "S4", label: s.nav.workspace, needsTopic: false },
  ];

  return (
    <header className="h-14 bg-white border-b border-slate-200 px-5 flex items-center justify-between shrink-0 z-40">
      <div className="flex items-center gap-6 min-w-0">
        <button
          type="button"
          onClick={() => onNavigate("S1")}
          className="hover:opacity-80 transition shrink-0"
          title={s.nav.start}
        >
          <NatsukiScholarLogo />
        </button>

        <nav className="hidden md:flex items-center gap-1 text-xs" aria-label="steps">
          {steps.map((step, index) => {
            const disabled = step.needsTopic && !hasTopic;
            const active = screen === step.id;
            return (
              <React.Fragment key={step.id}>
                {index > 0 && <IconChevronRight size={12} className="text-slate-300 shrink-0" aria-hidden="true" />}
                <button
                  type="button"
                  onClick={() => !disabled && onNavigate(step.id)}
                  title={disabled ? s.nav.requireTopic : step.label}
                  aria-current={active ? "page" : undefined}
                  className={`px-3 py-1.5 rounded-lg transition whitespace-nowrap ${
                    active
                      ? "bg-slate-900 text-white font-semibold shadow-sm"
                      : disabled
                      ? "text-slate-400 opacity-50 cursor-not-allowed"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                  }`}
                >
                  {step.label}
                </button>
              </React.Fragment>
            );
          })}
        </nav>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <div
          className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-xs"
          role="group"
          aria-label="Language"
        >
          {(["vi", "ja"] as const).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => onLang(code)}
              aria-pressed={lang === code}
              className={`px-2.5 py-1 rounded-md transition text-xs font-mono font-medium ${
                lang === code ? "bg-white text-slate-900 font-semibold shadow-sm" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              {code.toUpperCase()}
            </button>
          ))}
        </div>

        <OverflowMenu label={s.nav.moreMenu} widthClass="w-64">
          {(close) => (
            <div className="py-1.5 text-xs">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onNavigate("S6");
                  close();
                }}
                className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2 transition hover:bg-slate-50 ${
                  screen === "S6" ? "bg-slate-50 font-semibold text-slate-900" : "text-slate-700"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <IconArchive size={15} className="text-slate-500" />
                  <span>{s.nav.library}</span>
                </span>
                <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                  {historyCount}
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onToggleTheme();
                  close();
                }}
                className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-slate-700 hover:bg-slate-50 transition"
              >
                <span className="flex items-center gap-2.5">
                  {theme === "dark" ? (
                    <IconSun size={15} className="text-amber-500" />
                  ) : (
                    <IconMoon size={15} className="text-slate-500" />
                  )}
                  <span>{s.nav.toggleTheme}</span>
                </span>
                <span className="text-[11px] text-slate-500 font-mono">
                  {theme === "dark" ? s.nav.themeDark : s.nav.themeLight}
                </span>
              </button>
            </div>
          )}
        </OverflowMenu>
      </div>
    </header>
  );
};
