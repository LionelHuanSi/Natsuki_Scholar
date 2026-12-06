/**
 * Abstract gốc (tiếng Anh) của các bài báo có sẵn trong hệ thống.
 * Dùng làm ngữ cảnh cấp bài báo khi dịch/giải thích; bài không có abstract sẽ fallback về
 * phần tóm tắt đóng góp (paper.relevance) ở tầng service.
 */
export const PAPER_ABSTRACTS: Record<string, string> = {
  "paper-rtdetr-cvpr-2023":
    "Real-time object detection has long been dominated by YOLO detectors due to their low latency and convenient deployment. However, YOLO models heavily rely on Non-Maximum Suppression (NMS) for post-processing, which discards duplicate bounding boxes based on predefined threshold criteria. NMS introduces significant inference latency variance and hyperparameter sensitivity, creating a notorious bottleneck for end-to-end real-time computer vision deployment. In this paper, we propose the Real-Time DEtection TRansformer (RT-DETR), the first end-to-end real-time object detector that rivals and surpasses state-of-the-art YOLO detectors. RT-DETR achieves 53.0% AP at 114 FPS on T4 GPU without any NMS post-processing.",
  "paper-ip102-cvpr-2019":
    "Insect pests are one of the main factors affecting agricultural product yield. Accurate recognition of insect pests facilitates timely preventive measures to avoid economic losses. However, the existing datasets for the visual classification of insect pests have significant limitations: they either contain a small number of classes or very few images per class. To bridge this gap, we establish IP102, a large-scale benchmark dataset for insect pest recognition containing 75,222 images categorized into 102 distinct pest classes across 8 major crop superclasses. We establish comprehensive baseline evaluations across handcrafted features, deep architectures, fine-grained models, and object detectors.",
};

export function getPaperAbstract(paperId: string): string {
  return PAPER_ABSTRACTS[paperId] ?? "";
}
