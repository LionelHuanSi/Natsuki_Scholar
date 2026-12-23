import { OD_TOPIC_KEY, PEST_TOPIC_KEY, SMALL_UAV_TOPIC_KEY } from "@/server/catalog";

/**
 * Phân tích ý tưởng nghiên cứu (VI/JA/EN) để định tuyến về đúng 1 trong 3 chủ đề đầy đủ dữ liệu PDF:
 * 1) pest-vision (6 bài full PDF)
 * 2) realtime-od (8 bài full PDF)
 * 3) small-object-uav (8 bài full PDF)
 */

interface Trigger {
  pattern: RegExp;
  weight: number;
  concept: { vi: string; ja: string; en: string };
}

interface TopicProfile {
  key: string;
  triggers: Trigger[];
}

const C = (vi: string, ja: string, en: string) => ({ vi, ja, en });

const SHARED: Trigger[] = [
  { pattern: /thi giac may tinh|computer vision|コンピュータビジョン|画像認識/, weight: 0.6, concept: C("thị giác máy tính", "コンピュータビジョン", "computer vision") },
  { pattern: /hoc sau|deep learning|ディープラーニング|深層学習/, weight: 0.4, concept: C("học sâu", "深層学習", "deep learning") },
  { pattern: /phat hien (doi tuong|vat the)|object detect|物体検出/, weight: 1.0, concept: C("phát hiện đối tượng", "物体検出", "object detection") },
];

const PROFILES: TopicProfile[] = [
  {
    key: PEST_TOPIC_KEY,
    triggers: [
      { pattern: /sau benh|sau hai|benh hai|con trung|insect|\bpests?\b|害虫|病害虫|昆虫/, weight: 4, concept: C("sâu bệnh / côn trùng gây hại", "害虫", "insect pests") },
      { pattern: /nong nghiep|nong san|agricultur|farm|農業|圃場|スマート農業|農地|農作物/, weight: 3, concept: C("nông nghiệp / nông sản", "農業・農作物", "agriculture / crops") },
      { pattern: /cay trong|lua|rau|mua mang|crop|rice|作物|稲/, weight: 2.5, concept: C("cây trồng", "作物", "crops") },
      { pattern: /ip102|da loai|nhieu loai|multi-?species|多種/, weight: 2, concept: C("nhận diện đa loài", "多種識別", "multi-species recognition") },
      { pattern: /mat can bang|duoi dai|long-?tail|imbalanc|不均衡/, weight: 1.5, concept: C("mất cân bằng dữ liệu", "クラス不均衡", "class imbalance") },
      { pattern: /dong ruong|che khuat|occlu|field|野外|遮蔽/, weight: 1.2, concept: C("môi trường đồng ruộng / che khuất", "野外環境・遮蔽", "field occlusion") },
      ...SHARED,
    ],
  },
  {
    key: OD_TOPIC_KEY,
    triggers: [
      { pattern: /thoi gian thuc|real-?time|realtime|リアルタイム|実時間/, weight: 3, concept: C("thời gian thực", "リアルタイム", "real-time") },
      { pattern: /nhanh.{0,12}chinh xac|chinh xac.{0,12}nhanh|速くて正確|高速.{0,6}高精度|高速.{0,6}正確/, weight: 3.5, concept: C("nhanh và chính xác", "高速・高精度", "fast and accurate") },
      { pattern: /yolo|rt-?detr|d-?fine/, weight: 3, concept: C("YOLO / RT-DETR", "YOLO・RT-DETR系", "YOLO / RT-DETR") },
      { pattern: /\bnms\b|non-?maximum|hau xu ly|後処理/, weight: 2.5, concept: C("loại bỏ NMS", "NMS排除", "NMS removal") },
      { pattern: /camera|giam sat|giao thong|video|xe tu lai|監視|交通|自動運転|映像/, weight: 2.2, concept: C("camera giám sát / giao thông", "監視・交通カメラ", "surveillance / traffic camera") },
      { pattern: /so sanh|toi uu|toc do|nhanh|chinh xac|fps|latency|do tre|速度|速く|速い|高速|正確|高精度|比較|最適化/, weight: 1.8, concept: C("tốc độ & độ chính xác", "速度と精度", "speed & accuracy") },
      ...SHARED,
    ],
  },
  {
    key: SMALL_UAV_TOPIC_KEY,
    triggers: [
      { pattern: /drone|uav|flycam|aerial|ドローン|航空|上空/, weight: 4, concept: C("ảnh drone / UAV", "ドローン・UAV画像", "drone / UAV imagery") },
      { pattern: /vat the nho|kich thuoc nho|small object|tiny|微小|小物体|小さい/, weight: 3.5, concept: C("vật thể kích thước nhỏ", "微小・小物体", "small objects") },
      { pattern: /da ti le|multi-?scale|pyramid|fpn|bifpn|マルチスケール|ピラミッド/, weight: 2.5, concept: C("đặc trưng đa tỉ lệ", "マルチスケール特徴", "multi-scale features") },
      { pattern: /mat do day|dong duc|dense|crowded|密集|高密度/, weight: 2, concept: C("mật độ dày đặc", "密集環境", "dense scenes") },
      { pattern: /do phan giai cao|high[- ]?res|高解像度/, weight: 1.8, concept: C("ảnh độ phân giải cao", "高解像度画像", "high resolution") },
      { pattern: /dino|dab-?detr|deformable|trident|snip|efficientdet|transformer/, weight: 1.6, concept: C("DETR / đa tỉ lệ nâng cao", "DETR・マルチスケール", "DETR / multi-scale") },
      ...SHARED,
    ],
  },
];

export function normalizeIdea(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

export interface TopicMatch {
  topicKey: string;
  score: number;
  confidence: number;
  concepts: Array<{ vi: string; ja: string; en: string }>;
}

export function analyzeIdea(input: string): { best: TopicMatch | null; ranked: TopicMatch[] } {
  const normalized = normalizeIdea(input);
  const ranked = PROFILES.map((profile) => {
    let score = 0;
    const concepts: TopicMatch["concepts"] = [];
    for (const trigger of profile.triggers) {
      if (trigger.pattern.test(normalized) || trigger.pattern.test(input)) {
        score += trigger.weight;
        concepts.push(trigger.concept);
      }
    }
    return { topicKey: profile.key, score, concepts, confidence: 0 };
  }).sort((a, b) => b.score - a.score);

  const total = ranked.reduce((sum, item) => sum + item.score, 0) || 1;
  for (const item of ranked) {
    item.confidence = Math.round(Math.min(0.97, (item.score / total) * Math.min(1, item.score / 4)) * 100);
  }
  const top = ranked[0];
  const best = top && top.score >= 2 ? top : null;
  return { best, ranked };
}
