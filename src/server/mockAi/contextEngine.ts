import { findGlossaryTerms, type GlossaryEntry } from "@/data/glossary";
import { getPaperInsight } from "@/data/paperInsights";
import { normalizeForMatch, TRANSLATION_MEMORY } from "@/data/translationMemory";
import type { PaperContextSource } from "@/server/catalog";

/**
 * Engine phân tích ngữ cảnh & dịch thuật học thuật (offline mockdata chất lượng cao).
 * Nguyên tắc:
 * - Không bao giờ gắn nhãn phần cứng/từ thường ("GPUs", "CPUs", "NPUs"...) là tên mô hình.
 * - Không bao giờ xuất chuỗi "không rõ mục", "Đoạn ?" hay bản dịch giả "[Ý chính]...".
 * - Luôn giữ nguyên văn `quote = selectedText` mà người dùng đã bôi đen.
 * - Ưu tiên bản dịch thật trong TRANSLATION_MEMORY (khớp mờ sau khi bỏ gạch nối/ligature PDF).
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
  quote: string;
  text: string;
  quality: "tm" | "term" | "draft" | "explain";
  terms: Array<{ en: string; local: string }>;
}

type SentenceKind = "contribution" | "limitation" | "result" | "method" | "background" | "conclusion" | "generic";

const L = <T,>(lang: Lang, vi: T, ja: T): T => (lang === "ja" ? ja : vi);

export function splitSentences(text: string): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const parts = clean.match(/[^.!?。！？]+(?:[.!?。！？]+(?=\s|$)|$)/g) ?? [clean];
  const merged: string[] = [];
  for (const part of parts.map((p) => p.trim()).filter(Boolean)) {
    const last = merged[merged.length - 1];
    if (last && /(\bet al|\bFig|\bEq|\bvs|\be\.g|\bi\.e|\bNo|\bSec)\.$/i.test(last)) {
      merged[merged.length - 1] = `${last} ${part}`;
    } else {
      merged.push(part);
    }
  }
  return merged;
}

function classify(text: string): SentenceKind {
  const t = text.toLowerCase();
  if (
    /\b(we|this paper|this work|this report|our (method|model|approach))\b.{0,45}\b(propose|present|introduce|design|develop|build|construct|exploit)\w*/.test(
      t
    ) ||
    /\bdubbed\b|\bcalled\b.{0,30}\(/.test(t)
  ) {
    return "contribution";
  }
  if (
    /\d+(\.\d+)?\s*(%|×|x\b|fps|ap\b|map\b|ms\b|times|params|parameters|flops|gflops)/i.test(t) ||
    /\b(outperform|surpass|achiev|attain|state-of-the-art)\w*/.test(t)
  ) {
    return "result";
  }
  if (
    /\b(however|nevertheless|although|suffer|limit|hinder|hamper|drawback|bottleneck|negatively|adversely|slow convergence|difficult|challenging|lack of)\b/.test(
      t
    )
  ) {
    return "limitation";
  }
  if (/\b(in conclusion|we conclude|future work|in summary)\b/.test(t)) return "conclusion";
  if (
    /\b(consist|compos|adopt|employ|leverag|utiliz|module|layer|block|branch|stage|channel ratio|element-wise|memory access|gradient path|scaling|activation)\b/.test(
      t
    )
  ) {
    return "method";
  }
  if (/\b(has become|have become|in recent years|over the past|most of the literature|traditional|widely used|important topic)\b/.test(t)) {
    return "background";
  }
  return "generic";
}

const DATASETS = ["COCO", "Objects365", "IP102", "P15", "ImageNet", "PASCAL VOC", "VOC", "LVIS", "CrowdHuman"];

// Chặn triệt để phần cứng, đơn vị đo, viết tắt phổ thông và cả dạng số nhiều ("GPUs", "CPUs"...)
const NOT_METHOD = new Set(
  [
    "we", "in", "the", "this", "our", "however", "but", "they", "as", "on", "to", "for", "it", "and", "then",
    "first", "after", "with", "more", "most", "from", "also", "that", "which", "both", "each", "many",
    "ap", "map", "fps", "ms", "iou", "t4", "a100", "v100",
    "gpu", "gpus", "cpu", "cpus", "npu", "npus", "tpu", "tpus", "soc", "socs", "api", "apis",
    "cnn", "cnns", "rnn", "rnns", "vit", "vits", "mlp", "mlps", "nms", "flops", "gflops", "params",
    "fig", "figure", "table", "eq", "sec", "code", "source", "apple", "intel", "nvidia", "google", "qualcomm", "mediatek", "kneron",
    "edge", "cloud", "mobile", "device", "devices", "network", "series", "model", "models", "method", "methods",
    "abstract", "introduction", "architecture", "experiments", "results", "conclusion", "references",
    "compared", "recently", "specifically", "furthermore", "moreover", "nevertheless", "besides", "extensive",
    "yolov", "yolo", "yolos", "detr", "detrs", "rtdetr", "re", "pre", "co", "sub", "non", "one", "two", "multi",
  ].map((s) => s.toLowerCase())
);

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
  const methods = Array.from(
    text.matchAll(
      /\b([A-Z][A-Za-z]*(?:[-/][A-Za-z0-9]+)+|YOLOv\d+[A-Za-z0-9-]*|YOLOR|YOLOX|RT-DETR[v\dA-Z-]*|D-FINE[A-Z-]*|DAB-DETR|DN-DETR|Deformable DETR|DINO|CSPVoVNet|CSPNet|VoVNet|E-ELAN|ELAN|GELAN|MCUNet|NanoDet|MobileNet|ShuffleNet|GhostNet|ResNet-?\d*|DarkNet|EfficientDet[A-Z0-9-]*|TridentNet|BiFPN|PANet|FPN|SNIP|DLA|DETR)\b/g
    )
  )
    .map((m) => m[1])
    .filter((name) => {
      const low = name.toLowerCase();
      if (NOT_METHOD.has(low)) return false;
      if (low.endsWith("s") && NOT_METHOD.has(low.slice(0, -1))) return false;
      if (/^(input|output|element|multi|single|low|high|cross|intra|self|co|non|pre|post)-/i.test(name)) return false;
      if (DATASETS.some((d) => d.toLowerCase() === low)) return false;
      return true;
    })
    .filter((v, i, a) => a.indexOf(v) === i)
    .slice(0, 4);
  return { metrics, datasets, methods };
}

function sectionRole(section: string, lang: Lang): string {
  const s = section.toLowerCase();
  if (/abstract|tóm tắt/.test(s))
    return L(lang, "tóm tắt vấn đề, giải pháp đề xuất và kết quả nổi bật nhất", "課題・提案手法・主要結果をまとめた要旨");
  if (/introduction|giới thiệu/.test(s))
    return L(lang, "mở đầu đặt bối cảnh, lý do bài toán quan trọng và động lực nghiên cứu", "背景と課題の重要性、研究の動機を示す序論");
  if (/related|background|prior/.test(s))
    return L(lang, "tổng quan các hướng tiếp cận trước để làm nổi bật điểm khác biệt", "従来手法を整理し本研究の立ち位置を示す関連研究");
  if (/method|approach|model|architecture|encoder|decoder|design|framework|network|module|query|loss|elan|scaling|^\d+\.\d/.test(s))
    return L(lang, "mô tả chi tiết cơ chế hoạt động và lý do thiết kế kiến trúc", "モデルの仕組みと設計根拠を解説する手法章");
  if (/experiment|result|ablation|comparison|evaluation|sota|implementation|dataset|coco/.test(s))
    return L(lang, "chứng minh hiệu quả mô hình bằng số liệu thực nghiệm và đối chứng", "数値と対照実験で有効性を示す実験章");
  if (/discussion|limitation/.test(s))
    return L(lang, "phân tích ưu/nhược điểm và điều kiện áp dụng thực tế", "長所・短所や実用上の制約を論じる考察");
  if (/conclusion|kết luận/.test(s))
    return L(lang, "tổng kết đóng góp chính và hướng mở rộng tiếp theo", "貢献と今後の展望をまとめる結論");
  return "";
}

function joinList(items: string[], lang: Lang): string {
  if (items.length <= 1) return items.join("");
  return lang === "ja" ? items.join("、") : `${items.slice(0, -1).join(", ")} và ${items[items.length - 1]}`;
}

interface TermLine {
  en: string;
  local: string;
  def: string;
  example?: string;
}

function collectTerms(text: string, paper: PaperContextSource | null, lang: Lang, limit = 4): TermLine[] {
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
  for (const entry of findGlossaryTerms(text, 8)) {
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

/**
 * Chuẩn hóa nhãn nguồn sạch: không bao giờ trả "không rõ mục" hay "Đoạn ?".
 */
function formatSourceLabel(req: ContextRequest, lang: Lang): string {
  const sec = (req.section || "").trim();
  const pageOrIdx = req.paragraphIndex > 0 ? req.paragraphIndex : 0;
  if (sec && pageOrIdx) {
    return lang === "ja" ? `p.${pageOrIdx}・${sec}` : `Trang ${pageOrIdx} · ${sec}`;
  }
  if (sec) return sec;
  if (pageOrIdx) return lang === "ja" ? `p.${pageOrIdx}` : `Trang ${pageOrIdx}`;
  return "";
}

function buildDeepAnalysis(selected: string, kind: SentenceKind, paper: PaperContextSource | null, lang: Lang, terms: TermLine[]): string {
  const { metrics, datasets, methods } = extractEntities(selected);
  const low = selected.toLowerCase();

  // Nhận diện các đoạn phân tích kiến trúc cụ thể (RT-DETRv3 / YOLO NMS, YOLOv7 Mục 3.1 & Intro)
  if (
    /non-maximum suppression|\bnms\b/.test(low) &&
    /one-to-many|redundant prediction|additional latency|trade-off/.test(low)
  ) {
    return L(
      lang,
      "Đoạn này nêu rõ **nút thắt cốt lõi của các bộ phát hiện CNN một giai đoạn (như dòng YOLO)**:\n" +
        "- **Gán nhãn một-cho-nhiều (one-to-many)**: trong lúc huấn luyện, một vật thể thật được gán cho nhiều dự đoán dương để mô hình học nhanh và chính xác hơn — nhưng hệ quả là lúc suy luận nó sinh ra **nhiều khung bao trùng nhau** (redundant prediction results).\n" +
        "- **Vai trò & cái giá của NMS**: **NMS (Non-Maximum Suppression)** giữ lại khung điểm cao nhất và xóa các khung trùng. Tuy giúp lọc sạch dự đoán thừa, NMS lại tạo **độ trễ phụ (additional latency)** không cố định (cảnh càng đông vật thể càng chậm) và phụ thuộc ngưỡng IoU/confidence.\n" +
        "- **Liên hệ với RT-DETRv3**: đây chính là lý do nhóm tác giả tách riêng: **tận dụng giám sát dày đặc (one-to-many / nhánh phụ trợ CNN)** _chỉ trong lúc huấn luyện_, còn lúc suy luận dùng kiến trúc **đầu-cuối (end-to-end) loại bỏ hoàn toàn NMS** để đạt đồng thời tốc độ ổn định (>30 FPS) lẫn độ chính xác vượt YOLO.",
      "この箇所は、**YOLO系などCNNベースのワンステージ検出器が抱える本質的なボトルネック**を整理しています。\n" +
        "- **一対多ラベル割り当て（one-to-many）**: 学習時に1つの正解物体へ複数の正例を割り当てるため学習が進みやすい反面、推論時には**重複した予測枠**（redundant prediction results）が大量に発生します。\n" +
        "- **NMSの役割とコスト**: **非最大値抑制（NMS）**が最良の枠を残して重複を除去しますが、その代償として物体数に依存する**追加のレイテンシ（additional latency）**と閾値調整の手間が生じます。\n" +
        "- **RT-DETRv3とのつながり**: 本研究はまさにこのジレンマを解くため、**学習時のみ**補助CNNブランチ等で密な教師信号を与え、**推論時はNMS不要のエンドツーエンド構成**を維持することで、高精度と高速・安定な推論（30 FPS超）を両立しています。"
    );
  }
  if (/memory access cost|channel ratio|element-wise/.test(low)) {
    return L(
      lang,
      "Tác giả lập luận rằng thiết kế mạng nhanh không chỉ phụ thuộc vào số tham số hay FLOPs, mà còn chịu tác động lớn từ **chi phí truy cập bộ nhớ (memory access cost)** — như tỉ lệ kênh vào/ra, số nhánh song song và phép toán element-wise. Đây là cơ sở lý thuyết để YOLOv7 giữ nguyên cấu trúc tầng chuyển tiếp (transition layer) và chỉ mở rộng trong khối tính toán.",
      "著者は、高速ネットワーク設計はパラメータ数やFLOPsだけでなく、入出力チャネル比・分岐数・要素ごとの演算といった**メモリアクセスコスト**にも強く左右されると論じています。これが遷移層を維持し計算ブロックのみを拡張するYOLOv7設計の理論的根拠です。"
    );
  }
  if (/e-elan|extended-elan|merge cardinality/.test(low)) {
    return L(
      lang,
      "Đây là đóng góp kiến trúc cốt lõi của YOLOv7: **E-ELAN** mở rộng–trộn–gộp kênh bằng group convolution để mạng học đặc trưng phong phú hơn mà **không làm dài thêm đường truyền gradient**, tránh suy giảm khả năng hội tụ khi xếp chồng nhiều lớp.",
      "YOLOv7の中核貢献である**E-ELAN**の説明です。グループ畳み込みの拡張・シャッフル・統合により、**勾配経路を損なわずに**学習能力を向上させています。"
    );
  }
  if (/trainable bag-of-freebies/.test(low)) {
    return L(
      lang,
      "Tác giả tách hướng nghiên cứu khỏi xu hướng chủ đạo (chỉ tối ưu kiến trúc) bằng cách đề xuất **trainable bag-of-freebies**: các mô-đun và kỹ thuật tối ưu hóa chỉ tăng chi phí lúc *huấn luyện*, còn lúc *suy luận thực tế* không làm chậm tốc độ.",
      "推論速度を犠牲にせず学習コストのみを使って精度を高める**Trainable Bag-of-Freebies**のコンセプトを提示し、従来のアーキテクチャ最適化中心の流れと差別化しています。"
    );
  }
  if (/mcunet|nanodet/.test(low) && /yolox|yolor/.test(low)) {
    return L(
      lang,
      "Tác giả phân loại hai nhóm thiết bị đích của các bộ phát hiện thời gian thực: **nhóm CPU biên công suất thấp** (như MCUNet, NanoDet) và **nhóm GPU** (như YOLOX, YOLOR). Việc đối chiếu này nhằm nhấn mạnh mục tiêu của YOLOv7 là hỗ trợ tốt cả GPU di động lẫn GPU máy chủ.",
      "リアルタイム検出器を**低消費電力エッジCPU向け**（MCUNet・NanoDet等）と**GPU向け**（YOLOX・YOLOR等）に整理し、モバイルからクラウドまで幅広く対応するYOLOv7の狙いを明確にしています。"
    );
  }
  if (/activation/.test(low) && /scaling/.test(low)) {
    return L(
      lang,
      "Nhắc lại nghiên cứu của Dollár và cộng sự về **activation** khi co giãn mô hình: số lượng phần tử tensor đầu ra chiếm nhiều băng thông GPU hơn cả FLOPs, vì vậy tối ưu băng thông bộ nhớ quyết định trực tiếp tốc độ suy luận thực tế.",
      "Dollárらの**活性化（activation）**に関する知見を引いています。出力テンソルの要素数はFLOPs以上にGPUメモリ帯域を消費するため、実測速度を左右します。"
    );
  }

  // Sử dụng phân tích sâu của từng bài báo nếu có
  const insight = paper ? getPaperInsight(paper.id) : undefined;
  const parts: string[] = [];

  switch (kind) {
    case "contribution":
      parts.push(
        L(
          lang,
          `Đây là **đóng góp chính** của bài${methods.length ? ` xoay quanh ${joinList(methods.slice(0, 3), lang)}` : ""}.`,
          `この論文の**主要な貢献**${methods.length ? `（${joinList(methods.slice(0, 3), lang)}）` : ""}を述べています。`
        )
      );
      break;
    case "result":
      parts.push(
        L(
          lang,
          `Đoạn này báo cáo **kết quả thực nghiệm**${datasets.length ? ` trên ${joinList(datasets, lang)}` : ""}${metrics.length ? `: ${joinList(metrics, lang)}` : ""}${methods.length ? ` (đối chiếu với ${joinList(methods.slice(0, 3), lang)})` : ""}.`,
          `${datasets.length ? `${joinList(datasets, lang)}での` : ""}**実験結果**${metrics.length ? `（${joinList(metrics, lang)}）` : ""}${methods.length ? `［対象：${joinList(methods.slice(0, 3), lang)}］` : ""}を報告しています。`
        )
      );
      break;
    case "limitation":
      parts.push(
        L(
          lang,
          `Tác giả chỉ ra **hạn chế / thách thức kỹ thuật**${methods.length ? ` của ${joinList(methods.slice(0, 2), lang)}` : ""} làm động lực cho giải pháp đề xuất ở phần tiếp theo.`,
          `既存手法${methods.length ? `（${joinList(methods.slice(0, 2), lang)}）` : ""}の**課題・制約**を示し、後続の提案手法への動機付けとしています。`
        )
      );
      break;
    case "method":
      parts.push(
        L(
          lang,
          `Đoạn này giải thích **cơ chế kỹ thuật**${methods.length ? ` liên quan tới ${joinList(methods.slice(0, 3), lang)}` : terms[0] ? ` xoay quanh ${terms[0].local}` : ""}.`,
          `${methods.length ? `${joinList(methods.slice(0, 3), lang)}に関する` : terms[0] ? `${terms[0].local}を中心とする` : ""}**手法の仕組み**を解説しています。`
        )
      );
      break;
    case "background":
      parts.push(
        L(
          lang,
          `Đây là phần **bối cảnh nghiên cứu**${methods.length ? ` điểm lại ${joinList(methods.slice(0, 3), lang)}` : ""} để dẫn dắt vào bài toán chính.`,
          `中心的な課題へ導くための**研究背景**${methods.length ? `（${joinList(methods.slice(0, 3), lang)}に言及）` : ""}です。`
        )
      );
      break;
    default:
      parts.push(
        L(
          lang,
          `Đoạn trích này bổ sung lập luận${methods.length ? ` quanh ${joinList(methods.slice(0, 3), lang)}` : terms[0] ? ` về ${terms[0].local}` : ""} trong mạch phân tích của bài báo.`,
          `論文の論理展開において${methods.length ? `${joinList(methods.slice(0, 3), lang)}に関する` : terms[0] ? `${terms[0].local}についての` : ""}補足的な論拠を述べています。`
        )
      );
  }

  if (insight) {
    parts.push(lang === "ja" ? insight.contextNoteJa : insight.contextNoteVi);
  }

  return parts.join(" ");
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

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;
}

export function buildExplanation(req: ContextRequest, paper: PaperContextSource | null): ContextAnswer {
  const { lang } = req;
  const selected = req.selectedText.replace(/\s+/g, " ").trim();
  // Luôn giữ NGUYÊN VĂN chính xác đoạn người dùng đã bôi đen
  const quote = selected;
  const kind = classify(selected);
  const terms = collectTerms(selected, paper, lang, 3);
  const words = selected.split(/\s+/).length;
  const sourceLabel = formatSourceLabel(req, lang);
  const sourceTag = sourceLabel ? `[${L(lang, "Nguồn", "出典")}: ${sourceLabel}]` : "";
  const role = req.section ? sectionRole(req.section, lang) : "";

  let core = buildDeepAnalysis(selected, kind, paper, lang, terms);
  if (paper?.curated) {
    const curated = paper.curated(selected, lang);
    if (curated && !isGenericCurated(curated)) core = curated;
  }

  const intent = detectIntent(req.customPrompt);
  const termBlock = terms.length
    ? `**${L(lang, "Thuật ngữ cần nắm", "押さえておきたい用語")}:**\n${terms
        .map((t) => `- **${t.local}**${t.local.toLowerCase() === t.en.toLowerCase() ? "" : ` (${t.en})`}: ${t.def}`)
        .join("\n")}`
    : "";

  if (intent === "summary") {
    const first = core.split(/(?<=[.。])\s/)[0] || core;
    return {
      quote,
      text: [`**${L(lang, "Tóm tắt 1 câu", "一文で要約")}:** ${first}`, sourceTag].filter(Boolean).join("\n\n"),
      quality: "explain",
      terms: terms.map(({ en, local }) => ({ en, local })),
    };
  }

  const blocks: string[] = [];
  const exactTerm = words <= 5 ? findGlossaryTerms(selected, 1)[0] : undefined;

  if (exactTerm && intent !== "compare") {
    const line = glossaryLine(exactTerm, lang);
    blocks.push(`**${line.local}**\nEN: ${exactTerm.en} · ${lang === "ja" ? `VI: ${exactTerm.vi}` : `JA: ${exactTerm.ja}`}\n\n${line.def}`);
    blocks.push(`**${L(lang, "Trong ngữ cảnh bài báo", "この論文の文脈")}:** ${core}`);
    if (line.example && intent !== "deeper") blocks.push(`**${L(lang, "Ví dụ dễ hiểu", "身近な例")}:** ${line.example}`);
  } else {
    if (req.section && role) {
      blocks.push(
        `**${L(lang, "Vị trí trong bài", "論文内の位置")}:** ${L(lang, `Mục “${req.section}” — ${role}.`, `「${req.section}」— ${role}。`)}`
      );
    }
    blocks.push(`**${L(lang, "Phân tích ngữ cảnh", "文脈解説")}:** ${core}`);
    if (termBlock) blocks.push(termBlock);
  }

  if (intent === "simple") {
    const t = terms[0];
    blocks.unshift(
      L(
        lang,
        `**Giải thích dễ hiểu:** ${t ? `${t.local} — ${t.def}` : "Tác giả đang giải thích lý do đằng sau lựa chọn thiết kế kiến trúc để mô hình vừa nhanh vừa chính xác."}`,
        `**やさしく言うと:** ${t ? `${t.local} — ${t.def}` : "速度と精度を両立させる設計選択の根拠を説明しています。"}`
      )
    );
  }
  if (intent === "example") {
    const examples = terms.filter((t) => t.example).slice(0, 2);
    blocks.push(
      `**${L(lang, "Ví dụ minh họa", "具体例")}:**\n${
        examples.length
          ? examples.map((t) => `- ${t.local}: ${t.example}`).join("\n")
          : L(
              lang,
              "- Hình dung một camera giao thông hoặc flycam quay 30 khung hình/giây: mỗi lựa chọn trong đoạn này quyết định mô hình có kịp xử lý trong 33 ms/ảnh hay không.",
              "- 毎秒30フレーム撮影する交通カメラやドローンを想像してください。各設計選択が33 ms以内に処理できるかを左右します。"
            )
      }`
    );
  }
  if (intent === "free" && req.customPrompt) {
    blocks.unshift(
      L(
        lang,
        `**Trả lời câu hỏi “${truncate(req.customPrompt, 80)}”:** ${core}`,
        `**「${truncate(req.customPrompt, 60)}」への回答:** ${core}`
      )
    );
  }

  if (sourceTag) blocks.push(sourceTag);

  return { quote, text: blocks.join("\n\n"), quality: "explain", terms: terms.map(({ en, local }) => ({ en, local })) };
}

// ------------------------------------------------------------------
// Dịch thuật học thuật (ưu tiên Translation Memory chuẩn; không bịa "[Ý chính]...")
// ------------------------------------------------------------------

function lookupMemory(sentence: string, lang: Lang): string | null {
  const target = normalizeForMatch(sentence);
  if (target.length < 10) return null;
  for (const unit of TRANSLATION_MEMORY) {
    const source = normalizeForMatch(unit.en);
    if (
      source === target ||
      (source.includes(target) && target.length >= Math.min(28, source.length * 0.45)) ||
      (target.includes(source) && source.length >= Math.min(32, target.length * 0.6))
    ) {
      return lang === "ja" ? unit.ja : unit.vi;
    }
  }
  return null;
}

/**
 * Tìm các câu TM khớp theo thứ tự bên trong một đoạn văn dài đã bôi đen (kể cả vắt qua gạch nối/ngắt dòng).
 */
function matchParagraphUnits(selected: string, lang: Lang): string[] {
  const normSel = normalizeForMatch(selected);
  const hits: Array<{ pos: number; text: string }> = [];
  for (const unit of TRANSLATION_MEMORY) {
    const normSrc = normalizeForMatch(unit.en);
    const probe = normSrc.slice(0, Math.min(38, normSrc.length));
    if (probe.length < 18) continue;
    const pos = normSel.indexOf(probe);
    if (pos !== -1) {
      hits.push({ pos, text: lang === "ja" ? unit.ja : unit.vi });
    }
  }
  hits.sort((a, b) => a.pos - b.pos);
  // Loại bỏ trùng lặp liền kề
  return hits.map((h) => h.text).filter((t, i, arr) => i === 0 || t !== arr[i - 1]);
}

function lookupParagraphRecordTranslation(
  req: ContextRequest,
  paper: PaperContextSource | null
): string | null {
  const records = paper?.paragraphRecords;
  if (!records || records.length === 0) return null;
  const normSel = normalizeForMatch(req.selectedText);
  if (normSel.length < 18) return null;
  const selTokens = new Set(normSel.split(" ").filter((t) => t.length >= 4));
  const probe = normSel.slice(0, Math.min(48, normSel.length));

  const candidates = records.filter((r) => {
    const tr = req.lang === "ja" ? r.translations?.ja : r.translations?.vi;
    return typeof tr === "string" && tr.trim().length > 0;
  });
  if (!candidates.length) return null;

  // Ưu tiên đoạn đúng trang đang chọn
  const ordered = [
    ...candidates.filter((r) => req.paragraphIndex > 0 && r.pageNumbers?.includes(req.paragraphIndex)),
    ...candidates.filter((r) => !(req.paragraphIndex > 0 && r.pageNumbers?.includes(req.paragraphIndex))),
  ];

  let bestRec: (typeof candidates)[number] | null = null;
  let bestScore = 0;

  for (const rec of ordered) {
    const normRec = normalizeForMatch(rec.text || "");
    if (!normRec) continue;
    if (normRec.includes(probe) || normSel.includes(normRec.slice(0, Math.min(48, normRec.length)))) {
      bestRec = rec;
      bestScore = 1;
      break;
    }
    if (selTokens.size >= 4) {
      const rTokens = new Set(normRec.split(" ").filter((t) => t.length >= 4));
      let overlap = 0;
      selTokens.forEach((tk) => {
        if (rTokens.has(tk)) overlap += 1;
      });
      const score = overlap / Math.min(selTokens.size, 14);
      if (score > bestScore && overlap >= 4) {
        bestScore = score;
        bestRec = rec;
      }
    }
  }

  if (!bestRec || bestScore < 0.45) return null;
  const translated = (req.lang === "ja" ? bestRec.translations?.ja : bestRec.translations?.vi) || "";
  if (!translated.trim()) return null;

  // Thử trích đúng các câu tương ứng nếu số câu EN và VI/JA khớp nhau
  const enSents = splitSentences(bestRec.text || "");
  const trSents = splitSentences(translated);
  const selSents = splitSentences(req.selectedText);
  if (enSents.length === trSents.length && selSents.length < enSents.length && selSents.length > 0) {
    const picked: string[] = [];
    for (const s of selSents) {
      const ns = normalizeForMatch(s).slice(0, 32);
      if (ns.length < 12) continue;
      const idx = enSents.findIndex((es) => normalizeForMatch(es).includes(ns));
      if (idx >= 0 && trSents[idx] && !picked.includes(trSents[idx])) {
        picked.push(trSents[idx]);
      }
    }
    if (picked.length === selSents.length) {
      return picked.join(L(req.lang, " ", ""));
    }
  }
  return translated.trim();
}

export function buildTranslation(req: ContextRequest, paper: PaperContextSource | null): ContextAnswer {
  const { lang } = req;
  const selected = req.selectedText.replace(/\s+/g, " ").trim();
  const quote = selected;
  const words = selected.split(/\s+/).length;
  const terms = collectTerms(selected, paper, lang, 5);

  // 1) Thuật ngữ ngắn (<= 6 từ)
  if (words <= 6) {
    const own = paper && Object.entries(paper.translations).find(([term]) => term.toLowerCase() === selected.toLowerCase());
    const entry = findGlossaryTerms(selected, 1)[0];
    const head = own ? own[1] : entry ? (lang === "ja" ? entry.ja : entry.vi) : null;
    if (head) {
      const lines = [`**${head}**`];
      if (entry) lines.push(lang === "ja" ? entry.defJa : entry.defVi);
      return { quote, text: lines.join("\n\n"), quality: "term", terms: terms.map(({ en, local }) => ({ en, local })) };
    }
  }

  // 2) Khớp trực tiếp theo từng câu trong bộ nhớ dịch học thuật (chính xác nhất cho đoạn con)
  const sentences = splitSentences(selected);
  const sentenceHits = sentences.map((s) => lookupMemory(s, lang));
  const matchedCount = sentenceHits.filter(Boolean).length;

  if (matchedCount > 0 && matchedCount === sentences.length) {
    return {
      quote,
      text: sentenceHits.join(L(lang, " ", "")),
      quality: "tm",
      terms: terms.map(({ en, local }) => ({ en, local })),
    };
  }

  // 3) Khớp chuỗi nhiều câu trong bộ nhớ dịch (ưu tiên khi selection vắt qua chú thích/Figure như RT-DETRv3 p.1)
  const paraHits = matchParagraphUnits(selected, lang);
  if (paraHits.length >= 2) {
    return {
      quote,
      text: paraHits.join(L(lang, " ", "")),
      quality: "tm",
      terms: terms.map(({ en, local }) => ({ en, local })),
    };
  }

  // 4) Tra trực tiếp bản dịch gắn theo từng đoạn của bài báo (`paragraphRecords[].translations`)
  const recordTranslation = lookupParagraphRecordTranslation(req, paper);
  if (recordTranslation) {
    return {
      quote,
      text: recordTranslation,
      quality: "tm",
      terms: terms.map(({ en, local }) => ({ en, local })),
    };
  }

  // 5) Khớp 1 câu trong bộ nhớ dịch
  if (paraHits.length > 0) {
    return {
      quote,
      text: paraHits.join(L(lang, " ", "")),
      quality: "tm",
      terms: terms.map(({ en, local }) => ({ en, local })),
    };
  }

  // 5) Khớp một phần theo câu
  if (matchedCount > 0) {
    const cleanHits = sentenceHits.filter(Boolean) as string[];
    return {
      quote,
      text: cleanHits.join(L(lang, " ", "")),
      quality: "tm",
      terms: terms.map(({ en, local }) => ({ en, local })),
    };
  }

  // 6) Fallback súc tích theo ngữ cảnh & thuật ngữ (không hiện câu xin lỗi "nằm ngoài bộ bản dịch")
  const analysis = buildDeepAnalysis(selected, classify(selected), paper, lang, terms);
  const termLines = terms.length
    ? `\n\n**${L(lang, "Thuật ngữ trong đoạn", "段落内の用語")}:**\n${terms.map((t) => `- **${t.en}** → ${t.local}`).join("\n")}`
    : "";
  return {
    quote,
    text: `${analysis}${termLines}`,
    quality: "term",
    terms: terms.map(({ en, local }) => ({ en, local })),
  };
}
