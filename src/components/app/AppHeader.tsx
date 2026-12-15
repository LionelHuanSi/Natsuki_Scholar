"use client";

import React, { useEffect, useRef, useState } from "react";
import { IconArchive, IconMoon, IconSettings, IconSun, NatsukiScholarLogo } from "@/components/Icons";
import { readMockSettings, subscribeMockSettings, writeMockSettings, type MockSettings } from "@/lib/mockSettings";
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

export const AppHeader: React.FC<AppHeaderProps> = ({ screen, onNavigate, hasTopic, historyCount, lang, onLang, theme, onToggleTheme, s }) => {
  const [demoOpen, setDemoOpen] = useState(false);
  const [mock, setMock] = useState<MockSettings>({ latency: "normal", failNext: false });
  const popRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMock(readMockSettings());
    return subscribeMockSettings(setMock);
  }, []);

  useEffect(() => {
    if (!demoOpen) return;
    const close = (event: MouseEvent) => {
      if (popRef.current && !popRef.current.contains(event.target as Node)) setDemoOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [demoOpen]);

  const steps: Array<{ id: ScreenId; label: string; needsTopic: boolean }> = [
    { id: "S1", label: s.nav.start, needsTopic: false },
    { id: "S2", label: s.nav.map, needsTopic: true },
    { id: "S4", label: s.nav.workspace, needsTopic: false },
  ];

  return (
    <header className="h-14 bg-white border-b border-slate-200 px-5 flex items-center justify-between shrink-0 z-40">
      <div className="flex items-center gap-6 min-w-0">
        <button type="button" onClick={() => onNavigate("S1")} className="hover:opacity-80 transition" title={s.nav.start}>
          <NatsukiScholarLogo />
        </button>
        <nav className="hidden md:flex items-center gap-1.5 text-xs text-slate-500" aria-label="steps">
          {steps.map((step, index) => {
            const disabled = step.needsTopic && !hasTopic;
            return (
              <React.Fragment key={step.id}>
                {index > 0 && <span className="text-slate-300">/</span>}
                <button
                  type="button"
                  onClick={() => !disabled && onNavigate(step.id)}
                  title={disabled ? s.nav.requireTopic : step.label}
                  aria-current={screen === step.id ? "page" : undefined}
                  className={`px-3 py-1 rounded-md transition ${
                    screen === step.id ? "bg-slate-900 text-white font-semibold shadow-sm" : disabled ? "opacity-40 cursor-not-allowed" : "hover:text-slate-900 text-slate-700"
                  }`}
                >
                  {step.label}
                </button>
              </React.Fragment>
            );
          })}
        </nav>
      </div>

      <div className="flex items-center gap-2">
        {/* Giả lập AI */}
        <div className="relative" ref={popRef}>
          <button
            type="button"
            onClick={() => setDemoOpen((v) => !v)}
            className={`relative p-2 rounded-lg border transition ${demoOpen ? "border-slate-400 bg-slate-100 text-slate-900" : "border-slate-200 text-slate-600 hover:text-slate-900"}`}
            title={s.nav.demoSettings}
            aria-expanded={demoOpen}
          >
            <IconSettings size={15} />
            {(mock.failNext || mock.latency !== "normal") && <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-amber-500" />}
          </button>
          {demoOpen && (
            <div className="absolute right-0 top-11 w-80 bg-white border border-slate-200 rounded-xl shadow-xl p-4 space-y-3 animate-fade-in">
              <div>
                <p className="text-xs font-semibold text-slate-900">{s.demo.title}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">{s.demo.desc}</p>
              </div>
              <div>
                <p className="text-[10px] font-mono uppercase text-slate-500 font-semibold mb-1.5">{s.demo.latency}</p>
                <div className="grid grid-cols-3 gap-1 p-0.5 bg-slate-100 border border-slate-200 rounded-lg">
                  {(["fast", "normal", "slow"] as const).map((latency) => (
                    <button
                      key={latency}
                      type="button"
                      onClick={() => writeMockSettings({ ...mock, latency })}
                      className={`py-1 text-[11px] rounded-md ${mock.latency === latency ? "bg-white text-slate-900 shadow-sm font-semibold" : "text-slate-600"}`}
                    >
                      {s.demo[latency]}
                    </button>
                  ))}
                </div>
              </div>
              <label className="flex items-start gap-2 text-[12px] text-slate-700 cursor-pointer">
                <input type="checkbox" checked={mock.failNext} onChange={(e) => writeMockSettings({ ...mock, failNext: e.target.checked })} className="mt-0.5 accent-slate-900" />
                <span>
                  {s.demo.failNext}
                  {mock.failNext && <span className="block text-[10px] text-amber-700">{s.demo.failArmed}</span>}
                </span>
              </label>
              <p className="text-[10px] font-mono text-slate-400 border-t border-slate-100 pt-2">{s.demo.mode}</p>
            </div>
          )}
        </div>

        {/* Sáng / Tối */}
        <button
          type="button"
          onClick={onToggleTheme}
          className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 transition"
          title={`${s.nav.toggleTheme} (${theme === "dark" ? s.nav.themeDark : s.nav.themeLight})`}
          aria-label={s.nav.toggleTheme}
        >
          {theme === "dark" ? <IconSun size={15} /> : <IconMoon size={15} />}
        </button>

        {/* Ngôn ngữ */}
        <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-xs">
          {(["vi", "ja"] as const).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => onLang(code)}
              className={`px-2.5 py-1 rounded-md transition text-xs font-mono font-medium ${lang === code ? "bg-white text-slate-900 font-semibold shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
            >
              {code.toUpperCase()}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => onNavigate("S6")}
          className={`flex items-center gap-2 px-3 py-1.5 text-xs font-medium border rounded-lg transition ${
            screen === "S6" ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-700 border-slate-300 hover:border-slate-400"
          }`}
        >
          <IconArchive size={14} />
          <span className="hidden lg:inline">{s.nav.library}</span>
          <span className={`font-mono px-1.5 py-0.5 rounded text-[11px] font-semibold ${screen === "S6" ? "bg-white/15" : "bg-slate-100 text-slate-800"}`}>{historyCount}</span>
        </button>
      </div>
    </header>
  );
};
