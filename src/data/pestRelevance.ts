/**
 * Điểm liên quan (0–100) của từng bài báo với từ khóa cha trong chủ đề "pest-vision".
 * Dữ liệu chủ đề object detection lưu trực tiếp trong Mock_Data/topics.json (relevanceScore).
 */
export const PEST_PAPER_RELEVANCE: Record<string, Record<string, number>> = {
  "kw-ipd": {
    "paper-pest-rtdetr-2025": 98,
    "paper-ip102-cvpr-2019": 93,
  },
  "kw-realtime-edge": {
    "paper-rtdetr-cvpr-2023": 95,
  },
};
