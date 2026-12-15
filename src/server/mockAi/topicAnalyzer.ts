import { OD_TOPIC_KEY, PEST_TOPIC_KEY } from "@/server/catalog";

/**
 * "AI phân tích ý tưởng" giả lập: chuẩn hoá câu mô tả của người dùng (VI/JA/EN),
 * chấm điểm theo từ điển khái niệm của từng chủ đề trong catalog và trả về
 * chủ đề khớp nhất kèm các khái niệm đã nhận diện (để hiển thị quá trình suy luận).
 */

interface Trigger {
  /** Mẫu so khớp trên chuỗi đã bỏ dấu (VI/EN) hoặc chuỗi gốc (JA). */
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
  { pattern: /thi giac may tinh|computer vision|コンピュータビジョン|画像認識/, weight: 0.8, concept: C("thị giác máy tính", "コンピュータビジョン", "computer vision") },
  { pattern: /hoc sau|deep learning|ディープラーニング|深層学習/, weight: 0.5, concept: C("học sâu", "深層学習", "deep learning") },
  { pattern: /\bai\b|tri tue nhan tao|人工知能/, weight: 0.3, concept: C("trí tuệ nhân tạo", "人工知能", "AI") },
];

const PROFILES: TopicProfile[] = [
  {
    key: PEST_TOPIC_KEY,
    triggers: [
      { pattern: /sau benh|sau hai|benh hai|con trung|insect|\bpests?\b|害虫|病害虫|昆虫/, weight: 3, concept: C("sâu bệnh / côn trùng gây hại", "害虫", "insect pests") },
      { pattern: /nong nghiep|agricultur|farm|農業|圃場|スマート農業/, weight: 2, concept: C("nông nghiệp", "農業", "agriculture") },
      { pattern: /cay trong|lua|rau|mua mang|crop|rice|作物|稲/, weight: 1.5, concept: C("cây trồng", "作物", "crops") },
      { pattern: /ip102|da loai|nhieu loai|multi-?species|多種/, weight: 1.5, concept: C("nhận diện đa loài", "多種識別", "multi-species recognition") },
      { pattern: /dong ruong|ngoai troi|field|野外/, weight: 1, concept: C("môi trường đồng ruộng", "野外環境", "field conditions") },
      { pattern: /nhan dien|phan loai|recogni|classif|識別|分類/, weight: 0.6, concept: C("nhận diện / phân loại", "識別・分類", "recognition") },
      ...SHARED,
    ],
  },
  {
    key: OD_TOPIC_KEY,
    triggers: [
      { pattern: /phat hien (doi tuong|vat the)|nhan dien vat the|object detect|物体検出/, weight: 3, concept: C("phát hiện đối tượng", "物体検出", "object detection") },
      { pattern: /thoi gian thuc|real-?time|realtime|リアルタイム|実時間/, weight: 2.5, concept: C("thời gian thực", "リアルタイム", "real-time") },
      { pattern: /yolo/, weight: 2, concept: C("họ mô hình YOLO", "YOLO系モデル", "YOLO") },
      { pattern: /detr|transformer/, weight: 2, concept: C("Transformer phát hiện (DETR)", "検出Transformer（DETR）", "detection transformer") },
      { pattern: /camera|video|giam sat|xe tu lai|tu dong lai|autonomous|監視|自動運転|映像/, weight: 1.2, concept: C("ứng dụng camera / video", "カメラ・映像応用", "camera / video applications") },
      { pattern: /vat the nho|small object|da ti le|multi-?scale|小物体|マルチスケール/, weight: 1.2, concept: C("vật thể nhỏ / đa tỉ lệ", "小物体・マルチスケール", "small / multi-scale objects") },
      { pattern: /toc do|nhanh|fps|latency|do tre|速度|高速/, weight: 1, concept: C("tốc độ suy luận", "推論速度", "inference speed") },
      ...SHARED,
    ],
  },
];

export function normalizeIdea(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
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
    // Độ tin cậy dựa trên điểm tuyệt đối và độ tách biệt so với chủ đề khác
    item.confidence = Math.round(Math.min(0.97, (item.score / total) * Math.min(1, item.score / 4)) * 100);
  }
  const top = ranked[0];
  // Chỉ có các khái niệm chung chung (AI, thị giác máy tính) thì chưa đủ để chọn hướng
  const best = top && top.score >= 2 ? top : null;
  return { best, ranked };
}
