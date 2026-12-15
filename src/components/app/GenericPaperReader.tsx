"use client";

import React, { useMemo, useState } from "react";
import type { AcademicPaper } from "@/models/AcademicPaper";
import { IconAlert, IconJump } from "@/components/Icons";
import type { UiStrings } from "@/i18n/ui";

interface GenericPaperReaderProps {
  paper: AcademicPaper;
  highlightedText: string;
  renderHighlightedParagraph: (paragraph: string, target: string) => React.ReactNode;
  lang: "vi" | "ja";
  s: UiStrings;
}

type Block =
  | { kind: "h2"; text: string; id: string }
  | { kind: "h3"; text: string; id: string }
  | { kind: "p"; text: string; id: string; caption: boolean }
  | { kind: "figure"; src: string; alt: string; id: string };

const KNOWN_HEADING = /^(abstract|introduction|related work|background|method(s|ology)?|approach|experiments?|results?|discussion|conclusions?|acknowledg(e)?ments?|references|appendix|limitations?)\b/i;
const NUMBERED_HEADING = /^(\d+|[A-Z])(\.\d+)*\.?\s+[A-Z]/;
const CAPTION = /^(fig(ure)?\.?|table)\s*(\d+)/i;

/** Dòng nhiễu do trích xuất PDF: nhãn trục biểu đồ, số liệu bảng rời rạc, dòng arXiv, email… */
function isNoise(text: string): boolean {
  const t = text.trim();
  if (/^arXiv:\d/.test(t) || /@\w+\.\w+/.test(t)) return true;
  const letters = (t.match(/[A-Za-z]/g) || []).length;
  if (letters / Math.max(1, t.length) < 0.45) return true;
  if (t.length < 40 && !/[.!?:]$/.test(t) && !CAPTION.test(t)) return true;
  return false;
}

/**
 * Trình đọc chung cho bài báo trích xuất từ PDF (chủ đề phát hiện đối tượng).
 * Mỗi đoạn là một <p> độc lập để chọn văn bản, đánh số đoạn và nhảy tới nguồn chính xác.
 */
export const GenericPaperReader: React.FC<GenericPaperReaderProps> = ({ paper, highlightedText, renderHighlightedParagraph, lang, s }) => {
  const [showRefs, setShowRefs] = useState(false);

  const { body, references } = useMemo(() => {
    const crops = paper.figures.filter((f) => f.extractionType === "rendered-page-crop");
    const tables = paper.tables.filter((t) => t.extractionType === "rendered-page-crop");
    const used = new Set<string>();
    const body: Block[] = [];
    const references: string[] = [];
    // PDF tải lên có thể không có mục "Abstract" → hiển thị từ đầu tài liệu
    const hasAbstract = paper.paragraphRecords.some((r) => r.section === "Abstract" || /^abstract\b/i.test(r.text.trim()));
    let started = !hasAbstract;
    let inRefs = false;

    for (const record of paper.paragraphRecords) {
      const text = record.text.replace(/\s+/g, " ").trim();
      if (!text || text === paper.title) continue;
      const looksHeading = record.kind === "heading" && (KNOWN_HEADING.test(text) || NUMBERED_HEADING.test(text)) && text.length < 110;
      if (!started) {
        // Bỏ phần đầu trang (tiêu đề, tác giả, đơn vị) — đã hiển thị ở header
        if (looksHeading && /^abstract/i.test(text)) started = true;
        else if (record.section === "Abstract") started = true;
        else continue;
      }
      if (looksHeading && /^references/i.test(text)) {
        inRefs = true;
        continue;
      }
      if (inRefs) {
        if (looksHeading && /^(appendix|[A-Z]\.\s)/i.test(text)) inRefs = false;
        else {
          references.push(text);
          continue;
        }
      }
      if (looksHeading) {
        body.push({ kind: /^\d+\.\d+/.test(text) ? "h3" : "h2", text, id: record.id });
        continue;
      }
      if (record.kind === "heading" || isNoise(text)) continue;

      const caption = text.match(CAPTION);
      body.push({ kind: "p", text, id: record.id, caption: Boolean(caption) });
      if (caption) {
        const number = Number(caption[3]);
        const isTable = /^table/i.test(caption[1]);
        const asset = (isTable ? tables : crops).find((item) => item.number === number && !used.has(item.id));
        if (asset) {
          used.add(asset.id);
          body.push({ kind: "figure", src: asset.path, alt: asset.caption.en || text.slice(0, 80), id: asset.id });
        }
      }
    }
    return { body, references };
  }, [paper]);

  return (
    <div className="w-full bg-white px-6 md:px-10 py-8 paper-body select-text">
      <header data-no-count className="font-sans border-b border-slate-200 pb-5 mb-6">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-500 mb-2">
          <span className="px-1.5 py-0.5 rounded border border-slate-200 bg-slate-50 text-slate-700 font-semibold">{paper.getRanking(lang)}</span>
          <span>{paper.venue}</span>
          <span>· {paper.year}</span>
          {paper.sourceUrl && (
            <a href={paper.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline hover:text-slate-900">
              arXiv <IconJump size={10} />
            </a>
          )}
          {paper.pdfUrl && (
            <a href={paper.pdfUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline hover:text-slate-900">
              PDF <IconJump size={10} />
            </a>
          )}
        </div>
        <h1 className="text-xl md:text-2xl font-bold text-slate-900 leading-snug font-serif">{paper.title}</h1>
        <p className="text-xs text-slate-600 mt-2">{paper.authors}</p>
        {paper.getRelevance(lang) && (
          <p className="mt-3 text-[12px] leading-relaxed text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
            <span className="font-semibold text-slate-900">{lang === "ja" ? "AI要約: " : "Tóm tắt AI: "}</span>
            {paper.getRelevance(lang)}
          </p>
        )}
        <p className="mt-2 flex items-center gap-1.5 text-[10px] text-slate-400">
          <IconAlert size={11} />
          {s.workspace.extractedNote}
        </p>
      </header>

      <article className="space-y-4 text-justify max-w-3xl mx-auto">
        {body.map((block) => {
          if (block.kind === "h2" || block.kind === "h3")
            return block.kind === "h2" ? (
              <h2 key={block.id} className="font-sans text-base md:text-lg font-bold text-slate-900 pt-4 border-b border-slate-200 pb-1">
                {block.text}
              </h2>
            ) : (
              <h3 key={block.id} className="font-sans text-sm md:text-base font-semibold text-slate-900 pt-2">
                {block.text}
              </h3>
            );
          if (block.kind === "figure")
            return (
              <figure key={block.id} className="my-3 flex justify-center rounded-lg border border-slate-200 bg-white p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={block.src} alt={block.alt} loading="lazy" className="max-w-full max-h-[28rem] object-contain" />
              </figure>
            );
          return block.caption ? (
            <p key={block.id} data-caption className="font-sans text-[12px] leading-relaxed text-slate-600 bg-slate-50 border border-slate-200 rounded-md px-3 py-2">
              {renderHighlightedParagraph(block.text, highlightedText)}
            </p>
          ) : (
            <p key={block.id} className="leading-relaxed">
              {renderHighlightedParagraph(block.text, highlightedText)}
            </p>
          );
        })}

        {references.length > 0 && (
          <section className="pt-4 font-sans">
            <button type="button" onClick={() => setShowRefs((v) => !v)} className="text-xs font-semibold text-slate-700 underline hover:text-slate-900">
              {showRefs ? s.workspace.hideReferences : `${s.workspace.showReferences} (${references.length})`}
            </button>
            {showRefs && (
              <ol className="mt-3 space-y-1.5 text-[11px] text-slate-600 list-decimal pl-5">
                {references.map((ref, index) => (
                  <li key={index}>{ref}</li>
                ))}
              </ol>
            )}
          </section>
        )}
      </article>
    </div>
  );
};
