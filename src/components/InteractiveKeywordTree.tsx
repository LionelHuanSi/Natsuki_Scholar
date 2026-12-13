"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { KeywordNode } from "../models/KeywordNode";
import { AcademicPaper } from "../models/AcademicPaper";
import { ResearchTopicData } from "../repositories/ResearchTopicRepository";
import type { FilteredKeyword } from "../services/FilterService";
import type { UiStrings } from "../i18n/ui";
import { IconArrowRight, IconBookOpen, IconMinus, IconPlus, IconTree } from "./Icons";

interface InteractiveKeywordTreeProps {
  topic: ResearchTopicData;
  items: FilteredKeyword[];
  collapsed: Set<string>;
  onToggleCollapse: (keywordId: string) => void;
  selectedKeywordId?: string;
  selectedPaperId?: string;
  language: "vi" | "ja";
  s: UiStrings;
  onSelectKeyword: (keyword: KeywordNode) => void;
  onSelectPaper: (paper: AcademicPaper, keyword: KeywordNode) => void;
  height?: number;
}

export const BRANCH_PALETTE = [
  { accent: "border-l-sky-500", badge: "bg-sky-50 text-sky-700 border-sky-200", curve: "var(--c-sky-500)", dot: "bg-sky-500" },
  { accent: "border-l-indigo-500", badge: "bg-indigo-50 text-indigo-700 border-indigo-200", curve: "var(--c-indigo-500)", dot: "bg-indigo-500" },
  { accent: "border-l-purple-500", badge: "bg-purple-50 text-purple-700 border-purple-200", curve: "var(--c-purple-500)", dot: "bg-purple-500" },
  { accent: "border-l-emerald-500", badge: "bg-emerald-50 text-emerald-700 border-emerald-200", curve: "var(--c-emerald-500)", dot: "bg-emerald-500" },
];

const ROOT = { x: 40, width: 270, height: 96 };
const KW = { x: 420, width: 330, height: 92 };
const PAPER = { x: 860, width: 420, height: 72, gap: 12 };
const BLOCK_GAP = 36;
const CANVAS_WIDTH = PAPER.x + PAPER.width + 40;
const MIN_SCALE = 0.5;
const MAX_SCALE = 2;

interface PaperBox {
  paper: AcademicPaper;
  y: number;
}
interface KeywordBox {
  item: FilteredKeyword;
  y: number;
  papers: PaperBox[];
  isCollapsed: boolean;
}

const curve = (x1: number, y1: number, x2: number, y2: number) => {
  const dx = (x2 - x1) * 0.5;
  return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
};

/**
 * Bản đồ từ khóa dạng cây 3 cấp: Đề tài gốc → Từ khóa (cấp 1) → Bài báo nền tảng (cấp 2).
 * Hỗ trợ zoom (cuộn chuột / nút, 50–200%), kéo thả, căn giữa, thu gọn từng nhánh
 * và làm nổi bật đường dẫn từ gốc tới nút đang chọn.
 */
export const InteractiveKeywordTree: React.FC<InteractiveKeywordTreeProps> = ({
  topic,
  items,
  collapsed,
  onToggleCollapse,
  selectedKeywordId,
  selectedPaperId,
  language,
  s,
  onSelectKeyword,
  onSelectPaper,
  height = 640,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.85);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const [hoverKw, setHoverKw] = useState<string | null>(null);
  const [hoverPaper, setHoverPaper] = useState<string | null>(null);
  const viewRef = useRef({ scale, pan });
  viewRef.current = { scale, pan };

  // ---- Bố cục động theo dữ liệu đã lọc ----
  const layout = useMemo(() => {
    let cursor = 24;
    const boxes: KeywordBox[] = items.map((item) => {
      const isCollapsed = collapsed.has(item.node.id);
      const papersHeight = isCollapsed ? 0 : item.papers.length * PAPER.height + Math.max(0, item.papers.length - 1) * PAPER.gap;
      const blockHeight = Math.max(KW.height, papersHeight);
      const top = cursor;
      const kwY = top + (blockHeight - KW.height) / 2;
      const paperTop = top + (blockHeight - papersHeight) / 2;
      cursor += blockHeight + BLOCK_GAP;
      return {
        item,
        y: kwY,
        isCollapsed,
        papers: isCollapsed ? [] : item.papers.map((paper, index) => ({ paper, y: paperTop + index * (PAPER.height + PAPER.gap) })),
      };
    });
    const totalHeight = Math.max(cursor - BLOCK_GAP + 24, ROOT.height + 48);
    const rootY = totalHeight / 2 - ROOT.height / 2;
    return { boxes, totalHeight, rootY };
  }, [items, collapsed]);

  const fitToView = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const { clientWidth: cw, clientHeight: ch } = el;
    const next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, Math.min((cw - 32) / CANVAS_WIDTH, (ch - 32) / layout.totalHeight, 1)));
    setScale(next);
    setPan({ x: (cw - CANVAS_WIDTH * next) / 2, y: Math.max(16, (ch - layout.totalHeight * next) / 2) });
  }, [layout.totalHeight]);

  // Lần đầu: vừa chiều ngang (chữ đủ lớn để đọc); người dùng cuộn/kéo để xem phần còn lại
  const fitWidth = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const { clientWidth: cw, clientHeight: ch } = el;
    const next = Math.min(1, Math.max(0.62, (cw - 24) / CANVAS_WIDTH));
    const rootBottom = (layout.rootY + ROOT.height) * next;
    // Bắt đầu từ trên cùng (nhánh liên quan nhất) nếu vẫn thấy được nút gốc; nếu không thì căn theo gốc
    const y = rootBottom + 32 < ch ? 16 : Math.min(16, ch / 2 - (layout.rootY + ROOT.height / 2) * next);
    setScale(next);
    setPan({ x: Math.max(8, (cw - CANVAS_WIDTH * next) / 2), y });
  }, [layout.rootY, layout.totalHeight]);

  useEffect(() => {
    fitWidth();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topic.key]);

  const zoomAt = useCallback((factor: number, cx?: number, cy?: number) => {
    const el = containerRef.current;
    if (!el) return;
    const { scale: current, pan: currentPan } = viewRef.current;
    const next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, current * factor));
    const px = cx ?? el.clientWidth / 2;
    const py = cy ?? el.clientHeight / 2;
    // Giữ điểm dưới con trỏ đứng yên khi phóng to/thu nhỏ
    setPan({ x: px - (px - currentPan.x) * (next / current), y: py - (py - currentPan.y) * (next / current) });
    setScale(next);
  }, []);

  // Cuộn chuột để zoom (cần listener non-passive để chặn cuộn trang)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = el.getBoundingClientRect();
      zoomAt(event.deltaY < 0 ? 1.1 : 1 / 1.1, event.clientX - rect.left, event.clientY - rect.top);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  const kwOf = (paperId: string) => layout.boxes.find((box) => box.papers.some((p) => p.paper.id === paperId))?.item.node.id;
  const selectedPaperKw = selectedPaperId ? kwOf(selectedPaperId) : undefined;
  const isKwActive = (id: string) =>
    id === selectedKeywordId || id === hoverKw || id === selectedPaperKw || (hoverPaper !== null && kwOf(hoverPaper) === id);
  const isPaperActive = (paperId: string, kwId: string) =>
    paperId === selectedPaperId || paperId === hoverPaper || kwId === hoverKw;

  const compactLabels = scale < 0.75;
  const rootTitle = language === "ja" && topic.titleJa ? topic.titleJa : topic.title;

  return (
    <div className="relative w-full bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm select-none" style={{ height }}>
      {/* Điều khiển zoom */}
      <div className="absolute top-3 right-3 z-20 flex items-center gap-1 bg-white/95 backdrop-blur border border-slate-200 px-1.5 py-1 rounded-xl shadow-sm text-xs">
        <button type="button" onClick={() => zoomAt(1 / 1.2)} className="w-7 h-7 flex items-center justify-center hover:bg-slate-100 rounded-lg text-slate-700" title={language === "ja" ? "縮小" : "Thu nhỏ"} aria-label="zoom out">
          <IconMinus size={13} />
        </button>
        <span className="text-[11px] text-slate-600 w-11 text-center font-mono" aria-live="polite">
          {Math.round(scale * 100)}%
        </span>
        <button type="button" onClick={() => zoomAt(1.2)} className="w-7 h-7 flex items-center justify-center hover:bg-slate-100 rounded-lg text-slate-700" title={language === "ja" ? "拡大" : "Phóng to"} aria-label="zoom in">
          <IconPlus size={13} />
        </button>
        <div className="w-px h-4 bg-slate-200 mx-0.5" />
        <button type="button" onClick={fitToView} className="px-2 py-1 hover:bg-slate-100 rounded-lg text-[11px] text-slate-700 font-medium">
          {language === "ja" ? "中央配置" : "Căn giữa"}
        </button>
      </div>

      {/* Chú thích cấp độ */}
      <div className="absolute bottom-3 left-3 z-20 hidden md:flex items-center gap-3 bg-white/95 backdrop-blur border border-slate-200 px-3 py-1.5 rounded-xl text-[11px] text-slate-600 shadow-sm">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-slate-900" />
          {s.map.legendLevel0}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="flex gap-0.5">
            {BRANCH_PALETTE.map((p) => (
              <span key={p.dot} className={`w-1.5 h-2.5 rounded-sm ${p.dot}`} />
            ))}
          </span>
          {s.map.legendLevel1}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm border-2 border-slate-400 bg-white" />
          {s.map.legendLevel2}
        </span>
        <span className="text-slate-400">|</span>
        <span className="italic text-slate-500">{s.map.wheelHint}</span>
      </div>

      <div
        ref={containerRef}
        onMouseDown={(e) => {
          if ((e.target as HTMLElement).closest(".tree-card")) return;
          setDrag({ x: e.clientX - pan.x, y: e.clientY - pan.y });
        }}
        onMouseMove={(e) => drag && setPan({ x: e.clientX - drag.x, y: e.clientY - drag.y })}
        onMouseUp={() => setDrag(null)}
        onMouseLeave={() => setDrag(null)}
        className={`w-full h-full relative overflow-hidden ${drag ? "cursor-grabbing" : "cursor-grab"}`}
        style={{ backgroundImage: "radial-gradient(var(--tree-grid) 1px, transparent 1px)", backgroundSize: "24px 24px" }}
      >
        <div
          style={{
            width: CANVAS_WIDTH,
            height: layout.totalHeight,
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
            transformOrigin: "0 0",
            transition: drag ? "none" : "transform 0.12s ease-out",
          }}
          className="relative"
        >
          {/* Đường nối */}
          <svg className="absolute inset-0 pointer-events-none" width={CANVAS_WIDTH} height={layout.totalHeight}>
            {layout.boxes.map((box) => {
              const palette = BRANCH_PALETTE[box.item.colorIndex % BRANCH_PALETTE.length];
              const active = isKwActive(box.item.node.id);
              const color = `rgb(${palette.curve})`;
              const kwCenter = box.y + KW.height / 2;
              const rootOut = { x: ROOT.x + ROOT.width, y: layout.rootY + ROOT.height / 2 };
              return (
                <g key={box.item.node.id}>
                  {active && <path d={curve(rootOut.x, rootOut.y, KW.x, kwCenter)} fill="none" stroke={color} strokeOpacity={0.22} strokeWidth={7} strokeLinecap="round" />}
                  <path
                    d={curve(rootOut.x, rootOut.y, KW.x, kwCenter)}
                    fill="none"
                    stroke={active ? color : "var(--tree-line)"}
                    strokeWidth={active ? 2.75 : 1.75}
                    strokeLinecap="round"
                  />
                  <circle cx={KW.x} cy={kwCenter} r={active ? 4.5 : 3} fill={active ? color : "var(--tree-dot)"} />
                  {box.papers.map(({ paper, y }) => {
                    const paperActive = isPaperActive(paper.id, box.item.node.id);
                    const end = y + PAPER.height / 2;
                    const start = KW.x + KW.width + 18;
                    return (
                      <g key={paper.id}>
                        {paperActive && <path d={curve(start, kwCenter, PAPER.x, end)} fill="none" stroke={color} strokeOpacity={0.22} strokeWidth={6} strokeLinecap="round" />}
                        <path
                          d={curve(start, kwCenter, PAPER.x, end)}
                          fill="none"
                          stroke={paperActive ? color : "var(--tree-line)"}
                          strokeWidth={paperActive ? 2.5 : 1.4}
                          strokeDasharray={paperActive ? undefined : "4 4"}
                          strokeLinecap="round"
                        />
                        <circle cx={PAPER.x} cy={end} r={paperActive ? 4 : 2.5} fill={paperActive ? color : "var(--tree-dot)"} />
                      </g>
                    );
                  })}
                </g>
              );
            })}
          </svg>

          {/* Cấp 0: Đề tài gốc */}
          <div
            style={{ position: "absolute", left: ROOT.x, top: layout.rootY, width: ROOT.width, minHeight: ROOT.height }}
            className="tree-card z-10 bg-slate-900 text-white rounded-2xl p-4 shadow-lg"
            title={rootTitle}
          >
            <div className="flex items-center gap-1.5 text-[11px] text-sky-300 font-mono uppercase tracking-wider mb-1.5">
              <IconTree size={13} />
              <span className="truncate">{language === "ja" && topic.subDomainJa ? topic.subDomainJa : topic.subDomain}</span>
            </div>
            <h2 className={`text-sm font-semibold leading-snug ${compactLabels ? "line-clamp-2" : ""}`}>{rootTitle}</h2>
          </div>

          {/* Cấp 1: Từ khóa */}
          {layout.boxes.map((box) => {
            const kw = box.item.node;
            const palette = BRANCH_PALETTE[box.item.colorIndex % BRANCH_PALETTE.length];
            const selected = kw.id === selectedKeywordId;
            const active = isKwActive(kw.id);
            return (
              <React.Fragment key={kw.id}>
                <div
                  style={{ position: "absolute", left: KW.x, top: box.y, width: KW.width, height: KW.height }}
                  onMouseEnter={() => setHoverKw(kw.id)}
                  onMouseLeave={() => setHoverKw(null)}
                  onClick={() => onSelectKeyword(kw)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onSelectKeyword(kw)}
                  aria-pressed={selected}
                  title={`${kw.labelEn} — ${kw.getLabel(language)}`}
                  className={`tree-card z-10 bg-white border ${palette.accent} border-l-4 rounded-xl px-4 py-2.5 cursor-pointer transition-all duration-150 flex flex-col justify-between ${
                    selected ? "border-slate-900 shadow-md ring-2 ring-slate-900/15" : active ? "border-slate-700 shadow-md" : "border-slate-200 hover:border-slate-400 shadow-sm"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-[10px] font-medium px-2 py-0.5 rounded-md border truncate ${palette.badge}`}>{kw.getLevel(language)}</span>
                    <span className="text-[10px] font-mono font-semibold text-slate-600 shrink-0">{kw.relevanceScore}%</span>
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-[13px] font-semibold text-slate-900 truncate leading-tight">{kw.labelEn}</h3>
                    {!compactLabels && <p className="text-[11px] text-slate-500 truncate mt-0.5">{kw.getLabel(language)}</p>}
                  </div>
                  <div className="flex items-center gap-1 text-[10px] text-slate-500">
                    <IconBookOpen size={11} className="text-slate-400" />
                    <span>{language === "ja" ? `${box.item.papers.length} 本の論文` : `${box.item.papers.length} bài báo`}</span>
                    <IconArrowRight size={10} className="opacity-60" />
                  </div>
                </div>
                {/* Nút thu gọn / mở rộng nhánh */}
                <button
                  type="button"
                  style={{ position: "absolute", left: KW.x + KW.width + 6, top: box.y + KW.height / 2 - 11 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleCollapse(kw.id);
                  }}
                  className="tree-card z-20 w-[22px] h-[22px] rounded-full border border-slate-300 bg-white text-slate-700 hover:border-slate-600 hover:text-slate-900 flex items-center justify-center shadow-sm"
                  title={box.isCollapsed ? s.map.expand : s.map.collapse}
                  aria-label={box.isCollapsed ? s.map.expand : s.map.collapse}
                  aria-expanded={!box.isCollapsed}
                >
                  {box.isCollapsed ? <IconPlus size={11} /> : <IconMinus size={11} />}
                </button>
              </React.Fragment>
            );
          })}

          {/* Cấp 2: Bài báo */}
          {layout.boxes.map((box) => {
            const palette = BRANCH_PALETTE[box.item.colorIndex % BRANCH_PALETTE.length];
            return box.papers.map(({ paper, y }) => {
              const selected = paper.id === selectedPaperId;
              const active = isPaperActive(paper.id, box.item.node.id);
              const score = box.item.node.getPaperRelevance(paper.id);
              return (
                <div
                  key={`${box.item.node.id}-${paper.id}`}
                  style={{ position: "absolute", left: PAPER.x, top: y, width: PAPER.width, height: PAPER.height }}
                  onMouseEnter={() => setHoverPaper(paper.id)}
                  onMouseLeave={() => setHoverPaper(null)}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectPaper(paper, box.item.node);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === "Enter" && onSelectPaper(paper, box.item.node)}
                  title={paper.title}
                  className={`tree-card z-10 bg-white border ${palette.accent} border-l-[3px] rounded-xl px-3.5 py-2 cursor-pointer transition-all duration-150 flex flex-col justify-between ${
                    selected ? "border-slate-900 shadow-md ring-2 ring-slate-900/15" : active ? "border-slate-700 shadow-md" : "border-slate-200 hover:border-slate-400 shadow-sm"
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-mono gap-2">
                    <span className="flex items-center gap-1.5 min-w-0">
                      <span className="px-1.5 py-0.5 rounded border border-slate-200 bg-slate-50 text-slate-700 font-semibold shrink-0">{score}%</span>
                      <span className="text-slate-500 shrink-0">{paper.year}</span>
                      {!compactLabels && <span className="text-slate-400 truncate">{paper.getRanking(language)}</span>}
                    </span>
                    <span className="text-slate-500 flex items-center gap-1 shrink-0">
                      {language === "ja" ? "読む" : "Đọc ngay"}
                      <IconArrowRight size={10} />
                    </span>
                  </div>
                  <h4 className={`text-xs font-semibold text-slate-900 leading-snug ${compactLabels ? "truncate" : "line-clamp-1"}`}>{paper.title}</h4>
                  {!compactLabels && <p className="text-[10px] text-slate-500 truncate">{paper.authors}</p>}
                </div>
              );
            });
          })}
        </div>
      </div>
    </div>
  );
};
