"use client";

import React, { useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { IconAlert, IconMinus, IconPlus } from "@/components/Icons";
import type { UiStrings } from "@/i18n/ui";

export interface PdfSavedHighlight {
  pageNumber: number;
  /** Tọa độ chuẩn hóa 0..1 theo width/height trang để zoom không bị lệch. */
  rects: HighlightRect[];
}

export interface PdfFaithfulReaderHandle {
  jumpToQuote: (quote: string, pageHint?: number) => Promise<boolean>;
  scrollToPage: (pageNumber: number) => void;
}

interface PdfFaithfulReaderProps {
  pdfUrl: string;
  title: string;
  highlightedText: string;
  /** Highlight chính xác chụp trực tiếp từ Range khi người dùng bôi đen. */
  savedHighlight?: PdfSavedHighlight[];
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
  s: UiStrings;
  onReady?: (ready: boolean) => void;
  onFallback?: () => void;
}

interface PdfPageMeta {
  pageNumber: number;
  width: number;
  height: number;
}

interface HighlightRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

function norm(text: string): string {
  return text
    .replace(/\u00ad/g, "")
    .replace(/ﬁ/g, "fi")
    .replace(/ﬂ/g, "fl")
    .replace(/ﬀ/g, "ff")
    .replace(/ﬃ/g, "ffi")
    .replace(/ﬄ/g, "ffl")
    .replace(/´\s*([a-zA-Z])/g, "$1")
    .replace(/([A-Za-z])-\s+([a-z])/g, "$1$2")
    .replace(/\s+/g, " ")
    .replace(/[“”]/g, '"')
    .replace(/[’]/g, "'")
    .trim()
    .toLowerCase();
}

/**
 * Chụp CHÍNH XÁC toàn bộ các hình chữ nhật của vùng chọn live Range theo từng trang PDF.
 * Chuẩn hóa tọa độ về 0..1 so với kích thước trang để giữ chính xác tuyệt đối khi zoom.
 */
export function captureSelectionHighlight(root: HTMLElement | null): PdfSavedHighlight[] {
  if (!root || typeof window === "undefined") return [];
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || sel.rangeCount === 0) return [];
  const range = sel.getRangeAt(0);
  const clientRects = Array.from(range.getClientRects()).filter((r) => r.width > 1 && r.height > 1);
  if (!clientRects.length) return [];

  const pageEls = Array.from(root.querySelectorAll<HTMLElement>("[data-pdf-page]"));
  const grouped = new Map<number, HighlightRect[]>();

  for (const r of clientRects) {
    const midX = r.left + r.width / 2;
    const midY = r.top + r.height / 2;
    const pageEl = pageEls.find((el) => {
      const box = el.getBoundingClientRect();
      return midX >= box.left - 2 && midX <= box.right + 2 && midY >= box.top - 2 && midY <= box.bottom + 2;
    });
    if (!pageEl) continue;
    const pageNum = Number(pageEl.dataset.pdfPage || 0);
    if (!pageNum) continue;
    const box = pageEl.getBoundingClientRect();
    if (box.width <= 0 || box.height <= 0) continue;
    const list = grouped.get(pageNum) ?? [];
    list.push({
      left: Math.max(0, (r.left - box.left) / box.width),
      top: Math.max(0, (r.top - box.top) / box.height),
      width: Math.min(1, r.width / box.width),
      height: Math.min(1, r.height / box.height),
    });
    grouped.set(pageNum, list);
  }

  return Array.from(grouped.entries()).map(([pageNumber, rects]) => ({ pageNumber, rects }));
}

function normLoose(text: string): string {
  return norm(text)
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normNoSpace(text: string): string {
  return norm(text).replace(/[^a-z0-9]/g, "");
}

/**
 * Tìm vùng bounding rect của đoạn text trong TextLayer (chỉ dùng fallback khi mở lại bản ghi lịch sử cũ).
 * Hỗ trợ 5 tầng khớp: chính xác -> đầu+cuối -> khớp lỏng -> không khoảng trắng (chống PDF.js dính dòng "alladopted") -> câu dài nhất.
 */
function findHighlightRects(layer: HTMLElement, pageBox: HTMLElement, query: string): HighlightRect[] {
  const target = norm(query);
  if (target.length < 2) return [];
  const walker = document.createTreeWalker(layer, NodeFilter.SHOW_TEXT);
  const nodes: Array<{ node: Text; start: number; end: number }> = [];
  let raw = "";
  let current: Node | null;
  while ((current = walker.nextNode())) {
    const textNode = current as Text;
    const value = textNode.nodeValue ?? "";
    if (!value) continue;
    const start = raw.length;
    raw += value;
    nodes.push({ node: textNode, start, end: raw.length });
  }
  if (!nodes.length) return [];

  const ligMap: Record<string, string> = { "\ufb01": "fi", "\ufb02": "fl", "\ufb00": "ff", "\ufb03": "ffi", "\ufb04": "ffl" };
  const compactChars: string[] = [];
  const origIndex: number[] = [];
  const looseChars: string[] = [];
  const looseOrigIndex: number[] = [];
  const nsChars: string[] = [];
  const nsOrigIndex: number[] = [];
  let prevSpace = false;
  let prevLooseSpace = false;

  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (ch === "\u00ad") continue;
    if (ch === "-" && i + 1 < raw.length && /\s/.test(raw[i + 1])) {
      let j = i + 1;
      while (j < raw.length && /\s/.test(raw[j])) j += 1;
      if (j < raw.length && /[a-zA-Z]/.test(raw[j])) {
        i = j - 1;
        continue;
      }
    }
    if (/\s/.test(ch)) {
      if (!prevSpace && compactChars.length > 0) {
        compactChars.push(" ");
        origIndex.push(i);
        prevSpace = true;
      }
      if (!prevLooseSpace && looseChars.length > 0) {
        looseChars.push(" ");
        looseOrigIndex.push(i);
        prevLooseSpace = true;
      }
      continue;
    }
    const expanded = ligMap[ch] || (ch === "“" || ch === "”" ? '"' : ch === "’" ? "'" : ch.toLowerCase());
    for (const c of expanded) {
      compactChars.push(c);
      origIndex.push(i);
      prevSpace = false;
      if (/[a-z0-9]/.test(c)) {
        looseChars.push(c);
        looseOrigIndex.push(i);
        prevLooseSpace = false;
        nsChars.push(c);
        nsOrigIndex.push(i);
      } else if (!prevLooseSpace && looseChars.length > 0) {
        looseChars.push(" ");
        looseOrigIndex.push(i);
        prevLooseSpace = true;
      }
    }
  }
  const compact = compactChars.join("");
  const loose = looseChars.join("");
  const nospace = nsChars.join("");

  const matchSpan = (hay: string, idxMap: number[], needle: string): [number, number] | null => {
    if (needle.length < 3) return null;
    const full = hay.indexOf(needle);
    if (full !== -1) {
      const s = idxMap[full];
      const ePos = Math.min(hay.length - 1, full + needle.length - 1);
      return [s, idxMap[ePos] + 1];
    }
    const head = needle.slice(0, Math.min(36, needle.length));
    const tail = needle.slice(Math.max(0, needle.length - 36));
    const hIdx = hay.indexOf(head);
    if (hIdx !== -1) {
      const tIdx = tail.length >= 10 ? hay.indexOf(tail, hIdx) : -1;
      if (tIdx !== -1 && tIdx + tail.length <= hay.length) {
        const s = idxMap[hIdx];
        const ePos = Math.min(hay.length - 1, tIdx + tail.length - 1);
        return [s, idxMap[ePos] + 1];
      }
      const s = idxMap[hIdx];
      const ePos = Math.min(hay.length - 1, hIdx + Math.min(needle.length, hay.length - hIdx) - 1);
      return [s, idxMap[ePos] + 1];
    }
    return null;
  };

  let span = matchSpan(compact, origIndex, target);
  if (!span) span = matchSpan(loose, looseOrigIndex, normLoose(query));
  if (!span) span = matchSpan(nospace, nsOrigIndex, normNoSpace(query));
  if (!span) {
    // Tầng 5: nếu selection bị ngắt bởi Figure/chú thích, tìm câu dài nhất nằm trong đoạn
    const chunks = query
      .split(/(?<=[.!?])\s+/)
      .map((c) => normNoSpace(c))
      .filter((c) => c.length >= 20)
      .sort((a, b) => b.length - a.length);
    for (const chunk of chunks) {
      span = matchSpan(nospace, nsOrigIndex, chunk);
      if (span) break;
    }
  }
  if (!span) return [];
  const [matchStart, matchEnd] = span;

  const startEntry = nodes.find((n) => matchStart >= n.start && matchStart < n.end);
  const endEntry = nodes.find((n) => matchEnd > n.start && matchEnd <= n.end) ?? nodes[nodes.length - 1];
  if (!startEntry || !endEntry) return [];

  try {
    const range = document.createRange();
    range.setStart(startEntry.node, Math.max(0, matchStart - startEntry.start));
    range.setEnd(endEntry.node, Math.min(endEntry.node.nodeValue?.length ?? 0, matchEnd - endEntry.start));
    const boxRect = pageBox.getBoundingClientRect();
    const clientRects = Array.from(range.getClientRects()).filter((r) => r.width > 1 && r.height > 1);
    return clientRects.map((r) => ({
      left: r.left - boxRect.left,
      top: r.top - boxRect.top,
      width: r.width,
      height: r.height,
    }));
  } catch {
    return [];
  }
}

interface SinglePdfPageProps {
  pdfDoc: any;
  meta: PdfPageMeta;
  scale: number;
  highlightedText: string;
  pageSavedRects?: HighlightRect[];
  flashQuote: string | null;
  forceRender: boolean;
  onVisible: (pageNumber: number) => void;
  onHighlightFound?: (pageNumber: number) => void;
  registerPageEl: (pageNumber: number, el: HTMLDivElement | null, layer: HTMLDivElement | null) => void;
}

const SinglePdfPage: React.FC<SinglePdfPageProps> = ({
  pdfDoc,
  meta,
  scale,
  highlightedText,
  pageSavedRects,
  flashQuote,
  forceRender,
  onVisible,
  registerPageEl,
}) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textLayerRef = useRef<HTMLDivElement>(null);
  const [renderedKey, setRenderedKey] = useState("");
  const [shouldRender, setShouldRender] = useState(meta.pageNumber <= 2 || forceRender);
  const [rects, setRects] = useState<HighlightRect[]>([]);
  const [flashRects, setFlashRects] = useState<HighlightRect[]>([]);

  useEffect(() => {
    registerPageEl(meta.pageNumber, wrapRef.current, textLayerRef.current);
    return () => registerPageEl(meta.pageNumber, null, null);
  }, [meta.pageNumber, registerPageEl]);

  useEffect(() => {
    if (forceRender) setShouldRender(true);
  }, [forceRender]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setShouldRender(true);
            if (entry.intersectionRatio >= 0.25) onVisible(meta.pageNumber);
          }
        }
      },
      { rootMargin: "600px 0px", threshold: [0, 0.25] }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [meta.pageNumber, onVisible]);

  const targetWidth = Math.round(meta.width * scale);
  const targetHeight = Math.round(meta.height * scale);
  const currentKey = `${meta.pageNumber}@${scale.toFixed(3)}`;

  useEffect(() => {
    if (!shouldRender || !pdfDoc || renderedKey === currentKey) return;
    let cancelled = false;
    let renderTask: any = null;
    let textLayerInstance: any = null;

    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
        const page = await pdfDoc.getPage(meta.pageNumber);
        if (cancelled) return;
        const viewport = page.getViewport({ scale });
        const canvas = canvasRef.current;
        const layer = textLayerRef.current;
        if (!canvas || !layer) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderTask = page.render({ canvasContext: ctx, viewport });
        await renderTask.promise;
        if (cancelled) return;

        layer.innerHTML = "";
        const textContent = await page.getTextContent();
        if (cancelled) return;
        textLayerInstance = new pdfjs.TextLayer({
          textContentSource: textContent,
          container: layer,
          viewport,
        });
        await textLayerInstance.render();
        if (!cancelled) setRenderedKey(currentKey);
      } catch {
        // Trang bị hủy khi người dùng đổi zoom/cuộn nhanh hoặc đổi bài
      }
    })();

    return () => {
      cancelled = true;
      renderTask?.cancel?.();
      textLayerInstance?.cancel?.();
    };
  }, [shouldRender, pdfDoc, meta.pageNumber, scale, currentKey, renderedKey]);

  useEffect(() => {
    // Nếu có rects chụp trực tiếp từ Range thì không cần tìm lại bằng text matching.
    if (pageSavedRects && pageSavedRects.length > 0) {
      setRects([]);
      return;
    }
    if (renderedKey !== currentKey || !textLayerRef.current || !wrapRef.current) {
      setRects([]);
      return;
    }
    if (!highlightedText.trim()) {
      setRects([]);
      return;
    }
    setRects(findHighlightRects(textLayerRef.current, wrapRef.current, highlightedText));
  }, [highlightedText, pageSavedRects, renderedKey, currentKey]);

  useEffect(() => {
    if (!flashQuote || renderedKey !== currentKey || !textLayerRef.current || !wrapRef.current) {
      setFlashRects([]);
      return;
    }
    const found = findHighlightRects(textLayerRef.current, wrapRef.current, flashQuote);
    setFlashRects(found);
    if (!found.length) return;
    const timer = window.setTimeout(() => setFlashRects([]), 3100);
    return () => window.clearTimeout(timer);
  }, [flashQuote, renderedKey, currentKey]);

  return (
    <div
      ref={wrapRef}
      data-pdf-page={meta.pageNumber}
      style={
        {
          width: targetWidth,
          height: targetHeight,
          "--total-scale-factor": scale,
        } as React.CSSProperties
      }
      className="relative mx-auto bg-white shadow-md border border-slate-200 overflow-hidden shrink-0"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />
      {/* Lớp highlight bền vững dịu mắt (không chồng flash lên rects gây đậm màu) */}
      {flashRects.length > 0
        ? flashRects.map((r, i) => (
            <span
              key={`fl-${i}`}
              className="pdf-hl-box pdf-hl-flash"
              style={{ left: r.left, top: r.top, width: r.width, height: r.height }}
            />
          ))
        : pageSavedRects && pageSavedRects.length > 0
        ? pageSavedRects.map((r, i) => (
            <span
              key={`shl-${i}`}
              className="pdf-hl-box"
              style={{
                left: `${r.left * 100}%`,
                top: `${r.top * 100}%`,
                width: `${r.width * 100}%`,
                height: `${r.height * 100}%`,
              }}
            />
          ))
        : rects.map((r, i) => (
            <span
              key={`hl-${i}`}
              className="pdf-hl-box"
              style={{ left: r.left, top: r.top, width: r.width, height: r.height }}
            />
          ))}
      {/* TextLayer trong suốt khớp từng chữ với PDF gốc để bôi đen trực tiếp */}
      <div ref={textLayerRef} className="pdf-text-layer" />
      <span
        data-no-count
        className="pointer-events-none select-none absolute bottom-1.5 right-2 text-[9px] font-mono text-slate-400 bg-white/80 px-1 rounded"
      >
        {meta.pageNumber}
      </span>
    </div>
  );
};

/**
 * Trình đọc bám sát 100% bố cục PDF gốc (Canvas + PDF.js TextLayer):
 * - Giữ nguyên toàn bộ 2 cột, công thức toán, bảng biểu, hình vector, số trang.
 * - Bôi đen bất cứ chữ nào trên bất kỳ trang nào để gọi Giải thích / Dịch ngữ cảnh.
 * - Hỗ trợ cuộn nhảy tới đúng câu trích dẫn và tô vàng 3 giây.
 */
export const PdfFaithfulReader = React.forwardRef<PdfFaithfulReaderHandle, PdfFaithfulReaderProps>(
  ({ pdfUrl, title, highlightedText, savedHighlight, scrollContainerRef, s, onReady, onFallback }, ref) => {
    const [pdfDoc, setPdfDoc] = useState<any>(null);
    const [pages, setPages] = useState<PdfPageMeta[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [zoomFactor, setZoomFactor] = useState(1);
    const [fitScale, setFitScale] = useState(1);
    const [currentPage, setCurrentPage] = useState(1);
    const [flashState, setFlashState] = useState<{ page: number; quote: string } | null>(null);
    const [forcedPages, setForcedPages] = useState<Set<number>>(new Set());
    const pageElsRef = useRef<Map<number, { wrap: HTMLDivElement | null; layer: HTMLDivElement | null }>>(new Map());
    const pageTextCache = useRef<Map<number, string>>(new Map());
    const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const registerPageEl = useCallback((pageNumber: number, wrap: HTMLDivElement | null, layer: HTMLDivElement | null) => {
      if (!wrap && !layer) pageElsRef.current.delete(pageNumber);
      else pageElsRef.current.set(pageNumber, { wrap, layer });
    }, []);

    // Nạp file PDF bằng pdfjs-dist chạy hoàn toàn ở client
    useEffect(() => {
      let cancelled = false;
      let loadingTask: any = null;
      let activeDoc: any = null;
      setLoading(true);
      setError(null);
      setPdfDoc(null);
      setPages([]);
      setCurrentPage(1);
      setForcedPages(new Set());
      pageTextCache.current.clear();
      onReady?.(false);

      (async () => {
        try {
          const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
          pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
          loadingTask = pdfjs.getDocument({ url: pdfUrl });
          activeDoc = await loadingTask.promise;
          if (cancelled) {
            await activeDoc.destroy?.();
            return;
          }
          const metas: PdfPageMeta[] = [];
          const firstPage = await activeDoc.getPage(1);
          const firstVp = firstPage.getViewport({ scale: 1 });
          for (let i = 1; i <= activeDoc.numPages; i += 1) {
            const p = i === 1 ? firstPage : await activeDoc.getPage(i);
            const vp = i === 1 ? firstVp : p.getViewport({ scale: 1 });
            metas.push({ pageNumber: i, width: vp.width, height: vp.height });
          }
          if (!cancelled) {
            setPdfDoc(activeDoc);
            setPages(metas);
            setLoading(false);
            onReady?.(true);
          }
        } catch (err) {
          if (!cancelled) {
            setError(err instanceof Error ? err.message : "Failed to load PDF");
            setLoading(false);
            onReady?.(false);
            onFallback?.();
          }
        }
      })();

      return () => {
        cancelled = true;
        if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
        loadingTask?.destroy?.();
        activeDoc?.destroy?.();
      };
    }, [pdfUrl, onReady, onFallback]);

    // Tự động tính tỉ lệ vừa chiều ngang khung đọc (trừ padding)
    useEffect(() => {
      const container = scrollContainerRef.current;
      if (!container || pages.length === 0) return;
      const compute = () => {
        const avail = Math.max(320, container.clientWidth - 40);
        const maxW = pages[0].width || 612;
        setFitScale(Math.min(1.6, Math.max(0.65, avail / maxW)));
      };
      compute();
      const observer = new ResizeObserver(compute);
      observer.observe(container);
      return () => observer.disconnect();
    }, [scrollContainerRef, pages]);

    // Nhảy về đúng trang & câu trích dẫn từ panel Giải thích hoặc Lịch sử
    useImperativeHandle(
      ref,
      () => ({
        scrollToPage(pageNumber: number): void {
          if (pageNumber < 1 || pageNumber > pages.length) return;
          setForcedPages((prev) => new Set(prev).add(pageNumber));
          window.setTimeout(() => {
            const entry = pageElsRef.current.get(pageNumber);
            // Ưu tiên cuộn thẳng tới ô tô vàng đầu tiên nếu có, tránh dừng ở đầu trang
            const target = entry?.wrap?.querySelector(".pdf-hl-box") || entry?.wrap;
            target?.scrollIntoView({ behavior: "smooth", block: "center" });
          }, 180);
          setCurrentPage(pageNumber);
        },
        async jumpToQuote(quote: string, pageHint = 0): Promise<boolean> {
          if (!pdfDoc || !pages.length) return false;
          const probe = normNoSpace(quote).slice(0, 40);
          const fallbackChunk =
            quote
              .split(/(?<=[.!?])\s+/)
              .map((c) => normNoSpace(c))
              .filter((c) => c.length >= 20)
              .sort((a, b) => b.length - a.length)[0]
              ?.slice(0, 40) || "";
          if (probe.length < 3) return false;

          const order: number[] = [];
          if (pageHint >= 1 && pageHint <= pages.length) order.push(pageHint);
          for (let i = 1; i <= pages.length; i += 1) {
            if (i !== pageHint) order.push(i);
          }

          let foundPage = 0;
          for (const pageNum of order) {
            let text = pageTextCache.current.get(pageNum);
            if (text === undefined) {
              try {
                const p = await pdfDoc.getPage(pageNum);
                const tc = await p.getTextContent();
                text = normNoSpace(tc.items.map((it: any) => (typeof it.str === "string" ? it.str : "")).join(" "));
                pageTextCache.current.set(pageNum, text);
              } catch {
                text = "";
              }
            }
            if (
              text.includes(probe) ||
              text.includes(probe.slice(0, 24)) ||
              (fallbackChunk.length >= 16 && text.includes(fallbackChunk.slice(0, 28)))
            ) {
              foundPage = pageNum;
              break;
            }
          }
          if (!foundPage) return false;

          setForcedPages((prev) => new Set(prev).add(foundPage));
          window.setTimeout(() => {
            const entry = pageElsRef.current.get(foundPage);
            const target = entry?.wrap?.querySelector(".pdf-hl-box") || entry?.wrap;
            target?.scrollIntoView({ behavior: "smooth", block: "center" });
          }, 180);
          setCurrentPage(foundPage);
          if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
          setFlashState({ page: foundPage, quote });
          flashTimerRef.current = setTimeout(() => {
            setFlashState(null);
            flashTimerRef.current = null;
          }, 2600);
          return true;
        },
      }),
      [pdfDoc, pages]
    );

    const scale = fitScale * zoomFactor;

    // Khi người dùng bắt đầu chọn vùng mới (highlighted & savedHighlight đều rỗng), tắt ngay flash cũ
    useEffect(() => {
      if (!highlightedText.trim() && (!savedHighlight || savedHighlight.length === 0)) {
        setFlashState(null);
      }
    }, [highlightedText, savedHighlight]);

    if (loading) {
      return (
        <div className="max-w-3xl mx-auto bg-white rounded-lg border border-slate-200 p-10 space-y-3 my-4" aria-busy="true">
          <p className="text-xs text-slate-500 font-medium">{s.workspace.pdfLoading}</p>
          <div className="skeleton h-6 w-3/4" />
          <div className="skeleton h-3 w-1/2" />
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="skeleton h-3" style={{ width: `${68 + ((i * 29) % 30)}%` }} />
          ))}
        </div>
      );
    }

    if (error || !pdfDoc) {
      return (
        <div className="max-w-xl mx-auto my-8 p-6 bg-amber-50 border border-amber-200 rounded-xl text-center space-y-2">
          <IconAlert size={20} className="mx-auto text-amber-700" />
          <p className="text-xs font-medium text-amber-900">{s.workspace.pdfFallback}</p>
        </div>
      );
    }

    return (
      <div className="relative flex flex-col items-center gap-4 pb-8" aria-label={title}>
        {/* Thanh zoom + số trang cố định ở mép trên khung cuộn, không che chữ trên PDF */}
        <div
          data-no-count
          className="sticky top-0 z-20 -mt-3 md:-mt-5 mb-1 py-1.5 w-full flex justify-center bg-slate-100/95 backdrop-blur border-b border-slate-200/70"
        >
          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-slate-200 shadow-sm text-[11px] font-mono text-slate-700">
            <span className="px-2 text-slate-600">
              {s.workspace.pageOf.replace("{c}", String(currentPage)).replace("{t}", String(pages.length))}
            </span>
            <span className="w-px h-3.5 bg-slate-200" />
            <button
              type="button"
              onClick={() => setZoomFactor((z) => Math.max(0.7, Number((z - 0.15).toFixed(2))))}
              className="w-6 h-6 rounded-full hover:bg-slate-100 flex items-center justify-center"
              title="Thu nhỏ PDF"
              aria-label="pdf zoom out"
            >
              <IconMinus size={11} />
            </button>
            <span className="w-10 text-center">{Math.round(zoomFactor * 100)}%</span>
            <button
              type="button"
              onClick={() => setZoomFactor((z) => Math.min(2.0, Number((z + 0.15).toFixed(2))))}
              className="w-6 h-6 rounded-full hover:bg-slate-100 flex items-center justify-center"
              title="Phóng to PDF"
              aria-label="pdf zoom in"
            >
              <IconPlus size={11} />
            </button>
            {zoomFactor !== 1 && (
              <button
                type="button"
                onClick={() => setZoomFactor(1)}
                className="px-2 py-0.5 rounded-full hover:bg-slate-100 text-[10px] font-sans font-medium"
              >
                {s.workspace.fitWidth}
              </button>
            )}
          </div>
        </div>

        {pages.map((meta) => (
          <SinglePdfPage
            key={meta.pageNumber}
            pdfDoc={pdfDoc}
            meta={meta}
            scale={scale}
            highlightedText={highlightedText}
            pageSavedRects={savedHighlight?.find((h) => h.pageNumber === meta.pageNumber)?.rects}
            flashQuote={flashState?.page === meta.pageNumber ? flashState.quote : null}
            forceRender={forcedPages.has(meta.pageNumber)}
            onVisible={setCurrentPage}
            registerPageEl={registerPageEl}
          />
        ))}
      </div>
    );
  }
);

PdfFaithfulReader.displayName = "PdfFaithfulReader";
