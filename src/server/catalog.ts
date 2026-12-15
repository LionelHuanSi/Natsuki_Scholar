import { readFile } from "node:fs/promises";
import path from "node:path";
import { ResearchTopicRepository } from "@/repositories/ResearchTopicRepository";
import { KEYWORD_INSIGHTS } from "@/data/keywordInsights";
import { PEST_PAPER_RELEVANCE } from "@/data/pestRelevance";
import {
  normalizePaperCard,
  normalizeScore,
  type KeywordDTO,
  type PaperCardDTO,
  type TopicDTO,
  type ValidationIssue,
} from "@/lib/dataSchema";

/**
 * Catalog dữ liệu phía server: hợp nhất chủ đề "sâu bệnh" (repository TS) và chủ đề
 * "phát hiện đối tượng thời gian thực" (Mock_Data/topics.json + public/papers/demo/<slug>/analysis.json).
 */

const ROOT = process.cwd();
const TOPICS_FILE = path.join(ROOT, "Mock_Data", "topics.json");
const PAPER_ROOT = path.join(ROOT, "public", "papers", "demo");

export const OD_TOPIC_KEY = "realtime-od";
export const PEST_TOPIC_KEY = "pest-vision";

interface OdKeywordMeta {
  levelVi: string;
  levelJa: string;
  explanationVi: string;
  explanationJa: string;
  reasonVi: string;
  reasonJa: string;
  contextVi: string;
  contextJa: string;
  query: string;
}

const OD_KEYWORD_META: Record<string, OdKeywordMeta> = {
  "yolo-based": {
    levelVi: "Bộ phát hiện một giai đoạn",
    levelJa: "ワンステージ検出器",
    explanationVi: "Họ mô hình YOLO dự đoán khung và nhãn trong một lần chạy, là chuẩn mực công nghiệp cho phát hiện thời gian thực.",
    explanationJa: "YOLO系モデルは1回の処理で枠とラベルを予測し、リアルタイム検出の業界標準となっている。",
    reasonVi: "Ý tưởng của bạn nhấn mạnh \"thời gian thực\". Trong các cơ sở dữ liệu học thuật, YOLO là nhánh được trích dẫn nhiều nhất cho yêu cầu tốc độ, nên AI chọn đây làm nhánh nền tảng để so sánh.",
    reasonJa: "あなたのアイデアは「リアルタイム」を重視しています。学術データベースで速度要件に関して最も引用されるのがYOLO系であるため、比較の基盤となる分野として選びました。",
    contextVi: "Thách thức chính của YOLO là phụ thuộc NMS và anchor: hai bước thủ công làm tăng độ trễ và cần tinh chỉnh ngưỡng. Các phiên bản v7 → v10 lần lượt giảm chi phí tính toán và cuối cùng bỏ hẳn NMS.",
    contextJa: "YOLOの主な課題はNMSとアンカーへの依存で、遅延の増加や閾値調整の手間を生む。v7からv10にかけて計算コストが削減され、最終的にNMSが不要になった。",
    query: '("YOLO" OR "one-stage detector") AND ("real-time object detection") AND ("NMS" OR "latency")',
  },
  "transformer-detection": {
    levelVi: "Kiến trúc Transformer",
    levelJa: "Transformerアーキテクチャ",
    explanationVi: "Dùng Transformer để coi phát hiện là bài toán dự đoán tập hợp, bỏ anchor và NMS.",
    explanationJa: "Transformerで検出を集合予測として扱い、アンカーとNMSを不要にする。",
    reasonVi: "Để vượt giới hạn của YOLO, cộng đồng nghiên cứu chuyển sang Transformer. Nhánh này giúp bạn hiểu nền tảng lý thuyết (DETR) trước khi đọc các biến thể thời gian thực.",
    reasonJa: "YOLOの限界を超えるため、研究コミュニティはTransformerに移行しました。リアルタイム版を読む前に理論的基盤（DETR）を理解するための分野です。",
    contextVi: "DETR gốc hội tụ rất chậm (500 epoch) và yếu với vật thể nhỏ. Deformable DETR, DAB-DETR, DINO lần lượt cải thiện tốc độ hội tụ và độ chính xác bằng attention biến dạng, anchor động và huấn luyện khử nhiễu.",
    contextJa: "元のDETRは収束が非常に遅く（500エポック）、小物体に弱い。Deformable DETR、DAB-DETR、DINOが変形アテンション・動的アンカー・デノイジング学習で順に改善した。",
    query: '("DETR" OR "detection transformer") AND ("end-to-end") AND ("object queries" OR "bipartite matching")',
  },
  "real-time-transformer": {
    levelVi: "Transformer thời gian thực",
    levelJa: "リアルタイムTransformer",
    explanationVi: "Tối ưu DETR để chạy nhanh ngang YOLO mà vẫn đầu-cuối, không cần NMS.",
    explanationJa: "DETRを最適化し、エンドツーエンドのままYOLO並みの速度を実現する。",
    reasonVi: "Đây là giao điểm trực tiếp giữa \"phát hiện đối tượng\" và \"thời gian thực\" trong ý tưởng của bạn, nên AI xếp mức liên quan cao nhất. RT-DETR là bài báo nên đọc đầu tiên.",
    reasonJa: "あなたのアイデアの「物体検出」と「リアルタイム」が直接交わる分野であるため、関連度を最も高く評価しました。最初に読むべき論文はRT-DETRです。",
    contextVi: "Bài toán cốt lõi là cân bằng tốc độ – độ chính xác: encoder đa tỉ lệ rất tốn chi phí. RT-DETR tách tương tác trong/ngoài tỉ lệ; v2, v3 và D-FINE tiếp tục cải thiện huấn luyện và hồi quy khung.",
    contextJa: "核心はマルチスケールエンコーダの高コストによる速度と精度の両立。RT-DETRはスケール内外の相互作用を分離し、v2・v3・D-FINEが学習と枠回帰をさらに改善した。",
    query: '("RT-DETR" OR "real-time detection transformer") AND ("hybrid encoder" OR "query selection")',
  },
  "multi-scale-detection": {
    levelVi: "Đặc trưng đa tỉ lệ",
    levelJa: "マルチスケール特徴",
    explanationVi: "Kết hợp đặc trưng ở nhiều độ phân giải để phát hiện tốt vật thể to lẫn nhỏ.",
    explanationJa: "複数解像度の特徴を組み合わせ、大小の物体をうまく検出する。",
    reasonVi: "Mọi bộ phát hiện hiện đại (cả YOLO lẫn RT-DETR) đều dựa vào đặc trưng đa tỉ lệ. AI gợi ý nhánh này như kiến thức nền cần nắm để hiểu phần \"neck\" và \"encoder\" trong các bài báo khác.",
    reasonJa: "YOLOもRT-DETRも現代の検出器はすべてマルチスケール特徴に依存しています。他の論文の「ネック」や「エンコーダ」を理解するための基礎知識として提案しました。",
    contextVi: "Vật thể nhỏ dễ mất chi tiết sau nhiều lớp thu nhỏ, còn vật lớn cần trường nhìn rộng. FPN, SNIP, EfficientDet (BiFPN) và TridentNet là các lời giải kinh điển cho mâu thuẫn này.",
    contextJa: "小物体は縮小処理で詳細を失いやすく、大物体には広い受容野が必要。FPN、SNIP、EfficientDet（BiFPN）、TridentNetはこの矛盾に対する古典的な解法である。",
    query: '("feature pyramid" OR "multi-scale") AND ("object detection") AND ("small object" OR "scale variation")',
  },
};

/** Tóm tắt "AI" một câu cho thẻ bài báo (tiếng Việt / tiếng Nhật). */
const OD_PAPER_SUMMARY: Record<string, { vi: string; ja: string }> = {
  yolov4: { vi: "Tổng hợp \"bag of freebies/specials\" giúp YOLO đạt 43.5% AP ở ~65 FPS, huấn luyện được trên 1 GPU phổ thông.", ja: "Bag of Freebies/Specialsを統合し、一般的なGPU1枚で学習可能なまま43.5% AP・約65 FPSを達成。" },
  yolov7: { vi: "Đề xuất E-ELAN và tái tham số hoá có kế hoạch, vượt mọi detector thời gian thực cùng thời điểm ở dải 5–160 FPS.", ja: "E-ELANと計画的な再パラメータ化を提案し、5〜160 FPSの範囲で当時の全リアルタイム検出器を上回った。" },
  yolov9: { vi: "Giới thiệu PGI và kiến trúc GELAN để giữ thông tin gradient qua mạng sâu, tăng độ chính xác với ít tham số hơn.", ja: "PGIとGELANを導入し、深いネットワークでも勾配情報を保持して少ないパラメータで精度を向上。" },
  yolov10: { vi: "Gán nhãn kép nhất quán giúp YOLO bỏ hẳn NMS; YOLOv10-S nhanh hơn RT-DETR-R18 1.8× với AP tương đương.", ja: "一貫したデュアル割り当てでNMSを完全に不要化。YOLOv10-Sは同等APでRT-DETR-R18より1.8倍高速。" },
  detr: { vi: "Bài báo khởi đầu: coi phát hiện là dự đoán tập hợp bằng Transformer + ghép cặp Hungarian, bỏ anchor và NMS.", ja: "検出をTransformerとハンガリアン法による集合予測として定式化し、アンカーとNMSを廃した先駆的論文。" },
  "deformable-detr": { vi: "Attention biến dạng chỉ nhìn vài điểm then chốt, hội tụ nhanh gấp 10 lần DETR và tốt hơn với vật thể nhỏ.", ja: "少数の重要点だけを参照する変形アテンションで、DETRより10倍速く収束し小物体にも強い。" },
  "dab-detr": { vi: "Biểu diễn truy vấn dưới dạng khung neo động 4D (x, y, w, h), giúp decoder hiểu vị trí rõ ràng và hội tụ nhanh hơn.", ja: "クエリを4次元の動的アンカーボックス（x, y, w, h）として表現し、位置理解と収束を改善。" },
  dino: { vi: "Kết hợp huấn luyện khử nhiễu đối nghịch và chọn truy vấn hỗn hợp, lần đầu đưa DETR lên đỉnh bảng xếp hạng COCO.", ja: "コントラスティブ・デノイジングと混合クエリ選択を組み合わせ、DETR系として初めてCOCOの首位に到達。" },
  "rt-detr": { vi: "Transformer phát hiện thời gian thực đầu tiên: encoder lai hiệu quả + chọn truy vấn tối thiểu bất định, đạt 53.1% AP ở 108 FPS.", ja: "初のリアルタイム検出Transformer。効率的ハイブリッドエンコーダと不確実性最小クエリ選択で108 FPS・53.1% AP。" },
  "rt-detrv2": { vi: "Bổ sung \"bag of freebies\" và lấy mẫu rời rạc linh hoạt, tăng độ chính xác RT-DETR mà không giảm tốc độ.", ja: "Bag of Freebiesと柔軟な離散サンプリングを追加し、速度を落とさずRT-DETRの精度を向上。" },
  "rt-detrv3": { vi: "Thêm giám sát dày đặc phân cấp từ nhánh CNN phụ trong lúc huấn luyện, giúp RT-DETR học nhanh và chính xác hơn.", ja: "学習時に補助CNN分岐から階層的な密な教師信号を与え、RT-DETRの学習効率と精度を改善。" },
  "d-fine": { vi: "Định nghĩa lại hồi quy khung thành phân phối chi tiết (FDR) kèm tự chưng cất, đạt độ chính xác cao nhất trong nhóm thời gian thực.", ja: "枠回帰を細粒度分布の精緻化（FDR）として再定義し自己蒸留を加え、リアルタイム系で最高水準の精度。" },
  fpn: { vi: "Xây kim tự tháp đặc trưng từ đường top-down + kết nối ngang, trở thành thành phần chuẩn của hầu hết detector hiện đại.", ja: "トップダウン経路と横方向接続で特徴ピラミッドを構築し、現代の検出器の標準部品となった。" },
  snip: { vi: "Phân tích vì sao vật thể quá nhỏ/quá lớn khó học và đề xuất huấn luyện chọn lọc theo tỉ lệ ảnh (SNIP).", ja: "極端に小さい・大きい物体が学習しにくい理由を分析し、画像スケールに応じた選択的学習（SNIP）を提案。" },
  efficientdet: { vi: "Đề xuất BiFPN và co giãn kết hợp (compound scaling), cho họ mô hình từ nhẹ tới mạnh với hiệu quả vượt trội.", ja: "BiFPNと複合スケーリングを提案し、軽量から高性能まで効率に優れたモデル群を実現。" },
  tridentnet: { vi: "Mạng ba nhánh dùng chung trọng số với độ giãn khác nhau, mỗi nhánh chuyên một dải kích thước vật thể.", ja: "重みを共有し膨張率の異なる3分岐ネットワークで、各分岐が特定の物体サイズを担当する。" },
};

interface RawPaperCard extends Record<string, unknown> {
  storageSlug?: string;
}

let odTopicCache: TopicDTO | null = null;
let odSlugById: Map<string, string> | null = null;

async function readJson<T>(file: string): Promise<T> {
  return JSON.parse(await readFile(file, "utf8")) as T;
}

export async function loadOdTopic(): Promise<TopicDTO> {
  if (odTopicCache) return odTopicCache;
  const index = await readJson<{
    title: string;
    titleVi: string;
    titleJa: string;
    subtopics: Array<{
      id: string;
      title: string;
      titleVi: string;
      titleJa: string;
      keywords: string[];
      relevanceScore?: number;
      papers: RawPaperCard[];
    }>;
  }>(TOPICS_FILE);

  const issues: ValidationIssue[] = [];
  const slugs = new Map<string, string>();
  const keywords: KeywordDTO[] = [];

  for (const [si, sub] of index.subtopics.entries()) {
    const meta = OD_KEYWORD_META[sub.id];
    const papers: PaperCardDTO[] = [];
    for (const [pi, raw] of sub.papers.entries()) {
      const slug = raw.storageSlug || "";
      let abstract = "";
      try {
        const analysis = await readJson<{ abstract?: string }>(path.join(PAPER_ROOT, slug, "analysis.json"));
        abstract = analysis.abstract || "";
      } catch {
        issues.push({ path: `subtopics[${si}].papers[${pi}]`, message: `thiếu analysis.json cho ${slug}` });
      }
      const summary = OD_PAPER_SUMMARY[slug];
      const card = normalizePaperCard(
        { ...raw, abstract, summaryVi: summary?.vi, summaryJa: summary?.ja },
        `subtopics[${si}].papers[${pi}]`,
        issues
      );
      papers.push({ ...card, venue: `arXiv:${String(raw.arxivId || "")}` });
      slugs.set(card.id, slug);
    }
    const insight = KEYWORD_INSIGHTS[sub.id];
    keywords.push({
      id: sub.id,
      labelEn: sub.title,
      labelVi: sub.titleVi,
      labelJa: sub.titleJa,
      level: meta?.levelVi || sub.titleVi,
      levelJa: meta?.levelJa || sub.titleJa,
      relevanceScore: normalizeScore(insight?.relevanceScore ?? sub.relevanceScore, `subtopics[${si}].relevanceScore`, issues, 70),
      explanation: meta?.explanationVi || sub.keywords.join(", "),
      explanationJa: meta?.explanationJa || sub.keywords.join(", "),
      selectionReason: meta?.reasonVi || "",
      selectionReasonJa: meta?.reasonJa || "",
      academicContext: meta?.contextVi || "",
      academicContextJa: meta?.contextJa || "",
      searchQuery: meta?.query || sub.keywords.join(" OR "),
      papers,
    });
  }

  if (issues.length) console.warn("[catalog] Cảnh báo dữ liệu:", issues);
  odSlugById = slugs;
  odTopicCache = {
    key: OD_TOPIC_KEY,
    title: index.titleVi || index.title,
    titleJa: index.titleJa || index.title,
    subDomain: "Computer Vision · Real-Time Object Detection",
    subDomainJa: "コンピュータビジョン・リアルタイム物体検出",
    keywords,
  };
  return odTopicCache;
}

/** Chủ đề sâu bệnh dựng từ repository TS (client cũng có sẵn bản đầy đủ). */
export function getPestTopicDTO(): TopicDTO {
  const topic = ResearchTopicRepository.getInstance().getTopicByKey(PEST_TOPIC_KEY);
  return {
    key: topic.key,
    title: topic.title,
    titleJa: topic.titleJa || topic.title,
    subDomain: topic.subDomain,
    subDomainJa: topic.subDomainJa || topic.subDomain,
    keywords: topic.keywords.map((kw) => ({
      id: kw.id,
      labelEn: kw.labelEn,
      labelVi: kw.labelVi,
      labelJa: kw.labelJa,
      level: kw.level,
      levelJa: kw.levelJa,
      relevanceScore: KEYWORD_INSIGHTS[kw.id]?.relevanceScore ?? 70,
      explanation: kw.explanation,
      explanationJa: kw.explanationJa,
      selectionReason: kw.selectionReason,
      selectionReasonJa: kw.selectionReasonJa,
      academicContext: kw.academicContext,
      academicContextJa: kw.academicContextJa,
      searchQuery: kw.searchQuery,
      papers: kw.papers.map((paper) => ({
        id: paper.id,
        title: paper.title,
        authors: paper.authors,
        year: paper.year,
        venue: paper.venue,
        relevanceScore: PEST_PAPER_RELEVANCE[kw.id]?.[paper.id] ?? 60,
        abstract: paper.relevance,
        summaryVi: paper.relevance,
        summaryJa: paper.relevanceJa || paper.relevance,
        ranking: paper.ranking,
        citations: paper.citations,
        sourceUrl: paper.sourceUrl,
        pdfUrl: paper.pdfUrl,
      })),
    })),
  };
}

export async function getTopicDTO(key: string): Promise<TopicDTO | null> {
  if (key === OD_TOPIC_KEY) return loadOdTopic();
  if (key === PEST_TOPIC_KEY) return getPestTopicDTO();
  return null;
}

/** Dữ liệu đầy đủ của một bài báo OD (toàn văn + hình) để client dựng trình đọc. */
export async function loadOdPaper(paperId: string): Promise<Record<string, unknown> | null> {
  await loadOdTopic();
  const slug = odSlugById?.get(paperId);
  if (!slug) return null;
  const data = await readJson<Record<string, unknown>>(path.join(PAPER_ROOT, slug, "analysis.json"));
  const summary = OD_PAPER_SUMMARY[slug];
  const records = Array.isArray(data.paragraphRecords) ? (data.paragraphRecords as Array<Record<string, unknown>>) : [];
  return {
    ...data,
    id: paperId,
    relevance: summary?.vi || "",
    relevanceJa: summary?.ja || "",
    venue: `arXiv:${String(data.arxivId || "")}`,
    paragraphs: records.map((record) => String(record.text || "")),
  };
}

export interface PaperContextSource {
  id: string;
  title: string;
  year: number;
  /** Từ điển thuật ngữ riêng của bài (nếu có) theo ngôn ngữ. */
  dictionary: Record<string, string>;
  /** Bảng dịch thuật ngữ ngắn của bài (term → bản dịch). */
  translations: Record<string, string>;
  /** Giải thích được biên soạn sẵn cho bài báo trọng tâm (chỉ chủ đề sâu bệnh). */
  curated?: (text: string, lang: "vi" | "ja") => string;
}

export async function findPaperForContext(paperId: string, lang: "vi" | "ja"): Promise<PaperContextSource | null> {
  const repo = ResearchTopicRepository.getInstance();
  for (const kw of repo.getTopicByKey(PEST_TOPIC_KEY).keywords) {
    const paper = kw.findPaperById(paperId);
    if (paper) {
      return {
        id: paper.id,
        title: paper.title,
        year: paper.year,
        dictionary: paper.getDictionary(lang),
        translations: lang === "ja" ? { ...paper.translations, ...paper.translationsJa } : paper.translations,
        curated: (text, l) => paper.resolveContextualExplanation(text, undefined, l),
      };
    }
  }
  const od = await loadOdPaper(paperId);
  if (od) {
    return { id: paperId, title: String(od.title || ""), year: Number(od.year) || 0, dictionary: {}, translations: {} };
  }
  return null;
}
