import { readFile } from "node:fs/promises";
import path from "node:path";
import { ResearchTopicRepository } from "@/repositories/ResearchTopicRepository";
import { KEYWORD_INSIGHTS } from "@/data/keywordInsights";
import { PAPER_INSIGHTS } from "@/data/paperInsights";
import { PEST_PAPER_RELEVANCE } from "@/data/pestRelevance";
import { DEMO_TOPICS } from "@/data/demoTopics";
import {
  normalizePaperCard,
  normalizeScore,
  type KeywordDTO,
  type PaperCardDTO,
  type TopicDTO,
  type ValidationIssue,
} from "@/lib/dataSchema";

/**
 * Catalog dữ liệu phía server: hợp nhất thành 3 chủ đề nghiên cứu hoàn chỉnh,
 * MỖI CHỦ ĐỀ >= 6 bài báo FULL PDF gốc, KHÔNG trùng bài trong cùng một màn hình:
 * - pest-vision (6 bài PDF): sâu bệnh nông nghiệp đa loài
 * - realtime-od (8 bài PDF): YOLO vs RT-DETR thời gian thực
 * - small-object-uav (8 bài PDF): vật thể nhỏ & đa tỉ lệ trên ảnh drone/UAV
 */

const ROOT = process.cwd();
const TOPICS_FILE = path.join(ROOT, "Mock_Data", "topics.json");
const PAPER_ROOT = path.join(ROOT, "public", "papers", "demo");

export const PEST_TOPIC_KEY = "pest-vision";
export const OD_TOPIC_KEY = "realtime-od";
export const SMALL_UAV_TOPIC_KEY = "small-object-uav";

interface RawTopicsJson {
  subtopics: Array<{
    id: string;
    title: string;
    titleVi: string;
    titleJa: string;
    keywords: string[];
    relevanceScore?: number;
    papers: Array<Record<string, unknown> & { storageSlug?: string }>;
  }>;
}

let allOdCardsCache: Map<string, PaperCardDTO> | null = null;
let odSlugById: Map<string, string> | null = null;

async function readJson<T>(file: string): Promise<T> {
  return JSON.parse(await readFile(file, "utf8")) as T;
}

function enrichCard(card: PaperCardDTO, slug?: string): PaperCardDTO {
  const ins = PAPER_INSIGHTS[card.id];
  return {
    ...card,
    pdfUrl: slug ? `/papers/demo/${slug}/paper.pdf` : card.pdfUrl,
    summaryVi: ins?.summaryVi || card.summaryVi,
    summaryJa: ins?.summaryJa || card.summaryJa,
    keyFindings: ins?.highlightsVi || card.keyFindings || [],
    keyFindingsJa: ins?.highlightsJa || card.keyFindingsJa || [],
    pageCount: ins?.pages || card.pageCount,
  };
}

async function ensureOdIndex(): Promise<{ cards: Map<string, PaperCardDTO>; slugs: Map<string, string> }> {
  if (allOdCardsCache && odSlugById) return { cards: allOdCardsCache, slugs: odSlugById };
  const raw = await readJson<RawTopicsJson>(TOPICS_FILE);
  const issues: ValidationIssue[] = [];
  const cards = new Map<string, PaperCardDTO>();
  const slugs = new Map<string, string>();

  for (const [si, sub] of raw.subtopics.entries()) {
    for (const [pi, item] of sub.papers.entries()) {
      const slug = item.storageSlug || "";
      let abstract = "";
      try {
        const analysis = await readJson<{ abstract?: string }>(path.join(PAPER_ROOT, slug, "analysis.json"));
        abstract = analysis.abstract || "";
      } catch {
        issues.push({ path: `subtopics[${si}].papers[${pi}]`, message: `thiếu analysis.json cho ${slug}` });
      }
      const ins = PAPER_INSIGHTS[String(item.id || "")];
      const normalized = normalizePaperCard(
        {
          ...item,
          abstract,
          summaryVi: ins?.summaryVi || "",
          summaryJa: ins?.summaryJa || "",
        },
        `subtopics[${si}].papers[${pi}]`,
        issues
      );
      const enriched = enrichCard({ ...normalized, venue: `arXiv:${String(item.arxivId || "")}` }, slug);
      cards.set(enriched.id, enriched);
      slugs.set(enriched.id, slug);
    }
  }
  if (issues.length) console.warn("[catalog] Cảnh báo dữ liệu:", issues);
  allOdCardsCache = cards;
  odSlugById = slugs;
  return { cards, slugs };
}

function getPestPaperCard(paperId: string, kwId: string): PaperCardDTO | null {
  const repo = ResearchTopicRepository.getInstance();
  for (const kw of repo.getTopicByKey(PEST_TOPIC_KEY).keywords) {
    const paper = kw.findPaperById(paperId);
    if (paper) {
      const localPdf =
        paper.id === "paper-pest-rtdetr-2025"
          ? "/papers/pest-rtdetr/paper.pdf"
          : paper.id === "paper-rtdetr-cvpr-2023"
          ? "/papers/rtdetr/paper.pdf"
          : paper.id === "paper-ip102-cvpr-2019"
          ? "/papers/ip102/paper.pdf"
          : paper.pdfUrl;
      return enrichCard({
        id: paper.id,
        title: paper.title,
        authors: paper.authors,
        year: paper.year,
        venue: paper.venue,
        relevanceScore: PEST_PAPER_RELEVANCE[kwId]?.[paper.id] ?? 90,
        abstract: paper.relevance,
        summaryVi: paper.relevance,
        summaryJa: paper.relevanceJa || paper.relevance,
        ranking: paper.ranking,
        citations: paper.citations,
        sourceUrl: paper.sourceUrl,
        pdfUrl: localPdf,
        keyFindings: paper.getKeyFindings("vi"),
        keyFindingsJa: paper.getKeyFindings("ja"),
      });
    }
  }
  return null;
}

export async function loadPestTopic(): Promise<TopicDTO> {
  const { cards } = await ensureOdIndex();
  const demo = DEMO_TOPICS.find((t) => t.key === PEST_TOPIC_KEY)!;

  const pestOnlyPapers = [
    getPestPaperCard("paper-pest-rtdetr-2025", "kw-ipd"),
    getPestPaperCard("paper-ip102-cvpr-2019", "kw-ipd"),
  ].filter(Boolean) as PaperCardDTO[];

  const foundationPapers: PaperCardDTO[] = [
    getPestPaperCard("paper-rtdetr-cvpr-2023", "kw-realtime-edge"),
    cards.get("arxiv-2405.14458") ? { ...cards.get("arxiv-2405.14458")!, relevanceScore: 88 } : null,
    cards.get("arxiv-2010.04159") ? { ...cards.get("arxiv-2010.04159")!, relevanceScore: 84 } : null,
    cards.get("arxiv-1612.03144") ? { ...cards.get("arxiv-1612.03144")!, relevanceScore: 81 } : null,
  ].filter(Boolean) as PaperCardDTO[];

  const keywords: KeywordDTO[] = [
    {
      id: "kw-ipd",
      labelEn: "Multi-Species Pest Detection & Benchmarks",
      labelVi: "Phát hiện sâu hại đa loài & bộ dữ liệu chuẩn IP102",
      labelJa: "多種病害虫検出と標準ベンチマーク（IP102）",
      level: "Chuyên biệt nông nghiệp",
      levelJa: "農業特化",
      relevanceScore: 97,
      explanation:
        "Tập trung trực tiếp vào bài toán nhận diện sâu hại ngoài đồng ruộng: dữ liệu đuôi dài (long-tail), biến thiên hình thái và che khuất lá.",
      explanationJa: "ロングテール分布・発育変化・葉の遮蔽を伴う圃場害虫検出に直接焦点を当てた研究群。",
      selectionReason: "Kết nối trực tiếp từ khóa nông nghiệp và sâu hại đa loài với các bài báo chuẩn mực (Pest-RTDetr, IP102).",
      selectionReasonJa: "農業害虫の多種識別という課題に直結する代表論文を厳選しています。",
      academicContext: "Sâu hại gây thiệt hại ~20% mùa màng toàn cầu mỗi năm; dữ liệu mất cân bằng cực mạnh là rào cản chính.",
      academicContextJa: "害虫は世界作物の約20%の損失要因であり、極端な不均衡が最大課題です。",
      searchQuery: '("Insect Pest Detection" OR "IP102") AND ("long-tail" OR "occlusion")',
      papers: pestOnlyPapers,
    },
    {
      id: "kw-pest-detectors",
      labelEn: "Real-Time & Multi-Scale Backbones for Field Pests",
      labelVi: "Kiến trúc phát hiện thời gian thực & đa tỉ lệ cho sâu nhỏ",
      labelJa: "微小害虫向けリアルタイム・マルチスケール検出基盤",
      level: "Kiến trúc nền tảng",
      levelJa: "基盤アーキテクチャ",
      relevanceScore: 89,
      explanation:
        "Các kiến trúc gốc (RT-DETR, YOLOv10, Deformable DETR, FPN) giải quyết hai nút thắt của ảnh đồng ruộng: tốc độ suy luận biên và vật thể nhỏ.",
      explanationJa: "エッジ推論速度と微小物体検出という圃場課題を支える基盤検出器群。",
      selectionReason: "Hiểu rõ các mô hình gốc này là điều kiện cần để đánh giá và cải tiến Pest-RTDetr hoặc thiết kế mô hình mới.",
      selectionReasonJa: "Pest-RTDetrなどの改良手法を理解・設計する上で不可欠な基盤です。",
      academicContext: "Đa phần kiến trúc sâu hại mới kế thừa FPN, chú ý biến dạng và loại bỏ NMS của RT-DETR / YOLOv10.",
      academicContextJa: "最新の害虫検出はFPN・変形アテンション・NMS排除構造を土台としています。",
      searchQuery: '("RT-DETR" OR "YOLOv10" OR "Deformable DETR" OR "FPN") AND "small object"',
      papers: foundationPapers,
    },
  ];

  return {
    key: PEST_TOPIC_KEY,
    title: demo.promptVi,
    titleJa: demo.promptJa,
    subDomain: "Smart Agriculture · Computer Vision",
    subDomainJa: "スマート農業・コンピュータビジョン",
    keywords,
  };
}

export async function loadOdTopic(): Promise<TopicDTO> {
  const { cards } = await ensureOdIndex();
  const demo = DEMO_TOPICS.find((t) => t.key === OD_TOPIC_KEY)!;

  const yoloPapers = ["arxiv-2004.10934", "arxiv-2207.02696", "arxiv-2402.13616", "arxiv-2405.14458"]
    .map((id) => cards.get(id))
    .filter(Boolean) as PaperCardDTO[];
  const rtdetrPapers = ["arxiv-2304.08069", "arxiv-2407.17140", "arxiv-2409.08475", "arxiv-2410.13842"]
    .map((id) => cards.get(id))
    .filter(Boolean) as PaperCardDTO[];

  return {
    key: OD_TOPIC_KEY,
    title: demo.promptVi,
    titleJa: demo.promptJa,
    subDomain: "Real-Time Object Detection · NMS-Free",
    subDomainJa: "リアルタイム物体検出・NMS排除",
    keywords: [
      {
        id: "yolo-based",
        labelEn: "One-Stage YOLO Series (v4 → v10)",
        labelVi: "Họ mô hình YOLO một giai đoạn (YOLOv4 đến YOLOv10)",
        labelJa: "ワンステージYOLO系モデル（v4〜v10）",
        level: "CNN một giai đoạn",
        levelJa: "CNNワンステージ",
        relevanceScore: normalizeScore(KEYWORD_INSIGHTS["yolo-based"]?.relevanceScore, "yolo", [], 90),
        explanation:
          "Chuẩn mực công nghiệp cho camera giám sát: tối ưu hóa dần từ Bag-of-Freebies (v4/v7) đến giữ gradient PGI (v9) và bỏ hẳn NMS (v10).",
        explanationJa: "BoF最適化（v4/v7）からPGI（v9）、NMS完全排除（v10）へと進化した主流系統。",
        selectionReason: "Nhánh nền tảng bắt buộc để đối chiếu trực tiếp tốc độ và độ trễ với RT-DETR.",
        selectionReasonJa: "RT-DETRとの速度・遅延比較における必須の対照群です。",
        academicContext: "Trọng tâm là giảm độ trễ hậu xử lý NMS và tối ưu chi phí truy cập bộ nhớ GPU/edge.",
        academicContextJa: "NMS遅延の削減とメモリ帯域最適化が主な焦点です。",
        searchQuery: '("YOLOv4" OR "YOLOv7" OR "YOLOv9" OR "YOLOv10") AND "real-time"',
        papers: yoloPapers,
      },
      {
        id: "real-time-transformer",
        labelEn: "Real-Time Detection Transformers",
        labelVi: "Transformer phát hiện thời gian thực (RT-DETR → D-FINE)",
        labelJa: "リアルタイム検出Transformer（RT-DETR〜D-FINE）",
        level: "Transformer đầu-cuối",
        levelJa: "エンドツーエンドTransformer",
        relevanceScore: normalizeScore(KEYWORD_INSIGHTS["real-time-transformer"]?.relevanceScore, "rtdetr", [], 96),
        explanation:
          "Hướng tiếp cận đầu-cuối không cần NMS: Hybrid Encoder (RT-DETR), dễ triển khai hơn (v2), giám sát dày đặc (v3) và hồi quy phân phối (D-FINE).",
        explanationJa: "ハイブリッドエンコーダ、離散サンプリング、密教師、FDR回帰へと発展した最新系統。",
        selectionReason: "Giao điểm trực tiếp nhất với bài toán bỏ hậu xử lý NMS trên camera thời gian thực.",
        selectionReasonJa: "NMS排除と実時間性の両立に直結する中核分野です。",
        academicContext: "Thách thức cốt lõi là tối ưu encoder đa tỉ lệ và hồi quy khung bao để chạy ổn định trên GPU biên.",
        academicContextJa: "マルチスケールエンコーダと枠回帰の最適化がエッジ実時間性の鍵となります。",
        searchQuery: '("RT-DETR" OR "RT-DETRv2" OR "RT-DETRv3" OR "D-FINE") AND "COCO"',
        papers: rtdetrPapers,
      },
    ],
  };
}

export async function loadSmallUavTopic(): Promise<TopicDTO> {
  const { cards } = await ensureOdIndex();
  const demo = DEMO_TOPICS.find((t) => t.key === SMALL_UAV_TOPIC_KEY)!;

  const multiscalePapers = ["arxiv-1612.03144", "arxiv-1711.08189", "arxiv-1911.09070", "arxiv-1901.01892"]
    .map((id) => cards.get(id))
    .filter(Boolean) as PaperCardDTO[];
  const transformerPapers = ["arxiv-2005.12872", "arxiv-2010.04159", "arxiv-2201.12329", "arxiv-2203.03605"]
    .map((id) => cards.get(id))
    .filter(Boolean) as PaperCardDTO[];

  return {
    key: SMALL_UAV_TOPIC_KEY,
    title: demo.promptVi,
    titleJa: demo.promptJa,
    subDomain: "Small Object · Multi-Scale · UAV",
    subDomainJa: "微小物体・マルチスケール・UAV",
    keywords: [
      {
        id: "multi-scale-detection",
        labelEn: "Feature Pyramids & Scale-Invariant Training",
        labelVi: "Kim tự tháp đặc trưng & huấn luyện bất biến tỉ lệ",
        labelJa: "特徴ピラミッドとスケール不変学習",
        level: "Đặc trưng đa tỉ lệ",
        levelJa: "マルチスケール特徴",
        relevanceScore: 95,
        explanation:
          "Giữ chi tiết vật thể siêu nhỏ trong ảnh UAV độ phân giải cao nhờ FPN, BiFPN có trọng số, huấn luyện chọn lọc SNIP và đa nhánh giãn TridentNet.",
        explanationJa: "高解像度UAV画像の微小物体情報を保持するFPN・BiFPN・SNIP・TridentNet群。",
        selectionReason: "Trực tiếp giải quyết sự chênh lệch kích thước cực đoan trong ảnh chụp từ trên cao.",
        selectionReasonJa: "上空撮影特有の極端なサイズ変動を解く基盤手法です。",
        academicContext: "Vật thể < 32px dễ biến mất sau vài lớp pooling nếu thiếu hợp nhất tầng nông – sâu.",
        academicContextJa: "32px未満の物体は浅層・深層の統合なしでは容易に特徴が消失します。",
        searchQuery: '("FPN" OR "BiFPN" OR "SNIP" OR "TridentNet") AND "small object"',
        papers: multiscalePapers,
      },
      {
        id: "transformer-detection",
        labelEn: "Detection Transformers & Dynamic Anchors",
        labelVi: "Transformer & truy vấn khung neo động (DETR → DINO)",
        labelJa: "検出Transformerと動的アンカー（DETR〜DINO）",
        level: "Attention & Query",
        levelJa: "アテンション・クエリ",
        relevanceScore: 91,
        explanation:
          "Chuỗi tiến hóa giải quyết điểm yếu hội tụ chậm và kém vật thể nhỏ của DETR gốc thông qua deformable attention, khung neo 4D và khử nhiễu CDN.",
        explanationJa: "変形アテンション・4Dアンカー・対照デノイジングで微小・密集検出を強化した系譜。",
        selectionReason: "Cảnh UAV mật độ dày đặc khiến NMS truyền thống xóa nhầm khung — DETR/DINO xử lý rất hiệu quả.",
        selectionReasonJa: "密集場面でのNMS誤削除を避ける上でDETR/DINO系が有効です。",
        academicContext: "Chú ý biến dạng giảm độ phức tạp bậc 2 khi xử lý ảnh độ phân giải cao.",
        academicContextJa: "変形アテンションにより高解像度特徴でも計算量を抑えられます。",
        searchQuery: '("Deformable DETR" OR "DAB-DETR" OR "DINO") AND "dense"',
        papers: transformerPapers,
      },
    ],
  };
}

export async function getTopicDTO(key: string): Promise<TopicDTO | null> {
  if (key === PEST_TOPIC_KEY) return loadPestTopic();
  if (key === OD_TOPIC_KEY) return loadOdTopic();
  if (key === SMALL_UAV_TOPIC_KEY) return loadSmallUavTopic();
  return null;
}

export async function loadOdPaper(paperId: string): Promise<Record<string, unknown> | null> {
  const { slugs } = await ensureOdIndex();
  const slug = slugs.get(paperId);
  if (!slug) return null;
  const data = await readJson<Record<string, unknown>>(path.join(PAPER_ROOT, slug, "analysis.json"));
  const ins = PAPER_INSIGHTS[paperId];
  const records = Array.isArray(data.paragraphRecords) ? (data.paragraphRecords as Array<Record<string, unknown>>) : [];
  return {
    ...data,
    id: paperId,
    pdfUrl: `/papers/demo/${slug}/paper.pdf`,
    relevance: ins?.summaryVi || "",
    relevanceJa: ins?.summaryJa || "",
    keyFindings: ins?.highlightsVi || [],
    keyFindingsJa: ins?.highlightsJa || [],
    venue: `arXiv:${String(data.arxivId || "")}`,
    paragraphs: records.map((record) => String(record.text || "")),
  };
}

export interface PaperContextSource {
  id: string;
  title: string;
  year: number;
  dictionary: Record<string, string>;
  translations: Record<string, string>;
  paragraphRecords?: Array<{
    section: string;
    pageNumbers: number[];
    text: string;
    translations?: { vi?: string | null; ja?: string | null };
  }>;
  curated?: (text: string, lang: "vi" | "ja") => string;
}

/** Tải đầy đủ bất kỳ bài báo nào trong toàn bộ 19 bài PDF (cả 16 arXiv OD lẫn 3 bài sâu bệnh/CVPR). */
export async function loadAnyPaper(paperId: string): Promise<Record<string, unknown> | null> {
  const od = await loadOdPaper(paperId);
  if (od) return od;

  const repo = ResearchTopicRepository.getInstance();
  for (const kw of repo.getTopicByKey(PEST_TOPIC_KEY).keywords) {
    const paper = kw.findPaperById(paperId);
    if (paper) {
      const ins = PAPER_INSIGHTS[paper.id];
      const localPdf =
        paper.id === "paper-pest-rtdetr-2025"
          ? "/papers/pest-rtdetr/paper.pdf"
          : paper.id === "paper-rtdetr-cvpr-2023"
          ? "/papers/rtdetr/paper.pdf"
          : paper.id === "paper-ip102-cvpr-2019"
          ? "/papers/ip102/paper.pdf"
          : paper.pdfUrl;
      return {
        id: paper.id,
        title: paper.title,
        authors: paper.authors,
        year: paper.year,
        venue: paper.venue,
        ranking: paper.ranking,
        citations: paper.citations,
        sourceUrl: paper.sourceUrl,
        pdfUrl: localPdf,
        abstract: paper.abstract || paper.relevance,
        relevance: ins?.summaryVi || paper.relevance,
        relevanceJa: ins?.summaryJa || paper.relevanceJa,
        keyFindings: ins?.highlightsVi || paper.getKeyFindings("vi"),
        keyFindingsJa: ins?.highlightsJa || paper.getKeyFindings("ja"),
        paragraphs: paper.paragraphs,
        paragraphRecords: paper.paragraphRecords,
        dictionary: paper.dictionary,
        dictionaryJa: paper.dictionaryJa,
        translations: paper.translations,
        translationsJa: paper.translationsJa,
        figures: paper.figures,
        tables: paper.tables,
      };
    }
  }
  return null;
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
        paragraphRecords: paper.paragraphRecords,
        curated: (text, l) => paper.resolveContextualExplanation(text, undefined, l),
      };
    }
  }
  const od = await loadOdPaper(paperId);
  if (od) {
    return {
      id: paperId,
      title: String(od.title || ""),
      year: Number(od.year) || 0,
      dictionary: {},
      translations: {},
      paragraphRecords: Array.isArray(od.paragraphRecords)
        ? (od.paragraphRecords as PaperContextSource["paragraphRecords"])
        : [],
    };
  }
  return null;
}
