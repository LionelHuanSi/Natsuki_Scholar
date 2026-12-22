/**
 * 3 đề tài gợi ý ngắn gọn (~10 từ) trên Màn hình 1.
 * Khi bấm vào, nội dung được điền vào ô tìm kiếm và chạy phân tích như người dùng tự nhập.
 */

export interface DemoTopicItem {
  key: "pest-vision" | "realtime-od" | "small-object-uav";
  promptVi: string;
  promptJa: string;
  paperCount: number;
}

export const DEMO_TOPICS: DemoTopicItem[] = [
  {
    key: "pest-vision",
    promptVi: "Nhận diện sâu bệnh đa loài ngoài đồng ruộng",
    promptJa: "圃場における多種病害虫のリアルタイム検出",
    paperCount: 6,
  },
  {
    key: "realtime-od",
    promptVi: "So sánh YOLO và RT-DETR bỏ hậu xử lý NMS",
    promptJa: "NMS排除に向けたYOLOとRT-DETRの比較最適化",
    paperCount: 8,
  },
  {
    key: "small-object-uav",
    promptVi: "Phát hiện vật thể nhỏ mật độ dày ảnh UAV",
    promptJa: "UAV画像における微小・密集物体の高精度検出",
    paperCount: 8,
  },
];
