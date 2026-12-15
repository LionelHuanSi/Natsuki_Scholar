"use client";

import React from "react";
import { IconJump } from "@/components/Icons";

/**
 * Hiển thị câu trả lời của AI: **in đậm**, _nghiêng_, gạch đầu dòng "- ",
 * và nhãn trích dẫn "[Nguồn: …]" / "[出典: …]" thành chip bấm được để nhảy tới đoạn gốc.
 */
interface RichTextProps {
  text: string;
  onCitationClick?: () => void;
  citationTitle?: string;
  streaming?: boolean;
}

const CITATION = /^\[(Nguồn|出典):\s*(.+)\]$/;

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|_[^_]+_)/g).filter(Boolean);
  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={`${keyPrefix}-${index}`} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("_") && part.endsWith("_") && part.length > 2) {
      return (
        <em key={`${keyPrefix}-${index}`} className="text-slate-500">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={`${keyPrefix}-${index}`}>{part}</React.Fragment>;
  });
}

export const RichText: React.FC<RichTextProps> = ({ text, onCitationClick, citationTitle, streaming }) => {
  const blocks = text.split(/\n{2,}/);
  return (
    <div className={`space-y-2.5 text-[13px] leading-relaxed text-slate-800 ${streaming ? "typing-caret" : ""}`}>
      {blocks.map((block, blockIndex) => {
        const trimmed = block.trim();
        const citation = trimmed.match(CITATION);
        if (citation) {
          return (
            <button
              key={blockIndex}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={onCitationClick}
              disabled={!onCitationClick}
              title={citationTitle}
              className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md border border-amber-200 bg-amber-50 text-amber-800 text-[11px] font-mono hover:bg-amber-100 disabled:cursor-default transition"
            >
              <IconJump size={11} />
              <span>
                {citation[1]}: {citation[2]}
              </span>
            </button>
          );
        }
        // Gom các dòng "- " liên tiếp thành danh sách, các dòng còn lại thành đoạn văn
        const groups: Array<{ kind: "p" | "ul"; lines: string[] }> = [];
        for (const line of block.split("\n")) {
          const kind = line.trim().startsWith("- ") ? "ul" : "p";
          const last = groups[groups.length - 1];
          if (last && last.kind === kind) last.lines.push(line);
          else groups.push({ kind, lines: [line] });
        }
        return (
          <div key={blockIndex} className="space-y-1">
            {groups.map((group, groupIndex) =>
              group.kind === "ul" ? (
                <ul key={groupIndex} className="space-y-1 list-disc pl-4 marker:text-slate-400">
                  {group.lines.map((line, lineIndex) => (
                    <li key={lineIndex}>{renderInline(line.trim().slice(2), `l${blockIndex}-${groupIndex}-${lineIndex}`)}</li>
                  ))}
                </ul>
              ) : (
                <p key={groupIndex} className="whitespace-pre-line">
                  {renderInline(group.lines.join("\n"), `p${blockIndex}-${groupIndex}`)}
                </p>
              )
            )}
          </div>
        );
      })}
    </div>
  );
};
