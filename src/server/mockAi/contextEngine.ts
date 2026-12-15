import { findGlossaryTerms, type GlossaryEntry } from "@/data/glossary";
import { normalizeForMatch, TRANSLATION_MEMORY } from "@/data/translationMemory";
import type { PaperContextSource } from "@/server/catalog";

/**
 * Engine "AI giả lập" cho tính năng bôi đen → giải thích ngữ cảnh / dịch thuật.
 * Không gọi LLM: phân tích câu bằng luật (loại câu, thực thể, thuật ngữ, vị trí trong bài)
 * rồi ghép thành câu trả lời có cấu trúc giống một LLM được prompt tốt.
 */

export type Lang = "vi" | "ja";

export interface ContextRequest {
  mode: "explain" | "translate";
  lang: Lang;
  selectedText: string;
  paragraph: string;
  section: string;
  prevParagraph: string;
  nextParagraph: string;
  paragraphIndex: number;
  customPrompt?: string;
}

export interface ContextAnswer {
  /** Câu nguyên văn chứa vùng bôi đen (khối "Nguyên văn bài báo"). */
  quote: string;
  text: string;
  /** Chất lượng bản dịch: tm = khớp bộ nhớ dịch, term = dịch thuật ngữ, draft = bản nháp. */
  quality: "tm" | "term" | "draft" | "explain";
  terms: Array<{ en: string; local: string }>;
}

type SentenceKind = "contribution" | "limitation" | "result" | "method" | "background" | "conclusion" | "generic";

const L = <T,>(lang: Lang, vi: T, ja: T): T => (lang === "ja" ? ja : vi);

// ------------------------------------------------------------------
// Phân tích câu
// ------------------------------------------------------------------

export function splitSentences(text: string): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const parts = clean.match(/[^.!?。！？]+(?:[.!?。！？]+(?=\s|$)|$)/g) ?? [clean];
  // Ghép lại các mảnh bị cắt sai do viết tắt (e.g., et al., Fig., vs.)
  const merged: string[] = [];
  for (const part of parts.map((p) => p.trim()).filter(Boolean)) {
    const last = merged[merged.length - 1];
    if (last && /(\bet al|\bFig|\bEq|\bvs|\be\.g|\bi\.e|\bNo)\.$/i.test(last)) merged[merged.length - 1] = `${last} ${part}`;
    else merged.push(part);
  }
  return merged;
}

function containingSentence(selected: string, paragraph: string): string {
  const target = normalizeForMatch(selected);
  const sentences = splitSentences(paragraph);
  const hit = sentences.find((s) => normalizeForMatch(s).includes(target));
  if (hit) return hit;
  // Vùng chọn vắt qua nhiều câu: lấy chuỗi câu bao trọn vùng chọn
  const head = normalizeForMatch(selected.slice(0, 40));
  const start = sentences.findIndex((s) => normalizeForMatch(s).includes(head));
  return start >= 0 ? sentences.slice(start, start + 3).join(" ") : selected;
}

function classify(text: string): SentenceKind {
  const t = text.toLowerCase();
  if (/\b(we|this paper|this work|our (method|model|approach))\b.{0,40}\b(propose|present|introduce|design|develop|build|construct|exploit)\w*/.test(t) || /\bdubbed\b|\bcalled\b.{0,30}\(/.test(t)) return "contribution";
  if (/\d+(\.\d+)?\s*(%|×|x\b|fps|ap|map|ms|times)/.test(t) || /\b(outperform|surpass|achiev|state-of-the-art|improv)\w*/.test(t)) return "result";
  if (/\b(however|but|nevertheless|although|suffer|limit|hinder|hamper|drawback|bottleneck|negatively|adversely|slow|challeng|difficult|lack)\w*/.test(t)) return "limitation";
  if (/\b(in conclusion|we conclude|future work|in summary|we hope)\b/.test(t)) return "conclusion";
  if (/\b(consist|compos|adopt|employ|appl|leverag|utiliz|module|layer|block|branch|stage|step|then|first|specifically)\w*/.test(t)) return "method";
  if (/\b(has become|have become|is a|are a|widely|recently|in recent years|traditional|existing|over the past)\b/.test(t)) return "background";
  return "generic";
}

const DATASETS = ["COCO", "Objects365", "IP102", "P15", "ImageNet", "PASCAL VOC", "VOC", "LVIS", "CrowdHuman"];
const NOT_METHOD = new Set(["We", "In", "The", "This", "Our", "However", "But", "AP", "FPS", "GPU", "CPU", "ms", "NMS", "IoU", "T4", "Fig", "Table", "Eq", "To", "For", "It", "As", "On", "With", "And", "Then", "First", "After", "Recently", "Specifically", "Furthermore", "Moreover", "Nevertheless", "Besides", "Compared", "Code", "Extensive"]);

export function extractEntities(text: string) {
  const metrics = Array.from(
    text.matchAll(
      /(?<![\d.])(\d+(?:\.\d+)?%?(?:\s*\/\s*\d+(?:\.\d+)?%?)*\s*(?:AP(?:val|50|75|S|M|L)?|mAP\d*|FPS|ms|GFLOPs|FLOPs|epochs|times|fewer parameters|less latency|parameters)\b|\d+(?:\.\d+)?×\s*\w+|\d+(?:\.\d+)?\s*%(?!\s*\/))/gi
    )
  )
    .map((m) => m[1].replace(/\s+/g, " ").trim())
    .filter((v, i, a) => a.indexOf(v) === i)
    .slice(0, 4);
  const datasets = DATASETS.filter((d) => new RegExp(`\\b${d}\\b`, "i").test(text));
  const methods = Array.from(text.matchAll(/\b([A-Z][A-Za-z]*(?:[-/][A-Za-z0-9]+)+|[A-Z]{2,}[a-z]*\d*(?:-[A-Z0-9]+)*|[A-Z][a-z]+[A-Z][A-Za-z0-9]*|YOLOv?\d*[A-Za-z-]*)\b/g))
    .map((m) => m[1])
    .filter((name) => !NOT_METHOD.has(name) && !DATASETS.some((d) => d.toLowerCase() === name.toLowerCase()) && !/^\d/.test(name))
    .filter((v, i, a) => a.indexOf(v) === i)
    .slice(0, 4);
  return { metrics, datasets, methods };
}

function sectionRole(section: string, lang: Lang): string {
  const s = section.toLowerCase();
  if (/abstract|tóm tắt/.test(s)) return L(lang, "phần tóm tắt, nơi tác giả nêu vấn đề, giải pháp và kết quả nổi bật nhất", "論文の要旨で、課題・解決策・主要な結果がまとめられている部分");
  if (/introduction|giới thiệu/.test(s)) return L(lang, "phần mở đầu, nơi tác giả giải thích vì sao bài toán quan trọng và còn khó ở đâu", "序論で、課題の重要性と未解決の難しさを説明する部分");
  if (/related|background|prior/.test(s)) return L(lang, "phần nghiên cứu liên quan, nơi tác giả điểm lại các phương pháp trước đó", "関連研究で、従来手法を整理する部分");
  if (/method|approach|model|architecture|encoder|decoder|design|framework|network|module|query|loss|^\d+\.\d/.test(s)) return L(lang, "phần phương pháp, nơi tác giả mô tả chi tiết cách mô hình hoạt động", "手法の章で、モデルの仕組みを詳しく説明する部分");
  if (/experiment|result|ablation|comparison|evaluation|sota|implementation|dataset|coco/.test(s)) return L(lang, "phần thực nghiệm, nơi tác giả chứng minh phương pháp bằng số liệu", "実験の章で、数値によって手法の有効性を示す部分");
  if (/discussion|limitation/.test(s)) return L(lang, "phần thảo luận, nơi tác giả phân tích ưu nhược điểm", "考察で、長所と短所を分析する部分");
  if (/conclusion|kết luận/.test(s)) return L(lang, "phần kết luận, nơi tác giả tóm lại đóng góp và hướng phát triển", "結論で、貢献と今後の展望をまとめる部分");
  return L(lang, "phần thân bài của bài báo", "本文の一部");
}

function joinList(items: string[], lang: Lang): string {
  if (items.length <= 1) return items.join("");
  return lang === "ja" ? items.join("、") : `${items.slice(0, -1).join(", ")} và ${items[items.length - 1]}`;
}

function goalOf(text: string, lang: Lang): string {
  const t = text.toLowerCase();
  const speed = /speed|fast|latency|real-time|efficien|fps|cost/.test(t);
  const acc = /accura|precision|ap\b|performance|quality/.test(t);
  if (/nms/.test(t)) return L(lang, "loại bỏ bước hậu xử lý NMS vốn làm chậm và khó tinh chỉnh", "速度低下と調整の手間の原因となるNMS後処理をなくすこと");
  if (speed && acc) return L(lang, "vừa tăng tốc độ vừa giữ (hoặc nâng) độ chính xác", "速度を上げつつ精度を維持（または向上）すること");
  if (speed) return L(lang, "tăng tốc độ xử lý để đáp ứng thời gian thực", "リアルタイムに対応できるよう処理を高速化すること");
  if (acc) return L(lang, "nâng độ chính xác phát hiện", "検出精度を高めること");
  if (/scale|small/.test(t)) return L(lang, "phát hiện tốt vật thể ở nhiều kích thước, nhất là vật thể nhỏ", "さまざまなサイズ、特に小さな物体をうまく検出すること");
  return L(lang, "giải quyết hạn chế đã nêu ở phần trước", "前述の課題を解決すること");
}

function issueOf(text: string, lang: Lang): string {
  const t = text.toLowerCase();
  if (/nms/.test(t)) return L(lang, "bước NMS làm tăng độ trễ và khiến kết quả nhạy với ngưỡng cài đặt", "NMSが遅延を増やし、結果が閾値設定に左右されること");
  if (/computational cost|compute|memory|expensive|overhead|redundan/.test(t)) return L(lang, "chi phí tính toán / bộ nhớ quá cao để dùng thực tế", "計算・メモリコストが実用には高すぎること");
  if (/converge/.test(t)) return L(lang, "mô hình hội tụ chậm, phải huấn luyện rất lâu", "収束が遅く、学習に長い時間がかかること");
  if (/occlu/.test(t)) return L(lang, "khó nhận ra vật thể bị che khuất", "遮蔽された物体を認識しにくいこと");
  if (/small|scale/.test(t)) return L(lang, "kém hiệu quả với vật thể nhỏ hoặc kích thước thay đổi lớn", "小さな物体やサイズ変化の大きい物体に弱いこと");
  if (/similar|inter-class|intra-class/.test(t)) return L(lang, "các lớp quá giống nhau nên dễ nhầm lẫn", "クラス同士が似ていて混同しやすいこと");
  if (/manual|labor|time and effort|cumbersome/.test(t)) return L(lang, "phụ thuộc nhiều vào sức người, tốn thời gian", "人手に大きく依存し時間がかかること");
  return L(lang, "phương pháp hiện có chưa đáp ứng tốt yêu cầu đặt ra", "既存手法が要求を十分に満たしていないこと");
}

function metricPlain(metrics: string[], lang: Lang): string {
  const joined = metrics.join(" ").toLowerCase();
  const notes: string[] = [];
  if (/ap|map/.test(joined)) notes.push(L(lang, "AP càng cao nghĩa là mô hình tìm đúng và khoanh khung chuẩn hơn", "APが高いほど正しく検出し枠も正確です"));
  if (/fps/.test(joined)) notes.push(L(lang, "FPS càng cao càng nhanh — trên 30 FPS là đủ cho video trực tiếp", "FPSが高いほど高速で、30 FPS以上ならライブ映像に十分です"));
  if (/ms|latency/.test(joined)) notes.push(L(lang, "độ trễ (ms) càng thấp, phản hồi càng tức thì", "遅延（ms）が小さいほど応答が速くなります"));
  if (/param|flops/.test(joined)) notes.push(L(lang, "ít tham số / FLOPs hơn nghĩa là mô hình nhẹ, chạy được trên máy yếu", "パラメータやFLOPsが少ないほど軽量で低性能機でも動きます"));
  return notes.join(L(lang, "; ", "。"));
}

// ------------------------------------------------------------------
// Thuật ngữ
// ------------------------------------------------------------------

interface TermLine {
  en: string;
  local: string;
  def: string;
  example?: string;
}

function collectTerms(text: string, paper: PaperContextSource | null, lang: Lang, limit = 3): TermLine[] {
  const lines: TermLine[] = [];
  const lower = text.toLowerCase();
  if (paper) {
    for (const [term, def] of Object.entries(paper.dictionary)) {
      if (lines.length >= limit) break;
      if (term.length > 2 && lower.includes(term.toLowerCase())) {
        const local = paper.translations[term] || term;
        lines.push({ en: term, local, def: def.replace(/^[^:：]{0,80}[:：]\s*/, "") });
      }
    }
  }
  for (const entry of findGlossaryTerms(text, 6)) {
    if (lines.length >= limit) break;
    if (lines.some((line) => line.en.toLowerCase() === entry.en.toLowerCase())) continue;
    lines.push(glossaryLine(entry, lang));
  }
  return lines;
}

function glossaryLine(entry: GlossaryEntry, lang: Lang): TermLine {
  return {
    en: entry.en,
    local: lang === "ja" ? entry.ja : entry.vi,
    def: lang === "ja" ? entry.defJa : entry.defVi,
    example: lang === "ja" ? entry.exampleJa : entry.exampleVi,
  };
}

function isGenericCurated(text: string): boolean {
  return /^Trong ngữ cảnh của bài báo|^論文「/.test(text);
}

// ------------------------------------------------------------------
// Giải thích ngữ cảnh
// ------------------------------------------------------------------

function coreExplanation(focus: string, kind: SentenceKind, lang: Lang, terms: TermLine[]): string {
  const { metrics, datasets, methods } = extractEntities(focus);
  const termNames = terms.slice(0, 2).map((t) => t.local);
  const subject = methods[0] || termNames[0] || "";
  switch (kind) {
    case "contribution":
      return L(
        lang,
        `Đây là đóng góp chính của bài: tác giả đề xuất ${methods.length ? joinList(methods.slice(0, 2), lang) : "một cách tiếp cận mới"}${termNames.length ? ` (liên quan tới ${joinList(termNames, lang)})` : ""} nhằm ${goalOf(focus, lang)}.`,
        `この論文の主要な貢献です。著者は${goalOf(focus, lang)}を目的として、${methods.length ? joinList(methods.slice(0, 2), lang) : "新しい手法"}${termNames.length ? `（${joinList(termNames, lang)}に関連）` : ""}を提案しています。`
      );
    case "result": {
      const plain = metricPlain(metrics, lang);
      return L(
        lang,
        `Đây là kết quả định lượng${datasets.length ? ` trên ${joinList(datasets, lang)}` : ""}: ${metrics.length ? joinList(metrics, lang) : "mô hình cải thiện rõ so với các phương pháp trước"}${methods.length > 1 ? `, khi so sánh ${methods[0]} với ${joinList(methods.slice(1, 3), lang)}` : methods.length ? ` của ${methods[0]}` : ""}.${plain ? ` Hiểu đơn giản: ${plain}.` : ""}`,
        `${datasets.length ? `${joinList(datasets, lang)}での` : ""}定量的な結果です：${metrics.length ? joinList(metrics, lang) : "従来手法より明確に改善"}${methods.length > 1 ? `（${methods[0]}と${joinList(methods.slice(1, 3), lang)}の比較）` : methods.length ? `（${methods[0]}）` : ""}。${plain ? `簡単に言うと、${plain}。` : ""}`
      );
    }
    case "limitation":
      return L(
        lang,
        `Tác giả đang chỉ ra một hạn chế${subject ? ` của ${subject}` : ""}: ${issueOf(focus, lang)}. Đây là "động lực" (motivation) để bài báo đưa ra giải pháp ở các đoạn sau — khi đọc tiếp, hãy tìm câu bắt đầu bằng "we propose".`,
        `著者は${subject ? `${subject}の` : ""}課題を指摘しています：${issueOf(focus, lang)}。これが後の段落で解決策を提示する「動機（motivation）」になります。続きでは「we propose」で始まる文に注目しましょう。`
      );
    case "method":
      return L(
        lang,
        `Đoạn này mô tả cách hoạt động của ${subject || "phương pháp"}${terms[0] ? `. Ý chính: ${terms[0].local.toLowerCase()} — ${terms[0].def.charAt(0).toLowerCase()}${terms[0].def.slice(1)}` : "."}`,
        `この部分は${subject || "手法"}の仕組みを説明しています。${terms[0] ? `要点：${terms[0].local}とは、${terms[0].def}` : ""}`
      );
    case "background":
      return L(
        lang,
        `Đây là phần bối cảnh: tác giả nhắc lại hiện trạng của lĩnh vực${termNames.length ? ` (${joinList(termNames, lang)})` : ""} để người đọc hiểu vì sao vấn đề sắp nêu là quan trọng.`,
        `背景の説明です。著者は${termNames.length ? `${joinList(termNames, lang)}に関する` : ""}分野の現状を振り返り、これから述べる課題がなぜ重要かを示しています。`
      );
    case "conclusion":
      return L(lang, "Tác giả đang tổng kết đóng góp và gợi mở hướng nghiên cứu tiếp theo.", "著者は貢献をまとめ、今後の研究の方向性を示しています。");
    default:
      return L(
        lang,
        `Câu này trình bày ${termNames.length ? joinList(termNames, lang) : "một ý bổ trợ"} trong mạch lập luận của bài${methods.length ? `, xoay quanh ${joinList(methods.slice(0, 2), lang)}` : ""}.`,
        `この文は論文の論理展開の中で${termNames.length ? joinList(termNames, lang) : "補足的な内容"}を述べています${methods.length ? `（${joinList(methods.slice(0, 2), lang)}が中心）` : ""}。`
      );
  }
}

function flowHint(prev: string, next: string, lang: Lang): string {
  const nextFirst = splitSentences(next)[0] || "";
  const nextKind = nextFirst ? classify(nextFirst) : "generic";
  const prevKind = prev ? classify(splitSentences(prev).slice(-1)[0] || "") : "generic";
  const parts: string[] = [];
  if (prevKind === "limitation") parts.push(L(lang, "đoạn trước vừa nêu một hạn chế, đoạn này là phản hồi cho hạn chế đó", "前の段落で課題が示され、この段落はそれへの応答です"));
  if (nextKind === "result") parts.push(L(lang, "đoạn tiếp theo đưa ra số liệu kiểm chứng", "次の段落では検証のための数値が示されます"));
  else if (nextKind === "method") parts.push(L(lang, "đoạn tiếp theo đi vào chi tiết cách làm", "次の段落では具体的な方法に入ります"));
  else if (nextKind === "contribution") parts.push(L(lang, "đoạn tiếp theo giới thiệu giải pháp của tác giả", "次の段落では著者の解決策が紹介されます"));
  return parts.length ? `${parts.join(L(lang, "; ", "。"))}.`.replace(/。\.$/, "。") : "";
}

type PromptIntent = "simple" | "deeper" | "example" | "summary" | "compare" | "why" | "free" | null;

function detectIntent(prompt?: string): PromptIntent {
  if (!prompt || !prompt.trim()) return null;
  const p = prompt.toLowerCase();
  if (/tóm tắt|1 câu|một câu|ngắn gọn|要約|一文|1文|summar/.test(p)) return "summary";
  if (/ví dụ|minh họa|thực tế|具体例|例|応用|example/.test(p)) return "example";
  if (/so sánh|khác nhau|khác gì|比較|違い|compare|vs/.test(p)) return "compare";
  if (/tại sao|vì sao|lý do|なぜ|理由|why/.test(p)) return "why";
  if (/đơn giản|dễ hiểu|người mới|cơ bản|分かりやすく|わかりやすく|初心者|簡単|simple|beginner/.test(p)) return "simple";
  if (/chi tiết|sâu hơn|nguyên lý|cơ chế|詳細|詳しく|原理|仕組み|detail|deeper/.test(p)) return "deeper";
  return "free";
}

export function buildExplanation(req: ContextRequest, paper: PaperContextSource | null): ContextAnswer {
  const { lang } = req;
  const selected = req.selectedText.replace(/\s+/g, " ").trim();
  const quote = selected.length < 80 ? containingSentence(selected, req.paragraph || selected) : selected;
  const focus = quote;
  const kind = classify(focus);
  const terms = collectTerms(`${selected} ${selected.length < 80 ? focus : ""}`, paper, lang, 3);
  const words = selected.split(/\s+/).length;
  const section = req.section || L(lang, "không rõ mục", "不明な節");
  const where = L(lang, `Đoạn ${req.paragraphIndex || "?"} · ${section}`, `第${req.paragraphIndex || "?"}段落・${section}`);

  let core = coreExplanation(focus, kind, lang, terms);
  if (paper?.curated) {
    const curated = paper.curated(selected, lang);
    if (curated && !isGenericCurated(curated)) core = curated;
  }

  const intent = detectIntent(req.customPrompt);
  const termBlock = terms.length
    ? `**${L(lang, "Thuật ngữ cần nắm", "押さえておきたい用語")}:**\n${terms.map((t) => `- **${t.local}**${t.local.toLowerCase() === t.en.toLowerCase() ? "" : ` · ${t.en}`}: ${t.def}`).join("\n")}`
    : "";
  const sourceTag = `[${L(lang, "Nguồn", "出典")}: ${where}]`;

  // Người dùng bôi đen đúng một thuật ngữ → trả lời dạng "từ điển trong ngữ cảnh"
  const exactTerm = words <= 5 ? findGlossaryTerms(selected, 1)[0] : undefined;

  if (intent === "summary") {
    const summary = L(lang, `**Tóm tắt 1 câu:** ${core.split(/(?<=[.。])\s/)[0]}`, `**一文で要約:** ${core.split(/(?<=[。.])/)[0]}`);
    return { quote, text: `${summary}\n\n${sourceTag}`, quality: "explain", terms: terms.map(({ en, local }) => ({ en, local })) };
  }

  const blocks: string[] = [];
  if (exactTerm && intent !== "compare") {
    const line = glossaryLine(exactTerm, lang);
    blocks.push(`**${line.local}**\nEN: ${exactTerm.en} · ${lang === "ja" ? `VI: ${exactTerm.vi}` : `JA: ${exactTerm.ja}`}\n\n${line.def}`);
    blocks.push(`**${L(lang, "Trong bài này", "この論文では")}:** ${core}`);
    if (intent !== "deeper") blocks.push(`**${L(lang, "Ví dụ dễ hiểu", "身近な例")}:** ${line.example}`);
  } else {
    blocks.push(`**${L(lang, "Ngữ cảnh", "文脈")}:** ${L(lang, `Đoạn bạn chọn nằm ở mục “${section}” — ${sectionRole(section, lang)}.`, `選択箇所は「${section}」にあり、${sectionRole(section, lang)}です。`)}`);
    blocks.push(`**${L(lang, "Diễn giải", "解説")}:** ${core}`);
    if (termBlock) blocks.push(termBlock);
  }

  if (intent === "simple") {
    const t = terms[0];
    blocks.unshift(
      L(
        lang,
        `**Nói đơn giản:** ${t ? `${t.local} giống như ${t.example ? t.example.charAt(0).toLowerCase() + t.example.slice(1) : t.def.toLowerCase()}` : "đoạn này đang giải thích một bước nhỏ trong cách mô hình nhìn và đoán vật thể."}`,
        `**かんたんに言うと:** ${t ? `${t.local}は、${t.example || t.def}` : "この部分は、モデルが物体を見て推定する手順の一部を説明しています。"}`
      )
    );
  }
  if (intent === "deeper") {
    const prevLast = splitSentences(req.prevParagraph).slice(-1)[0];
    const nextFirst = splitSentences(req.nextParagraph)[0];
    blocks.push(
      `**${L(lang, "Phân tích sâu", "詳しい分析")}:** ${L(
        lang,
        `${prevLast ? `Đoạn trước kết thúc bằng ý: “${truncate(prevLast, 140)}”. ` : ""}Đoạn đang đọc ${kind === "limitation" ? "nêu vấn đề" : kind === "result" ? "chứng minh bằng số liệu" : "phát triển tiếp lập luận"}${nextFirst ? `, và đoạn sau mở ra: “${truncate(nextFirst, 140)}”` : ""}. ${terms[1] ? `Cần hiểu thêm khái niệm ${terms[1].local}: ${terms[1].def}` : ""}`,
        `${prevLast ? `前の段落は「${truncate(prevLast, 120)}」で終わります。` : ""}この段落は${kind === "limitation" ? "課題を提示し" : kind === "result" ? "数値で裏付け" : "議論をさらに展開し"}${nextFirst ? `、次の段落は「${truncate(nextFirst, 120)}」と続きます` : "ています"}。${terms[1] ? `${terms[1].local}も理解しておきましょう：${terms[1].def}` : ""}`
      ).trim()}`
    );
  }
  if (intent === "example") {
    const examples = terms.filter((t) => t.example).slice(0, 2);
    blocks.push(
      `**${L(lang, "Ví dụ minh họa", "具体例")}:**\n${
        examples.length
          ? examples.map((t) => `- ${t.local}: ${t.example}`).join("\n")
          : L(lang, "- Hãy hình dung camera ngoài ruộng chụp 30 ảnh mỗi giây; phương pháp trong đoạn này quyết định mô hình có kịp xử lý từng ảnh hay không.", "- 畑のカメラが毎秒30枚撮影する場面を想像してください。この段落の手法は、各画像を処理しきれるかどうかを左右します。")
      }`
    );
  }
  if (intent === "compare") {
    const { methods } = extractEntities(`${req.prevParagraph} ${focus} ${req.nextParagraph}`);
    blocks.push(
      `**${L(lang, "So sánh", "比較")}:** ${
        methods.length >= 2
          ? L(lang, `Trong ngữ cảnh này, ${methods[0]} được đặt cạnh ${joinList(methods.slice(1, 3), lang)}. Điểm khác biệt mấu chốt mà tác giả nhấn mạnh là ${goalOf(focus, lang)}.`, `この文脈では${methods[0]}と${joinList(methods.slice(1, 3), lang)}が比較されています。著者が強調する違いは、${goalOf(focus, lang)}です。`)
          : L(lang, "Đoạn này chưa nêu rõ hai phương pháp để so sánh; hãy bôi đen câu có tên mô hình cụ thể (ví dụ “RT-DETR outperforms DINO”).", "この段落には比較対象が明示されていません。具体的なモデル名を含む文（例：「RT-DETR outperforms DINO」）を選択してください。")
      }`
    );
  }
  if (intent === "why") {
    blocks.push(`**${L(lang, "Vì sao tác giả làm vậy", "なぜそうするのか")}:** ${L(lang, `Vì ${issueOf(`${req.prevParagraph} ${focus}`, lang)}; mục tiêu là ${goalOf(focus, lang)}.`, `${issueOf(`${req.prevParagraph} ${focus}`, lang)}ため、${goalOf(focus, lang)}を目指しています。`)}`);
  }
  if (intent === "free" && req.customPrompt) {
    blocks.unshift(L(lang, `**Về câu hỏi “${truncate(req.customPrompt, 80)}”:** dựa trên đoạn đang đọc, câu trả lời ngắn gọn là — ${core}`, `**「${truncate(req.customPrompt, 60)}」について:** 読んでいる段落に基づくと、要点は次の通りです。${core}`));
  }

  const flow = flowHint(req.prevParagraph, req.nextParagraph, lang);
  if (flow && intent !== "deeper") blocks.push(`**${L(lang, "Mạch đọc", "読み進め方")}:** ${flow}`);
  blocks.push(sourceTag);

  return { quote, text: blocks.join("\n\n"), quality: "explain", terms: terms.map(({ en, local }) => ({ en, local })) };
}

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;
}

// ------------------------------------------------------------------
// Dịch thuật
// ------------------------------------------------------------------

function lookupMemory(sentence: string, lang: Lang): string | null {
  const target = normalizeForMatch(sentence);
  if (target.length < 8) return null;
  for (const unit of TRANSLATION_MEMORY) {
    const source = normalizeForMatch(unit.en);
    if (source === target || source.includes(target) && target.length > source.length * 0.8 || target.includes(source) && source.length > target.length * 0.8) {
      return lang === "ja" ? unit.ja : unit.vi;
    }
  }
  return null;
}

function memoryContaining(fragment: string, lang: Lang): { source: string; translated: string } | null {
  const target = normalizeForMatch(fragment);
  for (const unit of TRANSLATION_MEMORY) {
    if (normalizeForMatch(unit.en).includes(target)) return { source: unit.en, translated: lang === "ja" ? unit.ja : unit.vi };
  }
  return null;
}

export function buildTranslation(req: ContextRequest, paper: PaperContextSource | null): ContextAnswer {
  const { lang } = req;
  const selected = req.selectedText.replace(/\s+/g, " ").trim();
  const words = selected.split(/\s+/).length;
  const quote = selected.length < 80 ? containingSentence(selected, req.paragraph || selected) : selected;
  const terms = collectTerms(selected, paper, lang, 4);

  // 1) Cụm từ ngắn: ưu tiên bảng dịch riêng của bài, sau đó từ điển chung
  if (words <= 6) {
    const own = paper && Object.entries(paper.translations).find(([term]) => term.toLowerCase() === selected.toLowerCase());
    const entry = findGlossaryTerms(selected, 1)[0];
    const head = own ? own[1] : entry ? (lang === "ja" ? entry.ja : entry.vi) : null;
    if (head) {
      const inSentence = memoryContaining(selected, lang);
      const lines = [`**${head}**`];
      if (entry) lines.push(lang === "ja" ? entry.defJa : entry.defVi);
      if (inSentence) lines.push(`${L(lang, "Trong câu gốc", "原文の文脈")}: ${inSentence.translated}`);
      return { quote, text: lines.join("\n\n"), quality: "term", terms: terms.map(({ en, local }) => ({ en, local })) };
    }
  }

  // 2) Bộ nhớ dịch cấp câu
  const sentences = splitSentences(selected);
  const translated = sentences.map((s) => lookupMemory(s, lang));
  if (translated.length && translated.every(Boolean)) {
    return { quote, text: translated.join(L(lang, " ", "")), quality: "tm", terms: terms.map(({ en, local }) => ({ en, local })) };
  }
  if (sentences.length === 1) {
    const container = memoryContaining(selected, lang);
    if (container) {
      return {
        quote,
        text: `${container.translated}\n\n${L(lang, "_(Cụm bạn chọn nằm trong câu trên — đã dịch trọn câu để giữ đúng nghĩa.)_", "_（選択範囲を含む文全体を訳しました。）_")}`,
        quality: "tm",
        terms: terms.map(({ en, local }) => ({ en, local })),
      };
    }
  }

  // 3) Bản dịch nháp: dịch được câu nào thì dịch, câu còn lại diễn ý + bảng thuật ngữ
  const parts: string[] = [];
  sentences.forEach((sentence, index) => {
    const hit = translated[index];
    if (hit) parts.push(hit);
    else {
      const kind = classify(sentence);
      const localTerms = collectTerms(sentence, paper, lang, 3);
      parts.push(`${L(lang, "[Ý chính]", "［要旨］")} ${coreExplanation(sentence, kind, lang, localTerms)}`);
    }
  });
  const glossaryLines = terms.length
    ? `\n\n**${L(lang, "Thuật ngữ", "用語")}:** ${terms.map((t) => `${t.en} → ${t.local}`).join(L(lang, "; ", "、"))}`
    : "";
  return {
    quote,
    text: `${parts.join(L(lang, " ", ""))}${glossaryLines}`,
    quality: translated.some(Boolean) ? "tm" : "draft",
    terms: terms.map(({ en, local }) => ({ en, local })),
  };
}
