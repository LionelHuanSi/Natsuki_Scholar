/**
 * 3 đề tài gợi ý tự nhiên trên Màn hình 1.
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
    promptVi: "Phát hiện sâu bệnh trên cây trồng",
    promptJa: "農作物の病害虫を自動検出したい",
    paperCount: 6,
  },
  {
    key: "realtime-od",
    promptVi: "Phát hiện vật thể nhanh và chính xác",
    promptJa: "速くて正確な物体検出",
    paperCount: 8,
  },
  {
    key: "small-object-uav",
    promptVi: "Nhận diện vật thể nhỏ từ ảnh drone",
    promptJa: "ドローン画像から小さい物体を見つけたい",
    paperCount: 8,
  },
];
