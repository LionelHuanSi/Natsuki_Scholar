/**
 * Bộ nhớ dịch (Translation Memory) cấp câu cho các đoạn dùng trong kịch bản demo PV2.
 * API dịch giả lập tra câu ở đây trước; câu nào chưa có sẽ được dịch thuật ngữ bằng GLOSSARY.
 * Đây là cách các công cụ CAT (Trados, memoQ) hoạt động, nên trải nghiệm giống dịch thật.
 */
export interface TranslationUnit {
  en: string;
  vi: string;
  ja: string;
}

export const TRANSLATION_MEMORY: TranslationUnit[] = [
  // ===== RT-DETR (CVPR 2024) — Abstract =====
  {
    en: "The YOLO series has become the most popular framework for real-time object detection due to its reasonable trade-off between speed and accuracy.",
    vi: "Dòng YOLO đã trở thành khung phổ biến nhất cho phát hiện đối tượng thời gian thực nhờ sự cân bằng hợp lý giữa tốc độ và độ chính xác.",
    ja: "YOLOシリーズは、速度と精度の妥当なトレードオフにより、リアルタイム物体検出で最も普及したフレームワークとなっている。",
  },
  {
    en: "However, we observe that the speed and accuracy of YOLOs are negatively affected by the NMS.",
    vi: "Tuy nhiên, chúng tôi nhận thấy tốc độ và độ chính xác của các mô hình YOLO bị ảnh hưởng tiêu cực bởi bước NMS.",
    ja: "しかし我々は、YOLOの速度と精度がNMSによって悪影響を受けていることを確認した。",
  },
  {
    en: "Recently, end-to-end Transformer-based detectors (DETRs) have provided an alternative to eliminating NMS.",
    vi: "Gần đây, các bộ phát hiện đầu-cuối dựa trên Transformer (DETR) đã mở ra một hướng thay thế giúp loại bỏ NMS.",
    ja: "近年、Transformerベースのエンドツーエンド検出器（DETR）が、NMSを排除する代替手段を提供している。",
  },
  {
    en: "Nevertheless, the high computational cost limits their practicality and hinders them from fully exploiting the advantage of excluding NMS.",
    vi: "Dù vậy, chi phí tính toán cao làm hạn chế tính thực tiễn và khiến chúng chưa tận dụng hết lợi thế của việc bỏ NMS.",
    ja: "それでも、高い計算コストが実用性を制限し、NMSを除外する利点を十分に活かすことを妨げている。",
  },
  {
    en: "In this paper, we propose the Real-Time DEtection TRansformer (RT-DETR), the first real-time end-to-end object detector to our best knowledge that addresses the above dilemma.",
    vi: "Trong bài báo này, chúng tôi đề xuất Real-Time DEtection TRansformer (RT-DETR) — theo hiểu biết của chúng tôi là bộ phát hiện đối tượng đầu-cuối thời gian thực đầu tiên giải quyết được thế khó nêu trên.",
    ja: "本論文では、我々の知る限り上記のジレンマを解決する初のリアルタイム・エンドツーエンド物体検出器であるReal-Time DEtection TRansformer（RT-DETR）を提案する。",
  },
  {
    en: "We build RT-DETR in two steps, drawing on the advanced DETR: first we focus on maintaining accuracy while improving speed, followed by maintaining speed while improving accuracy.",
    vi: "Chúng tôi xây dựng RT-DETR theo hai bước, dựa trên DETR tiên tiến: trước tiên giữ độ chính xác trong khi tăng tốc độ, sau đó giữ tốc độ trong khi nâng độ chính xác.",
    ja: "RT-DETRは先進的なDETRを基に2段階で構築する。まず精度を維持しつつ速度を改善し、次に速度を維持しつつ精度を改善する。",
  },
  {
    en: "Specifically, we design an efficient hybrid encoder to expeditiously process multi-scale features by decoupling intra-scale interaction and cross-scale fusion to improve speed.",
    vi: "Cụ thể, chúng tôi thiết kế một bộ mã hoá lai hiệu quả để xử lý nhanh đặc trưng đa tỉ lệ bằng cách tách riêng tương tác trong cùng tỉ lệ và hợp nhất giữa các tỉ lệ, qua đó tăng tốc độ.",
    ja: "具体的には、スケール内相互作用とスケール間融合を分離することでマルチスケール特徴を迅速に処理する効率的なハイブリッドエンコーダを設計し、速度を向上させる。",
  },
  {
    en: "Then, we propose the uncertainty-minimal query selection to provide high-quality initial queries to the decoder, thereby improving accuracy.",
    vi: "Tiếp theo, chúng tôi đề xuất cơ chế chọn truy vấn có độ bất định tối thiểu để cung cấp truy vấn khởi tạo chất lượng cao cho bộ giải mã, từ đó nâng độ chính xác.",
    ja: "次に、不確実性最小のクエリ選択を提案し、デコーダに高品質な初期クエリを与えることで精度を向上させる。",
  },
  {
    en: "In addition, RT-DETR supports flexible speed tuning by adjusting the number of decoder layers to adapt to various scenarios without retraining.",
    vi: "Ngoài ra, RT-DETR cho phép điều chỉnh tốc độ linh hoạt bằng cách thay đổi số lớp của bộ giải mã để thích ứng nhiều tình huống mà không cần huấn luyện lại.",
    ja: "さらにRT-DETRは、デコーダ層の数を調整することで、再学習なしにさまざまな場面に合わせて速度を柔軟に調整できる。",
  },
  {
    en: "Our RT-DETR-R50 / R101 achieves 53.1% / 54.3% AP on COCO and 108 / 74 FPS on T4 GPU, outperforming previously advanced YOLOs in both speed and accuracy.",
    vi: "RT-DETR-R50 / R101 của chúng tôi đạt 53.1% / 54.3% AP trên COCO và 108 / 74 FPS trên GPU T4, vượt các mô hình YOLO tiên tiến trước đó cả về tốc độ lẫn độ chính xác.",
    ja: "RT-DETR-R50／R101はCOCOで53.1%／54.3% AP、T4 GPUで108／74 FPSを達成し、従来の先進的なYOLOを速度・精度の両面で上回る。",
  },
  {
    en: "Furthermore, RT-DETR-R50 outperforms DINO-R50 by 2.2% AP in accuracy and about 21 times in FPS.",
    vi: "Hơn nữa, RT-DETR-R50 vượt DINO-R50 2.2% AP về độ chính xác và nhanh hơn khoảng 21 lần về FPS.",
    ja: "さらに、RT-DETR-R50はDINO-R50を精度で2.2% AP、FPSで約21倍上回る。",
  },
  {
    en: "After pre-training with Objects365, RTDETR-R50 / R101 achieves 55.3% / 56.2% AP.",
    vi: "Sau khi huấn luyện trước trên Objects365, RT-DETR-R50 / R101 đạt 55.3% / 56.2% AP.",
    ja: "Objects365で事前学習した後、RT-DETR-R50／R101は55.3%／56.2% APを達成する。",
  },

  // ===== YOLOv10 (NeurIPS 2024) — Abstract =====
  {
    en: "Over the past years, YOLOs have emerged as the predominant paradigm in the field of real-time object detection owing to their effective balance between computational cost and detection performance.",
    vi: "Trong những năm qua, YOLO đã trở thành mô hình chủ đạo trong lĩnh vực phát hiện đối tượng thời gian thực nhờ cân bằng hiệu quả giữa chi phí tính toán và hiệu năng phát hiện.",
    ja: "近年、YOLOは計算コストと検出性能の効果的なバランスにより、リアルタイム物体検出分野における主流のパラダイムとなっている。",
  },
  {
    en: "Researchers have explored the architectural designs, optimization objectives, data augmentation strategies, and others for YOLOs, achieving notable progress.",
    vi: "Các nhà nghiên cứu đã khám phá thiết kế kiến trúc, mục tiêu tối ưu, chiến lược tăng cường dữ liệu và nhiều khía cạnh khác của YOLO, đạt được tiến bộ đáng kể.",
    ja: "研究者たちはYOLOのアーキテクチャ設計、最適化目的、データ拡張戦略などを探究し、顕著な進歩を遂げてきた。",
  },
  {
    en: "However, the reliance on the non-maximum suppression (NMS) for post-processing hampers the end-to-end deployment of YOLOs and adversely impacts the inference latency.",
    vi: "Tuy nhiên, việc phụ thuộc vào bước hậu xử lý NMS cản trở việc triển khai YOLO theo kiểu đầu-cuối và làm tăng độ trễ suy luận.",
    ja: "しかし、後処理を非最大値抑制（NMS）に依存していることが、YOLOのエンドツーエンド展開を妨げ、推論レイテンシに悪影響を与えている。",
  },
  {
    en: "In this work, we aim to further advance the performance-efficiency boundary of YOLOs from both the post-processing and the model architecture.",
    vi: "Trong nghiên cứu này, chúng tôi hướng tới đẩy xa hơn giới hạn hiệu năng – hiệu quả của YOLO từ cả hai phía: hậu xử lý và kiến trúc mô hình.",
    ja: "本研究では、後処理とモデルアーキテクチャの両面から、YOLOの性能と効率の限界をさらに押し広げることを目指す。",
  },
  {
    en: "To this end, we first present the consistent dual assignments for NMS-free training of YOLOs, which brings the competitive performance and low inference latency simultaneously.",
    vi: "Để làm được điều đó, trước tiên chúng tôi giới thiệu cơ chế gán nhãn kép nhất quán giúp huấn luyện YOLO không cần NMS, mang lại đồng thời hiệu năng cạnh tranh và độ trễ suy luận thấp.",
    ja: "そのためにまず、NMSなしでYOLOを学習するための一貫したデュアル割り当てを提示し、競争力のある性能と低い推論レイテンシを同時に実現する。",
  },
  {
    en: "Moreover, we introduce the holistic efficiency-accuracy driven model design strategy for YOLOs.",
    vi: "Bên cạnh đó, chúng tôi đưa ra chiến lược thiết kế mô hình tổng thể hướng tới cả hiệu quả lẫn độ chính xác cho YOLO.",
    ja: "さらに、YOLOのための効率と精度を総合的に考慮したモデル設計戦略を導入する。",
  },
  {
    en: "The outcome of our effort is a new generation of YOLO series for real-time end-to-end object detection, dubbed YOLOv10.",
    vi: "Kết quả là một thế hệ YOLO mới cho phát hiện đối tượng đầu-cuối thời gian thực, được đặt tên là YOLOv10.",
    ja: "その成果が、リアルタイム・エンドツーエンド物体検出のための新世代YOLOシリーズ「YOLOv10」である。",
  },
  {
    en: "Extensive experiments show that YOLOv10 achieves the state-of-the-art performance and efficiency across various model scales.",
    vi: "Các thí nghiệm mở rộng cho thấy YOLOv10 đạt hiệu năng và hiệu quả hàng đầu ở nhiều kích cỡ mô hình khác nhau.",
    ja: "大規模な実験により、YOLOv10がさまざまなモデル規模で最先端の性能と効率を達成することが示された。",
  },
  {
    en: "Compared with YOLOv9-C, YOLOv10-B has 46% less latency and 25% fewer parameters for the same performance.",
    vi: "So với YOLOv9-C, YOLOv10-B có độ trễ thấp hơn 46% và ít hơn 25% tham số với cùng mức hiệu năng.",
    ja: "YOLOv9-Cと比べ、YOLOv10-Bは同等の性能でレイテンシが46%、パラメータ数が25%少ない。",
  },

  // ===== FPN (CVPR 2017) — Abstract =====
  {
    en: "Feature pyramids are a basic component in recognition systems for detecting objects at different scales.",
    vi: "Kim tự tháp đặc trưng là thành phần cơ bản trong các hệ thống nhận dạng để phát hiện vật thể ở nhiều kích thước khác nhau.",
    ja: "特徴ピラミッドは、さまざまなスケールの物体を検出する認識システムの基本的な構成要素である。",
  },
  {
    en: "But recent deep learning object detectors have avoided pyramid representations, in part because they are compute and memory intensive.",
    vi: "Nhưng các bộ phát hiện học sâu gần đây lại tránh dùng biểu diễn kim tự tháp, một phần vì chúng tốn nhiều tính toán và bộ nhớ.",
    ja: "しかし近年の深層学習ベースの物体検出器は、計算量とメモリ消費が大きいこともあり、ピラミッド表現を避けてきた。",
  },
  {
    en: "In this paper, we exploit the inherent multi-scale, pyramidal hierarchy of deep convolutional networks to construct feature pyramids with marginal extra cost.",
    vi: "Trong bài báo này, chúng tôi khai thác cấu trúc phân tầng dạng kim tự tháp đa tỉ lệ vốn có của mạng tích chập sâu để xây dựng kim tự tháp đặc trưng với chi phí phát sinh rất nhỏ.",
    ja: "本論文では、深層畳み込みネットワークが本来持つマルチスケールなピラミッド階層を活用し、わずかな追加コストで特徴ピラミッドを構築する。",
  },
  {
    en: "This architecture, called a Feature Pyramid Network (FPN), shows significant improvement as a generic feature extractor in several applications.",
    vi: "Kiến trúc này, gọi là Mạng Kim tự tháp Đặc trưng (FPN), cho thấy cải thiện đáng kể khi dùng làm bộ trích xuất đặc trưng tổng quát trong nhiều ứng dụng.",
    ja: "Feature Pyramid Network（FPN）と呼ばれるこのアーキテクチャは、汎用的な特徴抽出器として複数の応用で大幅な改善を示す。",
  },
  {
    en: "In addition, our method can run at 6 FPS on a GPU and thus is a practical and accurate solution to multi-scale object detection.",
    vi: "Ngoài ra, phương pháp của chúng tôi chạy được 6 FPS trên GPU, do đó là giải pháp thực tế và chính xác cho phát hiện vật thể đa tỉ lệ.",
    ja: "さらに本手法はGPU上で6 FPSで動作し、マルチスケール物体検出に対する実用的かつ高精度な解決策である。",
  },

  // ===== Pest-RTDetr (Ecological Informatics 2025) — Introduction =====
  {
    en: "In agricultural production management, insect pests are responsible for approximately 20 % of global crop losses each year (Mateos Fernandez et al., 2022).",
    vi: "Trong quản lý sản xuất nông nghiệp, sâu hại gây ra khoảng 20% tổn thất mùa màng toàn cầu mỗi năm (Mateos Fernandez và cộng sự, 2022).",
    ja: "農業生産管理において、害虫は毎年世界の作物損失の約20%の原因となっている（Mateos Fernandez et al., 2022）。",
  },
  {
    en: "Therefore, insect pest control plays a crucial role in agricultural production and exerts a significant influence on agricultural development, food production, and farmers' income (Nomura and Shigemura, 2019).",
    vi: "Vì vậy, kiểm soát sâu hại đóng vai trò then chốt trong sản xuất nông nghiệp và ảnh hưởng lớn tới phát triển nông nghiệp, sản lượng lương thực và thu nhập của nông dân (Nomura và Shigemura, 2019).",
    ja: "そのため害虫防除は農業生産において極めて重要な役割を担い、農業の発展、食料生産、農家の収入に大きな影響を及ぼす（Nomura and Shigemura, 2019）。",
  },
  {
    en: "Detecting insect pests is a highly challenging task in agricultural image processing (Suto, 2021).",
    vi: "Phát hiện sâu hại là một nhiệm vụ rất khó trong xử lý ảnh nông nghiệp (Suto, 2021).",
    ja: "害虫の検出は、農業画像処理において非常に難しい課題である（Suto, 2021）。",
  },
  {
    en: "Traditional insect pest identification methods heavily rely on frontline plant protection workers and agricultural technicians, requiring substantial time and effort.",
    vi: "Các phương pháp nhận diện sâu hại truyền thống phụ thuộc nhiều vào cán bộ bảo vệ thực vật và kỹ thuật viên nông nghiệp tại hiện trường, tốn rất nhiều thời gian và công sức.",
    ja: "従来の害虫同定手法は、現場の植物防疫担当者や農業技術者に大きく依存しており、多大な時間と労力を要する。",
  },
  {
    en: "This approach is cumbersome, inefficient, and inadequate for large-scale pest monitoring, early warning, and environmentally friendly prevention and control.",
    vi: "Cách làm này cồng kềnh, kém hiệu quả và không đáp ứng được việc giám sát sâu hại quy mô lớn, cảnh báo sớm cũng như phòng trừ thân thiện với môi trường.",
    ja: "この方法は煩雑かつ非効率で、大規模な害虫モニタリング、早期警戒、環境に配慮した防除には不十分である。",
  },
  {
    en: "With advancements in computer science, the application of intelligent technologies in agricultural ecological informatics has garnered increasing attention (Amarathunga et al., 2021).",
    vi: "Cùng với sự phát triển của khoa học máy tính, việc ứng dụng công nghệ thông minh trong tin học sinh thái nông nghiệp ngày càng được quan tâm (Amarathunga và cộng sự, 2021).",
    ja: "計算機科学の進歩に伴い、農業生態情報学における知能技術の応用がますます注目を集めている（Amarathunga et al., 2021）。",
  },
  {
    en: "Image detection methods offer high efficiency, low cost, and simplicity in identifying insect pests.",
    vi: "Các phương pháp phát hiện dựa trên ảnh mang lại hiệu quả cao, chi phí thấp và đơn giản trong việc nhận diện sâu hại.",
    ja: "画像検出手法は、害虫の識別において高効率・低コスト・簡便さを提供する。",
  },
  {
    en: "However, convolutional neural network (CNN)-based algorithms lack a global understanding of features, limiting their ability to effectively handle occlusion.",
    vi: "Tuy nhiên, các thuật toán dựa trên mạng nơ-ron tích chập (CNN) thiếu khả năng hiểu đặc trưng ở mức toàn cục, làm hạn chế khả năng xử lý hiện tượng che khuất.",
    ja: "しかし、畳み込みニューラルネットワーク（CNN）ベースのアルゴリズムは特徴の大域的な理解に欠け、遮蔽への効果的な対処能力が限られている。",
  },
  {
    en: "Moreover, insect pest species often share similar appearances with minimal inter-class differences, while displaying pronounced intra-class variations across developmental stages.",
    vi: "Hơn nữa, các loài sâu hại thường có ngoại hình tương tự nhau với khác biệt giữa các lớp rất nhỏ, trong khi lại biến đổi rõ rệt trong cùng một loài qua các giai đoạn phát triển.",
    ja: "さらに、害虫種はクラス間の差異が極めて小さい似た外見を持つ一方、発育段階によってクラス内の変化が顕著である。",
  },
  {
    en: "The Detection Transformer (DETR) represents an end-to-end object detection framework built upon ViT architecture, eliminating the need for anchor adjustment and non-maximum suppression (NMS) post-processing.",
    vi: "Detection Transformer (DETR) là khung phát hiện đối tượng đầu-cuối xây dựng trên kiến trúc ViT, loại bỏ nhu cầu điều chỉnh anchor và bước hậu xử lý NMS.",
    ja: "Detection Transformer（DETR）はViTアーキテクチャ上に構築されたエンドツーエンドの物体検出フレームワークであり、アンカー調整やNMS後処理を不要にする。",
  },
  {
    en: "However, DETR models exhibit slow convergence and reduced detection accuracy for multi-scale targets.",
    vi: "Tuy nhiên, các mô hình DETR hội tụ chậm và giảm độ chính xác khi phát hiện mục tiêu ở nhiều kích thước.",
    ja: "しかしDETRモデルは収束が遅く、マルチスケールの対象に対する検出精度が低下する。",
  },
];

export function normalizeForMatch(text: string): string {
  return text
    .replace(/\s+/g, " ")
    .replace(/[“”]/g, '"')
    .replace(/[’]/g, "'")
    .replace(/ﬁ/g, "fi")
    .replace(/\s*-\s*/g, "-")
    .trim()
    .toLowerCase();
}
