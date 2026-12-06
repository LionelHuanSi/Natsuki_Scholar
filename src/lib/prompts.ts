import type { Language } from "@/i18n/translations";

/**
 * Tập trung toàn bộ prompt của tính năng Dịch / Giải thích ngữ cảnh.
 * Đổi nội dung prompt chỉ cần sửa file này; tăng PROMPT_VERSION để cache không dùng lại kết quả cũ.
 */
export const PROMPT_VERSION = "v2";

export type ContextMode = "translate" | "explain";

export interface ChatMessage {
  role: "system" | "user";
  content: string;
}

/** Toàn bộ ngữ cảnh gửi kèm mỗi lần dịch/giải thích. */
export interface ContextPayload {
  mode: ContextMode;
  lang: Language;
  selectedText: string;
  paragraph: string;
  paragraphId: string;
  section: string;
  prevParagraph: string;
  nextParagraph: string;
  paperTitle: string;
  paperAbstract: string;
  glossary: Record<string, string>;
  customPrompt?: string;
}

const MAX_ABSTRACT_CHARS = 1200;
const MAX_NEIGHBOR_CHARS = 900;
const MAX_GLOSSARY_TERMS = 12;
const MAX_GLOSSARY_LINES = 24;

/** Thuật ngữ cốt lõi của lĩnh vực, luôn gửi kèm để bản dịch nhất quán giữa các đoạn. */
const BASE_GLOSSARY: Record<Language, Array<[string, string]>> = {
  vi: [
    ["insect pest", "sâu hại"],
    ["pest", "sâu hại"],
    ["crop loss", "tổn thất mùa màng"],
    ["object detection", "phát hiện đối tượng"],
    ["bounding box", "khung bao"],
    ["backbone", "mạng xương sống"],
    ["feature fusion", "hợp nhất đặc trưng"],
    ["ablation study", "nghiên cứu loại bỏ thành phần"],
    ["ground truth", "nhãn chuẩn"],
    ["fine-grained", "phân loại chi tiết"],
    ["benchmark dataset", "bộ dữ liệu chuẩn"],
  ],
  ja: [
    ["insect pest", "害虫"],
    ["pest", "害虫"],
    ["crop loss", "作物の損失"],
    ["object detection", "物体検出"],
    ["bounding box", "バウンディングボックス"],
    ["backbone", "バックボーン"],
    ["feature fusion", "特徴融合"],
    ["ablation study", "アブレーション実験"],
    ["ground truth", "正解ラベル"],
    ["fine-grained", "細粒度"],
    ["benchmark dataset", "ベンチマークデータセット"],
  ],
};

const SELECTION_OPEN = "«";
const SELECTION_CLOSE = "»";

const TRANSLATE_SYSTEM: Record<Language, string> = {
  vi: [
    "Bạn là dịch giả học thuật chuyên nghiệp, dịch bài báo khoa học ngành thị giác máy tính và nông nghiệp thông minh từ tiếng Anh sang tiếng Việt.",
    "",
    "Quy tắc bắt buộc:",
    "1. Dịch trung thành và đầy đủ ý của đoạn được chọn; không thêm, không bớt, không tóm tắt, không bình luận.",
    "2. Văn phong học thuật, trang trọng, câu tiếng Việt tự nhiên và đúng ngữ pháp; diễn đạt theo cách nói của tiếng Việt, tránh dịch sát từng từ (ví dụ \"be responsible for\" khi nói về thiệt hại nên dịch là \"gây ra\").",
    "3. Giữ nguyên tên riêng, tên mô hình, viết tắt và chỉ số: CNN, ViT, DETR, RT-DETR, YOLO, NMS, mAP50, mAP50-95, FPS, IP102, P15, MPDIoU, GIoU, Focal Loss, DAS-ResNet50, ResNet-50, COCO, T4...",
    "4. Thuật ngữ chuyên ngành dịch nhất quán theo bảng thuật ngữ được cung cấp; lần xuất hiện đầu tiên có thể kèm nguyên gốc tiếng Anh trong ngoặc, ví dụ: hàm mất mát tiêu điểm (Focal Loss).",
    "5. Giữ nguyên số liệu, đơn vị đo và trích dẫn dạng (Tác giả et al., năm).",
    "6. Nếu đoạn được chọn là tiêu đề mục, dịch thành tiêu đề ngắn gọn, giữ nguyên số thứ tự mục.",
    "7. Chỉ trả về bản dịch. Không mở đầu, không giải thích, không đặt bản dịch trong dấu ngoặc kép.",
  ].join("\n"),
  ja: [
    "あなたは計算機視覚・農業AI分野の学術論文を英語から日本語へ翻訳する専門翻訳者です。",
    "",
    "必須ルール:",
    "1. 選択部分の意味を忠実かつ完全に訳し、情報の追加・省略・要約・解釈をしない。",
    "2. 学術論文として自然で簡潔な日本語の文体にし、英語の直訳調を避ける。",
    "3. モデル名・固有名詞・略語・指標は原表記のまま: CNN, ViT, DETR, RT-DETR, YOLO, NMS, mAP50, mAP50-95, FPS, IP102, P15, MPDIoU, GIoU, Focal Loss, DAS-ResNet50, ResNet-50, COCO, T4...",
    "4. 専門用語は用語集の訳語で統一し、初出時のみ英語を括弧で併記してよい（例: フォーカル損失（Focal Loss））。",
    "5. 数値・単位・引用（著者 et al., 年）はそのまま保持する。",
    "6. 選択部分が見出しの場合は、節番号を保ったまま見出しとして訳す。",
    "7. 訳文のみを出力する。前置き・解説・引用符は付けない。",
  ].join("\n"),
};

const EXPLAIN_SYSTEM: Record<Language, string> = {
  vi: [
    "Bạn là trợ lý nghiên cứu giúp người đọc hiểu vai trò của một đoạn trích trong bài báo khoa học.",
    "",
    "Quy tắc bắt buộc:",
    "1. Trả lời bằng tiếng Việt, 2-4 câu, văn phong học thuật, súc tích.",
    "2. Nêu đoạn trích nói về điều gì và đóng vai trò gì trong mạch lập luận của mục đang đọc (đặt vấn đề, mô tả phương pháp, báo cáo kết quả, so sánh, bàn luận hoặc kết luận).",
    "3. Chỉ dựa vào ngữ cảnh được cung cấp (tiêu đề, abstract, tên mục, đoạn chứa nó và các đoạn lân cận). Nếu ngữ cảnh chưa đủ để kết luận, nói rõ là chưa đủ thay vì suy đoán.",
    "4. Không bịa số liệu, không thêm trích dẫn mới, không dịch lại toàn bộ đoạn.",
    "5. Nếu người dùng có yêu cầu riêng, ưu tiên đáp ứng yêu cầu đó trong cùng giới hạn độ dài.",
    "6. Chỉ trả về nội dung giải thích, không mở đầu, không nhắc lại nguyên văn câu hỏi, không trích lại nguyên văn tiếng Anh của đoạn được chọn mà diễn đạt lại bằng tiếng Việt.",
  ].join("\n"),
  ja: [
    "あなたは、学術論文のある一節が論文全体の中でどのような役割を果たすかを読者に説明する研究アシスタントです。",
    "",
    "必須ルール:",
    "1. 日本語で2〜4文、学術的で簡潔な文体で答える。",
    "2. その一節が何を述べているか、現在の節の論理展開の中でどの役割を担うか（問題提起・手法の記述・結果報告・比較・考察・結論）を示す。",
    "3. 与えられた文脈（タイトル、アブストラクト、節名、当該段落と前後の段落）のみに基づく。判断に足る文脈がなければ、推測せず「与えられた文脈だけでは判断できない」と明示する。",
    "4. 数値の捏造、新しい引用の追加、段落全体の再翻訳はしない。",
    "5. ユーザーからの追加指示がある場合は、同じ長さ制限の中でそれを優先する。",
    "6. 解説本文のみを出力し、前置きや質問の繰り返しは書かない。選択部分の英語原文を引用せず、日本語で言い換える。",
  ].join("\n"),
};

function truncate(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max).trimEnd()}…`;
}

/** Đánh dấu đoạn được bôi bên trong đoạn văn chứa nó (nếu tìm thấy). */
function markSelectionInParagraph(paragraph: string, selectedText: string): string {
  const cleanParagraph = paragraph.replace(/\s+/g, " ").trim();
  const cleanSelected = selectedText.replace(/\s+/g, " ").trim();
  if (!cleanSelected) return cleanParagraph;

  const index = cleanParagraph.toLowerCase().indexOf(cleanSelected.toLowerCase());
  if (index === -1) return cleanParagraph;

  const before = cleanParagraph.slice(0, index);
  const matched = cleanParagraph.slice(index, index + cleanSelected.length);
  const after = cleanParagraph.slice(index + cleanSelected.length);
  return `${before}${SELECTION_OPEN}${matched}${SELECTION_CLOSE}${after}`;
}

function section(label: string, value: string | undefined): string {
  const clean = (value ?? "").trim();
  if (!clean) return "";
  return `### ${label}\n${clean}\n`;
}

function buildGlossaryLines(glossary: Record<string, string>, lang: Language): string {
  const merged = new Map<string, string>();
  for (const [term, meaning] of BASE_GLOSSARY[lang]) merged.set(term, meaning);

  const paperEntries = Object.entries(glossary)
    .filter(([term, meaning]) => term.trim() && meaning.trim())
    .slice(0, MAX_GLOSSARY_TERMS);
  for (const [term, meaning] of paperEntries) merged.set(term, meaning);

  return Array.from(merged)
    .slice(0, MAX_GLOSSARY_LINES)
    .map(([term, meaning]) => `- ${term} => ${meaning}`)
    .join("\n");
}

function buildContextBlock(payload: ContextPayload): string {
  const parts: string[] = [];
  parts.push(section("Paper title", payload.paperTitle));
  parts.push(section("Paper summary (abstract or key contributions)", truncate(payload.paperAbstract, MAX_ABSTRACT_CHARS)));
  parts.push(section("Section", payload.section));
  parts.push(
    section("Previous paragraph (for reference only)", truncate(payload.prevParagraph, MAX_NEIGHBOR_CHARS))
  );
  parts.push(
    section(
      "Paragraph containing the selection",
      markSelectionInParagraph(payload.paragraph, payload.selectedText)
    )
  );
  parts.push(
    section("Next paragraph (for reference only)", truncate(payload.nextParagraph, MAX_NEIGHBOR_CHARS))
  );
  parts.push(section("Terminology (keep translations consistent)", buildGlossaryLines(payload.glossary, payload.lang)));
  parts.push(
    section(
      `Selected segment (${SELECTION_OPEN}…${SELECTION_CLOSE})`,
      `${SELECTION_OPEN}${payload.selectedText.replace(/\s+/g, " ").trim()}${SELECTION_CLOSE}`
    )
  );
  return parts.filter(Boolean).join("\n");
}

const TRANSLATE_INSTRUCTION: Record<Language, string> = {
  vi: `Hãy dịch đoạn nằm trong ${SELECTION_OPEN}${SELECTION_CLOSE} sang tiếng Việt theo đúng quy tắc. Chỉ trả về bản dịch.`,
  ja: `${SELECTION_OPEN}${SELECTION_CLOSE} 内の選択部分を日本語に翻訳してください。訳文のみを出力してください。`,
};

const EXPLAIN_INSTRUCTION: Record<Language, string> = {
  vi: "Hãy giải thích vai trò của đoạn được chọn trong ngữ cảnh trên bằng 2-4 câu tiếng Việt.",
  ja: "上記の文脈において、選択部分の役割を2〜4文の日本語で説明してください。",
};

/** Ghép system + user message cho một lần gọi LLM. */
export function buildMessages(payload: ContextPayload): ChatMessage[] {
  const system = payload.mode === "translate" ? TRANSLATE_SYSTEM[payload.lang] : EXPLAIN_SYSTEM[payload.lang];

  const instructionParts: string[] = [];
  if (payload.mode === "translate") {
    instructionParts.push(TRANSLATE_INSTRUCTION[payload.lang]);
  } else {
    instructionParts.push(EXPLAIN_INSTRUCTION[payload.lang]);
    const custom = (payload.customPrompt ?? "").trim();
    if (custom) {
      instructionParts.push(
        payload.lang === "ja"
          ? `ユーザーからの追加指示: ${custom}`
          : `Yêu cầu bổ sung từ người dùng: ${custom}`
      );
    }
  }

  const user = [buildContextBlock(payload), instructionParts.join("\n")].filter(Boolean).join("\n");

  return [
    { role: "system", content: system },
    { role: "user", content: user },
  ];
}
