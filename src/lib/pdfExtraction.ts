import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export interface ExtractedPdf {
  title: string;
  authors: string;
  pages: number;
  paragraphs: Array<{ id: string; section: string; pageNumbers: number[]; text: string; kind: "heading" | "paragraph" }>;
  tableTextBlocksSkipped: number;
  tables: Array<{
    id: string;
    number: number | null;
    path: string;
    caption: { en: string; vi: null; ja: null };
    pageNumber: number;
    extractionType: string;
    verified: false;
  }>;
}

interface TextLine {
  y: number;
  minX: number;
  maxX: number;
  height: number;
  parts: Array<{ x: number; text: string }>;
  text?: string;
}

function heading(text: string) {
  return text.length <= 100 && (
    /^\d+(?:\.\d+)*\.?\s+[A-Z]/.test(text) ||
    /^(?:Abstract|Introduction|Related Work|Background|Method(?:s|ology)?|Experiments?|Results?|Discussion|Conclusion|Acknowledg(?:e)?ments|References|Appendix)(?:\s|$)/i.test(text)
  );
}

function normalizeLine(text: string) {
  return text
    .replace(/\u00ad/g, "")
    .replace(/([A-Za-z]{2,})-\s+(?=[a-z])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function isTableFragment(text: string) {
  const labels = text.match(/\b(?:method|backbone|size|fps|ap(?:50|75|s|m|l)?|map|latency|params|flops|model|top[- ]?1|top[- ]?5)\b/gi) || [];
  if (labels.length >= 5 && !/[.!?]/.test(text)) return true;
  const values = text.match(/(?<![A-Za-z])(?:\d+(?:\.\d+)?%?|--)(?![A-Za-z])/g) || [];
  const metrics = text.match(/(?<![A-Za-z])\d+(?:\.\d+)?%/g) || [];
  const punctuationText = text.replace(/\d+(?:\.\d+)?%?/g, "");
  return ((values.length >= 7 && metrics.length >= 3) || (values.length >= 4 && metrics.length >= 4)) && !/[.!?]/.test(punctuationText);
}

export async function extractPdf(buffer: Uint8Array, idPrefix: string): Promise<ExtractedPdf> {
  pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(
    path.join(process.cwd(), "node_modules", "pdfjs-dist", "legacy", "build", "pdf.worker.mjs")
  ).href;
  const task = pdfjs.getDocument({ data: buffer, useSystemFonts: true, disableFontFace: true });
  const doc = await task.promise;
  const pageCount = doc.numPages;
  const metadata = await doc.getMetadata().catch(() => null);
  const info = (metadata?.info || {}) as { Title?: string; Author?: string };
  const paragraphs: ExtractedPdf["paragraphs"] = [];
  let tableTextBlocksSkipped = 0;
  let currentSection = "Unsectioned";

  for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
    const page = await doc.getPage(pageNumber);
    const content = await page.getTextContent();
    const viewport = page.getViewport({ scale: 1 });
    const items = content.items.filter((item: any) => typeof item.str === "string" && item.str.trim()) as any[];
    const lineMap = new Map<string, TextLine>();
    for (const item of items as any[]) {
      const x = item.transform?.[4] || 0;
      const y = item.transform?.[5] || 0;
      const height = Math.max(1, item.height || item.transform?.[3] || 9);
      const key = String(Math.round(y * 2) / 2);
      const line: TextLine = lineMap.get(key) || { y, minX: x, maxX: x + (item.width || 0), height, parts: [] };
      line.minX = Math.min(line.minX, x);
      line.maxX = Math.max(line.maxX, x + (item.width || 0));
      line.height = Math.max(line.height, height);
      line.parts.push({ x, text: item.str });
      lineMap.set(key, line);
    }
    const allLines = Array.from(lineMap.values()).map((line) => ({
      ...line,
      text: normalizeLine(line.parts.sort((a, b) => a.x - b.x).map((part) => part.text).join(" ")),
    })).filter((line) => line.text && line.y > 35 && line.y < viewport.height - 35 && !/^\d{1,3}$/.test(line.text));
    const lines = allLines.filter((line) => {
      if (!isTableFragment(line.text)) return true;
      tableTextBlocksSkipped += 1;
      return false;
    });
    const leftLines = lines.filter((line) => line.minX < viewport.width * 0.48 && line.maxX < viewport.width * 0.68);
    const rightLines = lines.filter((line) => line.minX > viewport.width * 0.48 && line.minX < viewport.width * 0.78);
    const isTwoColumn = leftLines.length >= 5 && rightLines.length >= 5;

    let ordered: typeof lines;
    if (!isTwoColumn) {
      ordered = lines.sort((a, b) => b.y - a.y || a.minX - b.minX);
    } else {
      const wide = lines.filter((line) => line.maxX - line.minX > viewport.width * 0.67);
      const columnLines = lines.filter((line) => !wide.includes(line));
      const yBreaks = wide.sort((a, b) => b.y - a.y);
      ordered = [];
      let remaining = [...columnLines];
      for (const separator of [...yBreaks, { y: -1, minX: 0, maxX: 0, height: 1, parts: [], text: "" }]) {
        const segment = remaining.filter((line) => line.y > separator.y);
        remaining = remaining.filter((line) => line.y <= separator.y);
        if (segment.length) {
          const left = segment.filter((line) => line.minX < viewport.width * 0.5).sort((a, b) => b.y - a.y);
          const right = segment.filter((line) => line.minX >= viewport.width * 0.5).sort((a, b) => b.y - a.y);
          ordered.push(...(left.length && right.length ? [...left, ...right] : segment.sort((a, b) => b.y - a.y)));
        }
        if (separator.text) ordered.push(separator);
      }
    }

    let currentLines: typeof lines = [];
    const flush = () => {
      if (!currentLines.length) return;
      const text = normalizeLine(currentLines.map((line) => line.text).join(" "));
      currentLines = [];
      if (!text || text.length < 28 || /^arXiv:\s*\d{4}\./i.test(text)) return;
      if (heading(text)) {
        currentSection = text;
        paragraphs.push({ id: `${idPrefix}-p${String(paragraphs.length + 1).padStart(4, "0")}`, section: currentSection, pageNumbers: [pageNumber], text, kind: "heading" });
      } else {
        paragraphs.push({ id: `${idPrefix}-p${String(paragraphs.length + 1).padStart(4, "0")}`, section: currentSection, pageNumbers: [pageNumber], text, kind: "paragraph" });
      }
    };
    for (const line of ordered) {
      const previous = currentLines[currentLines.length - 1];
      const verticalGap = previous ? previous.y - line.y : 0;
      const sameColumn = previous ? Math.abs(previous.minX - line.minX) < viewport.width * 0.2 : true;
      if (currentLines.length && (heading(line.text) || !sameColumn || verticalGap > Math.max(line.height * 1.8, 7))) flush();
      currentLines.push(line);
    }
    flush();
    await page.cleanup();
  }

  await task.destroy();
  return {
    title: info.Title?.trim() || "",
    authors: info.Author?.trim() || "",
    pages: pageCount,
    paragraphs,
    tableTextBlocksSkipped,
    tables: [],
  };
}
