"use client";

import React, { useMemo, useState } from "react";
import type { AcademicPaper } from "@/models/AcademicPaper";
import { IconAlert, IconClose, IconJump } from "@/components/Icons";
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
  | { kind: "figure"; src: string; alt: string; id: string; isTable: boolean };

const KNOWN_HEADING =
  /^(abstract|introduction|related work|background|preliminar(?:y|ies)|method(s|ology)?|approach|framework|architecture|experiments?|results?|ablation|analysis|discussion|conclusions?|acknowledg(e)?ments?|references|appendix|limitations?)\b/i;
const NUMBERED_HEADING = /^(\d+|[A-Z])(\.\d+)*\.?\s+[A-Z]/;
const CAPTION = /^(fig(ure)?\.?|table)\s*(\d+)/i;

function isNoise(text: string): boolean {
  const t = text.trim();
  if (/^arXiv:\d/.test(t) || /@\w+\.\w+/.test(t)) return true;
  const letters = (t.match(/[A-Za-z]/g) || []).length;
  if (letters / Math.max(1, t.length) < 0.42) return true;
  if (t.length < 35 && !/[.!?:]$/.test(t) && !CAPTION.test(t)) return true;
  return false;
}

/**
 * Trình đọc văn bản HTML 2 cột cho bài báo trích xuất từ PDF (chế độ dự phòng / dễ đọc).
 * Hỗ trợ hiển thị cả Figure & Table crops kèm phóng to Lightbox.
 */
export const GenericPaperReader: React.FC<GenericPaperReaderProps> = ({
  paper,
  highlightedText,
  renderHighlightedParagraph,
  lang,
  s,
}) => {
  const [showRefs, setShowRefs] = useState(false);
  const [zoomed, setZoomed] = useState<{ src: string; alt: string } | null>(null);

  const { body, references } = useMemo(() => {
    const crops = paper.figures.filter((f) => f.extractionType === "rendered-page-crop");
    const tables = paper.tables.filter((t) => t.extractionType === "rendered-page-crop");
    const used = new Set<string>();
    const usedNums = new Set<string>();
    const body: Block[] = [];
    const references: string[] = [];
    const hasAbstract = paper.paragraphRecords.some(
      (r) => r.section === "Abstract" || /^abstract\b/i.test(r.text.trim())
    );
    let started = !hasAbstract;
    let inRefs = false;

    for (const record of paper.paragraphRecords) {
      const text = record.text.replace(/\s+/g, " ").trim();
      if (!text || text === paper.title) continue;
      const looksHeading =
        record.kind === "heading" &&
        (KNOWN_HEADING.test(text) || NUMBERED_HEADING.test(text)) &&
        text.length < 110;
      if (!started) {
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
      if (caption) {
        const number = Number(caption[3]);
        const isTable = /^table/i.test(caption[1]);
        const numKey = `${isTable ? "t" : "f"}-${number}`;
        const asset = usedNums.has(numKey)
          ? undefined
          : (isTable ? tables : crops).find((item) => item.number === number && !used.has(item.id));
        if (isTable) {
          body.push({ kind: "p", text, id: record.id, caption: true });
          if (asset) {
            used.add(asset.id);
            usedNums.add(numKey);
            body.push({ kind: "figure", src: asset.path, alt: asset.caption.en || text.slice(0, 100), id: asset.id, isTable: true });
          }
        } else {
          if (asset) {
            used.add(asset.id);
            usedNums.add(numKey);
            body.push({ kind: "figure", src: asset.path, alt: asset.caption.en || text.slice(0, 100), id: asset.id, isTable: false });
          }
          body.push({ kind: "p", text, id: record.id, caption: true });
        }
        continue;
      }
      body.push({ kind: "p", text, id: record.id, caption: false });
    }
    return { body, references };
  }, [paper]);

  return (
    <div className="w-full bg-white px-6 md:px-9 py-8 paper-body select-text">
      <header data-no-count className="font-sans border-b border-slate-200 pb-5 mb-6">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-500 mb-2">
          <span className="px-1.5 py-0.5 rounded border border-slate-200 bg-slate-50 text-slate-700 font-semibold">
            {paper.getRanking(lang)}
          </span>
          <span>{paper.venue}</span>
          <span>· {paper.year}</span>
          {paper.sourceUrl && (
            <a href={paper.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline hover:text-slate-900">
              arXiv <IconJump size={10} />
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

      {/* Bố cục 2 cột giống bài báo khoa học trên màn hình rộng */}
      <article className="md:columns-2 md:gap-7 text-[0.94rem] leading-[1.68] text-justify space-y-3">
        {body.map((block) => {
          if (block.kind === "h2") {
            return (
              <h2
                key={block.id}
                className="font-sans text-[15px] font-bold text-slate-900 pt-3 border-b border-slate-200 pb-1 break-after-avoid"
              >
                {block.text}
              </h2>
            );
          }
          if (block.kind === "h3") {
            return (
              <h3 key={block.id} className="font-sans text-[13.5px] font-semibold text-slate-900 pt-2 break-after-avoid">
                {block.text}
              </h3>
            );
          }
          if (block.kind === "figure") {
            return (
              <figure
                key={block.id}
                className="my-2 break-inside-avoid rounded-lg border border-slate-200 bg-white p-1.5 cursor-zoom-in hover:border-slate-400 transition"
                onClick={() => setZoomed({ src: block.src, alt: block.alt })}
                title={lang === "ja" ? "クリックして拡大" : "Bấm để phóng to"}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={block.src} alt={block.alt} loading="lazy" className="w-full max-h-[22rem] object-contain bg-white rounded" />
              </figure>
            );
          }
          return block.caption ? (
            <p
              key={block.id}
              data-caption
              className="font-sans text-[11px] leading-snug text-slate-600 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 break-inside-avoid"
            >
              {renderHighlightedParagraph(block.text, highlightedText)}
            </p>
          ) : (
            <p key={block.id} className="leading-relaxed">
              {renderHighlightedParagraph(block.text, highlightedText)}
            </p>
          );
        })}
      </article>

      {references.length > 0 && (
        <section className="pt-6 mt-6 border-t border-slate-200 font-sans">
          <button
            type="button"
            onClick={() => setShowRefs((v) => !v)}
            className="text-xs font-semibold text-slate-700 underline hover:text-slate-900"
          >
            {showRefs ? s.workspace.hideReferences : `${s.workspace.showReferences} (${references.length})`}
          </button>
          {showRefs && (
            <ol className="mt-3 space-y-1.5 text-[11px] text-slate-600 list-decimal pl-5 md:columns-2 md:gap-7">
              {references.map((ref, index) => (
                <li key={index} className="break-inside-avoid">
                  {ref}
                </li>
              ))}
            </ol>
          )}
        </section>
      )}

      {zoomed && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-6"
          onClick={() => setZoomed(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="relative max-w-5xl max-h-[90vh] bg-white rounded-xl p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setZoomed(null)}
              className="absolute top-2 right-2 p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
              aria-label="close"
            >
              <IconClose size={16} />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={zoomed.src} alt={zoomed.alt} className="max-w-full max-h-[78vh] object-contain mx-auto bg-white" />
            <p className="mt-2 text-xs text-slate-600 font-sans text-center max-w-3xl mx-auto">{zoomed.alt}</p>
          </div>
        </div>
      )}
    </div>
  );
};
