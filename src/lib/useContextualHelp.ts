"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AcademicPaper } from "@/models/AcademicPaper";
import type { SelectionContext } from "@/services/SelectionContextService";
import { requestContextualHelp, type ContextMeta } from "@/services/AiClient";

export type HelpMode = "explain" | "translate";

export interface HelpState {
  status: "idle" | "loading" | "streaming" | "done" | "error";
  text: string;
  meta: ContextMeta | null;
  error: string;
  retryable: boolean;
  prompt: string;
}

const EMPTY: HelpState = { status: "idle", text: "", meta: null, error: "", retryable: false, prompt: "" };
const cache = new Map<string, { text: string; meta: ContextMeta | null }>();

/**
 * Điều phối giải thích / dịch đoạn bôi đen (课题② task 10–11):
 * mỗi tab một trạng thái, hủy request cũ khi có selection mới, cache kết quả,
 * thử lại khi lỗi và chạy lại khi đổi ngôn ngữ.
 */
export function useContextualHelp(paper: AcademicPaper | null, lang: "vi" | "ja") {
  const [context, setContext] = useState<SelectionContext | null>(null);
  const [mode, setMode] = useState<HelpMode>("explain");
  const [states, setStates] = useState<Record<HelpMode, HelpState>>({ explain: EMPTY, translate: EMPTY });
  const controllers = useRef<Record<HelpMode, AbortController | null>>({ explain: null, translate: null });
  const contextRef = useRef<SelectionContext | null>(null);
  const paperRef = useRef(paper);
  paperRef.current = paper;

  const patch = (target: HelpMode, next: Partial<HelpState>) =>
    setStates((prev) => ({ ...prev, [target]: { ...prev[target], ...next } }));

  const abortAll = useCallback(() => {
    controllers.current.explain?.abort();
    controllers.current.translate?.abort();
    controllers.current = { explain: null, translate: null };
  }, []);

  const run = useCallback(
    async (target: HelpMode, ctx: SelectionContext, prompt = "") => {
      const currentPaper = paperRef.current;
      if (!currentPaper) return;
      const key = [target, lang, currentPaper.id, ctx.paragraphId, ctx.selectedText, prompt].join("|");
      const cached = cache.get(key);
      controllers.current[target]?.abort();
      if (cached) {
        patch(target, { status: "done", text: cached.text, meta: cached.meta, error: "", prompt });
        return;
      }
      const controller = new AbortController();
      controllers.current[target] = controller;
      patch(target, { status: "loading", text: "", meta: null, error: "", prompt });

      let streamed = "";
      const outcome = await requestContextualHelp({
        paper: currentPaper,
        context: ctx,
        mode: target,
        lang,
        customPrompt: prompt || undefined,
        signal: controller.signal,
        onMeta: (meta) => {
          if (!controller.signal.aborted) patch(target, { meta });
        },
        onDelta: (chunk) => {
          if (controller.signal.aborted) return;
          streamed += chunk;
          patch(target, { status: "streaming", text: streamed });
        },
      });
      // Kết quả của request đã bị thay thế (selection mới / đổi ngôn ngữ) thì bỏ qua
      if (controller.signal.aborted || controllers.current[target] !== controller || outcome.status === "aborted") return;
      controllers.current[target] = null;
      if (outcome.status === "ok") {
        cache.set(key, { text: outcome.text, meta: outcome.meta });
        patch(target, { status: "done", text: outcome.text, meta: outcome.meta ?? null });
      } else {
        patch(target, { status: "error", error: outcome.message, retryable: outcome.retryable, text: "" });
      }
    },
    [lang]
  );

  /** Bắt đầu với một vùng bôi đen mới. */
  const start = useCallback(
    (ctx: SelectionContext, target: HelpMode) => {
      abortAll();
      contextRef.current = ctx;
      setContext(ctx);
      setMode(target);
      setStates({ explain: EMPTY, translate: EMPTY });
      void run(target, ctx);
    },
    [abortAll, run]
  );

  /** Đổi tab: tab chưa có kết quả sẽ được chạy bù. */
  const switchMode = useCallback(
    (target: HelpMode) => {
      setMode(target);
      const ctx = contextRef.current;
      if (ctx && states[target].status === "idle") void run(target, ctx);
    },
    [run, states]
  );

  const ask = useCallback(
    (prompt: string) => {
      const ctx = contextRef.current;
      if (!ctx) return;
      setMode("explain");
      void run("explain", ctx, prompt);
    },
    [run]
  );

  const retry = useCallback(() => {
    const ctx = contextRef.current;
    if (ctx) void run(mode, ctx, states[mode].prompt);
  }, [mode, run, states]);

  const reset = useCallback(() => {
    abortAll();
    contextRef.current = null;
    setContext(null);
    setStates({ explain: EMPTY, translate: EMPTY });
  }, [abortAll]);

  /** Khôi phục trực tiếp giải thích / bản dịch đã lưu khi người dùng mở lại từ Lịch sử. */
  const restore = useCallback(
    (ctx: SelectionContext, target: HelpMode, savedText: string, meta: ContextMeta) => {
      abortAll();
      contextRef.current = ctx;
      setContext(ctx);
      setMode(target);
      setStates({
        explain: target === "explain" ? { status: "done", text: savedText, meta, error: "", retryable: false, prompt: "" } : EMPTY,
        translate: target === "translate" ? { status: "done", text: savedText, meta, error: "", retryable: false, prompt: "" } : EMPTY,
      });
    },
    [abortAll]
  );

  // Đổi ngôn ngữ: chạy lại tab đang mở theo ngôn ngữ mới
  const firstLang = useRef(true);
  useEffect(() => {
    if (firstLang.current) {
      firstLang.current = false;
      return;
    }
    const ctx = contextRef.current;
    if (!ctx) return;
    abortAll();
    setStates({ explain: EMPTY, translate: EMPTY });
    void run(mode, ctx);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  // Đổi bài báo: xoá kết quả cũ
  useEffect(() => {
    reset();
  }, [paper?.id, reset]);

  useEffect(() => abortAll, [abortAll]);

  return { context, mode, states, current: states[mode], start, switchMode, ask, retry, reset, restore };
}
