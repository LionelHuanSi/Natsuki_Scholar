/**
 * Bộ nhớ dịch học thuật song ngữ (VI / JA) biên soạn kỹ cho các bài báo FULL PDF trong MVP.
 * Ưu tiên tra câu / đoạn chuẩn xác ở đây (đã chuẩn hóa ligature, gạch nối ngắt dòng, dấu tách rời).
 * Khi người dùng chọn đoạn nằm ngoài kho biên soạn sẵn, engine sẽ trả phân tích trung thực kèm
 * bảng thuật ngữ thay vì sinh câu rác "[Ý chính]...".
 */
export interface TranslationUnit {
  en: string;
  vi: string;
  ja: string;
}

export const TRANSLATION_MEMORY: TranslationUnit[] = [
  // ===== YOLOv7 (arXiv:2207.02696) — Abstract =====
  {
    en: "YOLOv7 surpasses all known object detectors in both speed and accuracy in the range from 5 FPS to 160 FPS and has the highest accuracy 56.8% AP among all known real-time object detectors with 30 FPS or higher on GPU V100.",
    vi: "YOLOv7 vượt mọi bộ phát hiện đối tượng đã biết cả về tốc độ lẫn độ chính xác trong dải từ 5 FPS đến 160 FPS và đạt độ chính xác cao nhất 56.8% AP trong nhóm các bộ phát hiện thời gian thực có tốc độ từ 30 FPS trở lên trên GPU V100.",
    ja: "YOLOv7は5 FPSから160 FPSの範囲において速度・精度の両面で既存の全物体検出器を上回り、GPU V100上で30 FPS以上のリアルタイム検出器の中で最高精度56.8% APを達成した。",
  },
  {
    en: "YOLOv7-E6 object detector (56 FPS V100, 55.9% AP) outperforms both transformer-based detector SWIN-L Cascade-Mask R-CNN (9.2 FPS A100, 53.9% AP) by 509% in speed and 2% in accuracy, and convolutional-based detector ConvNeXt-XL Cascade-Mask R-CNN (8.6 FPS A100, 55.2% AP) by 551% in speed and 0.7% AP in accuracy, as well as YOLOv7 outperforms: YOLOR, YOLOX, Scaled-YOLOv4, YOLOv5, DETR, Deformable DETR, DINO-5scale-R50, ViT-Adapter-B and many other object detectors in speed and accuracy.",
    vi: "Bộ phát hiện YOLOv7-E6 (56 FPS trên V100, 55.9% AP) vượt cả mô hình Transformer SWIN-L Cascade-Mask R-CNN (9.2 FPS A100, 53.9% AP) 509% về tốc độ và 2% về độ chính xác, lẫn mô hình tích chập ConvNeXt-XL Cascade-Mask R-CNN (8.6 FPS A100, 55.2% AP) 551% về tốc độ và 0.7% AP; đồng thời vượt YOLOR, YOLOX, Scaled-YOLOv4, YOLOv5, DETR, Deformable DETR, DINO-5scale-R50, ViT-Adapter-B và nhiều bộ phát hiện khác về cả tốc độ lẫn độ chính xác.",
    ja: "YOLOv7-E6（56 FPS V100、55.9% AP）はTransformer系のSWIN-L Cascade-Mask R-CNN（9.2 FPS A100、53.9% AP）を速度509%・精度2%、畳み込み系のConvNeXt-XL Cascade-Mask R-CNN（8.6 FPS A100、55.2% AP）を速度551%・精度0.7% AP上回り、さらにYOLOR、YOLOX、Scaled-YOLOv4、YOLOv5、DETR、Deformable DETR、DINO-5scale-R50、ViT-Adapter-Bなど多くの検出器を凌駕する。",
  },
  {
    en: "Moreover, we train YOLOv7 only on MS COCO dataset from scratch without using any other datasets or pre-trained weights.",
    vi: "Hơn nữa, chúng tôi huấn luyện YOLOv7 từ đầu chỉ trên bộ dữ liệu MS COCO mà không dùng thêm bất kỳ bộ dữ liệu hay trọng số tiền huấn luyện nào khác.",
    ja: "さらに、他のデータセットや事前学習済み重みを一切使用せず、MS COCOデータセットのみでYOLOv7をゼロから学習している。",
  },

  // ===== YOLOv7 (arXiv:2207.02696) — Section 1. Introduction (Page 1) =====
  {
    en: "Real-time object detection is a very important topic in computer vision, as it is often a necessary component in computer vision systems.",
    vi: "Phát hiện đối tượng thời gian thực là một chủ đề rất quan trọng trong thị giác máy tính, vì đây thường là thành phần bắt buộc của nhiều hệ thống thị giác máy tính.",
    ja: "リアルタイム物体検出はコンピュータビジョンにおける極めて重要な課題であり、多くの画像認識システムに不可欠な要素である。",
  },
  {
    en: "For example, multi-object tracking [94, 93], autonomous driving [40, 18], robotics [35, 58], medical image analysis [34, 46], etc.",
    vi: "Ví dụ: theo dõi đa đối tượng [94, 93], xe tự lái [40, 18], robot học [35, 58], phân tích ảnh y tế [34, 46], v.v.",
    ja: "例えば、多物体追跡 [94, 93]、自動運転 [40, 18]、ロボティクス [35, 58]、医用画像解析 [34, 46] などが挙げられる。",
  },
  {
    en: "The computing devices that execute real-time object detection is usually some mobile CPU or GPU, as well as various neural processing units (NPU) developed by major manufacturers.",
    vi: "Các thiết bị tính toán thực thi phát hiện đối tượng thời gian thực thường là CPU hoặc GPU di động, cùng nhiều bộ xử lý mạng nơ-ron (NPU) do các hãng lớn phát triển.",
    ja: "リアルタイム物体検出を実行する計算デバイスは、通常モバイルCPUやGPU、さらに主要メーカーが開発した各種ニューラル処理ユニット（NPU）である。",
  },
  {
    en: "In this paper, the real-time object detector we proposed mainly hopes that it can support both mobile GPU and GPU devices from the edge to the cloud.",
    vi: "Trong bài báo này, bộ phát hiện thời gian thực mà chúng tôi đề xuất hướng tới hỗ trợ cả GPU di động lẫn các thiết bị GPU từ biên (edge) đến đám mây (cloud).",
    ja: "本論文で提案するリアルタイム物体検出器は、エッジからクラウドまでのモバイルGPUおよび各種GPUデバイスの双方に対応することを目指している。",
  },
  {
    en: "In recent years, the real-time object detector is still developed for different edge device.",
    vi: "Trong những năm gần đây, các bộ phát hiện đối tượng thời gian thực vẫn tiếp tục được phát triển cho nhiều loại thiết bị biên khác nhau.",
    ja: "近年、リアルタイム物体検出器は依然として多様なエッジデバイス向けに開発が進められている。",
  },
  {
    en: "For example, the development of MCUNet [49, 48] and NanoDet [54] focused on producing low-power single-chip and improving the inference speed on edge CPU.",
    vi: "Ví dụ, sự phát triển của MCUNet [49, 48] và NanoDet [54] tập trung vào thiết kế vi mạch đơn tiết kiệm năng lượng và tăng tốc độ suy luận trên CPU thiết bị biên.",
    ja: "例えばMCUNet [49, 48] やNanoDet [54] は、低消費電力シングルチップの実現とエッジCPU上での推論高速化に注力している。",
  },
  {
    en: "As for methods such as YOLOX [21] and YOLOR [81], they focus on improving the inference speed of various GPUs.",
    vi: "Còn đối với các phương pháp như YOLOX [21] và YOLOR [81], chúng tập trung cải thiện tốc độ suy luận trên nhiều dòng GPU khác nhau.",
    ja: "一方、YOLOX [21] やYOLOR [81] などの手法は、各種GPU上での推論速度向上に焦点を当てている。",
  },
  {
    en: "More recently, the development of real-time object detector has focused on the design of efficient architecture.",
    vi: "Gần đây hơn, hướng phát triển của bộ phát hiện đối tượng thời gian thực tập trung mạnh vào việc thiết kế kiến trúc hiệu quả.",
    ja: "さらに近年では、リアルタイム物体検出器の開発は効率的なアーキテクチャ設計に集中している。",
  },
  {
    en: "The development direction of the proposed methods in this paper are different from that of the current mainstream real-time object detectors.",
    vi: "Hướng phát triển của các phương pháp được đề xuất trong bài báo này khác với xu hướng chủ đạo hiện nay của các bộ phát hiện thời gian thực.",
    ja: "本論文で提案する手法の開発方向性は、現在の主流であるリアルタイム物体検出器とは異なる。",
  },
  {
    en: "In addition to architecture optimization, our proposed methods will focus on the optimization of the training process.",
    vi: "Bên cạnh tối ưu hóa kiến trúc, các phương pháp chúng tôi đề xuất sẽ tập trung vào việc tối ưu hóa chính quá trình huấn luyện.",
    ja: "アーキテクチャの最適化に加え、提案手法では学習プロセスそのものの最適化に重点を置く。",
  },
  {
    en: "We call the proposed modules and optimization methods trainable bag-of-freebies.",
    vi: "Chúng tôi gọi các mô-đun và phương pháp tối ưu đề xuất này là “trainable bag-of-freebies” (tập kỹ thuật miễn phí có thể huấn luyện).",
    ja: "提案するこれらのモジュールおよび最適化手法を、学習可能なBag-of-Freebies（trainable bag-of-freebies）と呼ぶ。",
  },

  // ===== YOLOv7 (arXiv:2207.02696) — Section 3.1 E-ELAN (Page 3) =====
  {
    en: "In most of the literature on designing the efficient architectures, the main considerations are no more than the number of parameters, the amount of computation, and the computational density.",
    vi: "Trong phần lớn tài liệu nghiên cứu về thiết kế kiến trúc hiệu quả, các yếu tố được cân nhắc chính thường chỉ xoay quanh số lượng tham số, khối lượng tính toán (FLOPs) và mật độ tính toán.",
    ja: "効率的なアーキテクチャ設計に関する大半の研究では、主にパラメータ数・計算量・計算密度の3点のみが考慮されてきた。",
  },
  {
    en: "Starting from the characteristics of memory access cost, Ma et al. [55] also analyzed the influence of the input/output channel ratio, the number of branches of the architecture, and the element-wise operation on the network inference speed.",
    vi: "Xuất phát từ đặc tính chi phí truy cập bộ nhớ (memory access cost), Ma và cộng sự [55] cũng đã phân tích ảnh hưởng của tỉ lệ kênh vào/ra, số nhánh trong kiến trúc và các phép toán theo từng phần tử (element-wise) đối với tốc độ suy luận của mạng.",
    ja: "メモリアクセスコストの特性から出発し、Maら [55] は入出力チャネル比、アーキテクチャの分岐数、要素ごとの演算（element-wise）がネットワークの推論速度に与える影響も分析している。",
  },
  {
    en: "Dollár et al. [15] additionally considered activation when performing model scaling, that is, to put more consideration on the number of elements in the output tensors of convolutional layers.",
    vi: "Dollár và cộng sự [15] còn xét thêm hàm kích hoạt (activation) khi thực hiện co giãn mô hình, tức là chú trọng hơn tới số lượng phần tử trong các tensor đầu ra của các lớp tích chập.",
    ja: "さらにDollárら [15] はモデルスケーリングを行う際に活性化（activation）、すなわち畳み込み層の出力テンソルの要素数をより重視した。",
  },
  {
    en: "The design of CSPVoVNet [79] in Figure 2 (b) is a variation of VoVNet [39].",
    vi: "Thiết kế của CSPVoVNet [79] trong Hình 2 (b) là một biến thể của VoVNet [39].",
    ja: "図2 (b) のCSPVoVNet [79] の設計は、VoVNet [39] の変種である。",
  },
  {
    en: "In addition to considering the aforementioned basic designing concerns, the architecture of CSPVoVNet [79] also analyzes the gradient path, in order to enable the weights of different layers to learn more diverse features.",
    vi: "Bên cạnh các tiêu chí thiết kế cơ bản nêu trên, kiến trúc CSPVoVNet [79] còn phân tích đường truyền gradient nhằm giúp trọng số của các lớp khác nhau học được nhiều đặc trưng đa dạng hơn.",
    ja: "前述の基本的な設計観点に加えて、CSPVoVNet [79] は異なる層の重みがより多様な特徴を学習できるよう、勾配経路（gradient path）も分析している。",
  },
  {
    en: "The gradient analysis approach described above makes inferences faster and more accurate.",
    vi: "Cách tiếp cận phân tích gradient nói trên giúp quá trình suy luận vừa nhanh hơn vừa chính xác hơn.",
    ja: "上述の勾配分析アプローチにより、推論はより高速かつ高精度になる。",
  },
  {
    en: "ELAN [1] in Figure 2 (c) considers the following design strategy – “How to design an efficient network?.” They came out with a conclusion: By controlling the shortest longest gradient path, a deeper network can learn and converge effectively.",
    vi: "ELAN [1] trong Hình 2 (c) xem xét chiến lược thiết kế “Làm sao thiết kế một mạng hiệu quả?” và rút ra kết luận: bằng cách kiểm soát đường truyền gradient dài nhất ở mức ngắn nhất, một mạng sâu hơn có thể học và hội tụ hiệu quả.",
    ja: "図2 (c) のELAN [1] は「いかに効率的なネットワークを設計するか」を検討し、最長勾配経路をできるだけ短く制御することで、より深いネットワークでも効果的に学習・収束できると結論づけた。",
  },
  {
    en: "In this paper, we propose Extended-ELAN (E-ELAN) based on ELAN and its main architecture is shown in Figure 2 (d).",
    vi: "Trong bài báo này, chúng tôi đề xuất Extended-ELAN (E-ELAN) dựa trên ELAN và kiến trúc chính của nó được minh họa trong Hình 2 (d).",
    ja: "本論文ではELANに基づきExtended-ELAN（E-ELAN）を提案し、その主要構成を図2 (d) に示す。",
  },
  {
    en: "The proposed E-ELAN uses expand, shuffle, merge cardinality to achieve the ability to continuously enhance the learning ability of the network without destroying the original gradient path.",
    vi: "Kiến trúc E-ELAN đề xuất sử dụng ba thao tác mở rộng (expand), trộn (shuffle) và gộp bậc lực lượng (merge cardinality) nhằm liên tục nâng cao khả năng học của mạng mà không phá vỡ đường truyền gradient gốc.",
    ja: "提案するE-ELANは、拡張（expand）・シャッフル（shuffle）・カーディナリティ統合（merge cardinality）を用いることで、元の勾配経路を損なうことなくネットワークの学習能力を継続的に高める。",
  },
  {
    en: "In terms of architecture, E-ELAN only changes the architecture in computational block, while the architecture of transition layer is completely unchanged.",
    vi: "Về mặt kiến trúc, E-ELAN chỉ thay đổi cấu trúc bên trong khối tính toán, trong khi cấu trúc của lớp chuyển tiếp (transition layer) được giữ nguyên hoàn toàn.",
    ja: "アーキテクチャ面では、E-ELANは計算ブロック内の構造のみを変更し、遷移層（transition layer）の構造は完全に維持する。",
  },

  // ===== RT-DETR (CVPR 2024 / arXiv:2304.08069) — Abstract =====
  {
    en: "The YOLO series has become the most popular framework for real-time object detection due to its reasonable trade-off between speed and accuracy.",
    vi: "Dòng YOLO đã trở thành khung phổ biến nhất cho phát hiện đối tượng thời gian thực nhờ sự cân bằng hợp lý giữa tốc độ và độ chính xác.",
    ja: "YOLOシリーズは、速度と精度の妥当なトレードオフにより、リアルタイム物体検出で最も普及したフレームワークとなっている。",
  },
  {
    en: "However, we observe that the speed and accuracy of YOLOs are negatively affected by the NMS.",
    vi: "Tuy nhiên, chúng tôi nhận thấy tốc độ và độ chính xác của các mô hình YOLO bị ảnh hưởng tiêu cực bởi bước hậu xử lý NMS.",
    ja: "しかし我々は、YOLOの速度と精度がNMSによって悪影響を受けていることを確認した。",
  },
  {
    en: "Recently, end-to-end Transformer-based detectors (DETRs) have provided an alternative to eliminating NMS.",
    vi: "Gần đây, các bộ phát hiện đầu-cuối dựa trên Transformer (DETR) đã mở ra một hướng thay thế giúp loại bỏ NMS.",
    ja: "近年、Transformerベースのエンドツーエンド検出器（DETR）が、NMSを排除する代替手段を提供している。",
  },
  {
    en: "Nevertheless, the high computational cost limits their practicality and hinders them from fully exploiting the advantage of excluding NMS.",
    vi: "Dù vậy, chi phí tính toán cao làm hạn chế tính thực tiễn và khiến chúng chưa tận dụng hết lợi thế của việc loại bỏ NMS.",
    ja: "それでも、高い計算コストが実用性を制限し、NMSを除外する利点を十分に活かすことを妨げている。",
  },
  {
    en: "In this paper, we propose the Real-Time DEtection TRansformer (RT-DETR), the first real-time end-to-end object detector to our best knowledge that addresses the above dilemma.",
    vi: "Trong bài báo này, chúng tôi đề xuất Real-Time DEtection TRansformer (RT-DETR) — theo hiểu biết của chúng tôi là bộ phát hiện đối tượng đầu-cuối thời gian thực đầu tiên giải quyết được thế khó nêu trên.",
    ja: "本論文では、我々の知る限り上記のジレンマを解決する初のリアルタイム・エンドツーエンド物体検出器であるReal-Time DEtection TRansformer（RT-DETR）を提案する。",
  },
  {
    en: "We build RT-DETR in two steps, drawing on the advanced DETR: first we focus on maintaining accuracy while improving speed, followed by maintaining speed while improving accuracy.",
    vi: "Chúng tôi xây dựng RT-DETR theo hai bước dựa trên DETR tiên tiến: trước tiên giữ độ chính xác trong khi tăng tốc độ, sau đó giữ tốc độ trong khi nâng độ chính xác.",
    ja: "RT-DETRは先進的なDETRを基に2段階で構築する。まず精度を維持しつつ速度を改善し、次に速度を維持しつつ精度を改善する。",
  },
  {
    en: "Specifically, we design an efficient hybrid encoder to expeditiously process multi-scale features by decoupling intra-scale interaction and cross-scale fusion to improve speed.",
    vi: "Cụ thể, chúng tôi thiết kế một bộ mã hóa lai hiệu quả để xử lý nhanh đặc trưng đa tỉ lệ bằng cách tách riêng tương tác trong cùng tỉ lệ và hợp nhất giữa các tỉ lệ, qua đó tăng tốc độ.",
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
    vi: "Sau khi tiền huấn luyện trên Objects365, RT-DETR-R50 / R101 đạt 55.3% / 56.2% AP.",
    ja: "Objects365で事前学習した後、RT-DETR-R50／R101は55.3%／56.2% APを達成する。",
  },

  // ===== YOLOv10 (arXiv:2405.14458) — Abstract =====
  {
    en: "Over the past years, YOLOs have emerged as the predominant paradigm in the field of real-time object detection owing to their effective balance between computational cost and detection performance.",
    vi: "Trong những năm qua, YOLO đã trở thành mô hình chủ đạo trong phát hiện đối tượng thời gian thực nhờ cân bằng hiệu quả giữa chi phí tính toán và hiệu năng phát hiện.",
    ja: "近年、YOLOは計算コストと検出性能の効果的なバランスにより、リアルタイム物体検出分野における主流のパラダイムとなっている。",
  },
  {
    en: "However, the reliance on the non-maximum suppression (NMS) for post-processing hampers the end-to-end deployment of YOLOs and adversely impacts the inference latency.",
    vi: "Tuy nhiên, việc phụ thuộc vào bước hậu xử lý NMS cản trở việc triển khai YOLO theo kiểu đầu-cuối và làm tăng độ trễ suy luận.",
    ja: "しかし、後処理を非最大値抑制（NMS）に依存していることが、YOLOのエンドツーエンド展開を妨げ、推論レイテンシに悪影響を与えている。",
  },
  {
    en: "To this end, we first present the consistent dual assignments for NMS-free training of YOLOs, which brings the competitive performance and low inference latency simultaneously.",
    vi: "Để làm được điều đó, trước tiên chúng tôi giới thiệu cơ chế gán nhãn kép nhất quán giúp huấn luyện YOLO không cần NMS, mang lại đồng thời hiệu năng cạnh tranh và độ trễ suy luận thấp.",
    ja: "そのためにまず、NMSなしでYOLOを学習するための一貫したデュアル割り当てを提示し、競争力のある性能と低い推論レイテンシを同時に実現する。",
  },
  {
    en: "The outcome of our effort is a new generation of YOLO series for real-time end-to-end object detection, dubbed YOLOv10.",
    vi: "Kết quả là một thế hệ YOLO mới cho phát hiện đối tượng đầu-cuối thời gian thực, được đặt tên là YOLOv10.",
    ja: "その成果が、リアルタイム・エンドツーエンド物体検出のための新世代YOLOシリーズ「YOLOv10」である。",
  },
  {
    en: "Compared with YOLOv9-C, YOLOv10-B has 46% less latency and 25% fewer parameters for the same performance.",
    vi: "So với YOLOv9-C, YOLOv10-B có độ trễ thấp hơn 46% và ít hơn 25% tham số với cùng mức hiệu năng.",
    ja: "YOLOv9-Cと比べ、YOLOv10-Bは同等の性能でレイテンシが46%、パラメータ数が25%少ない。",
  },
  // ===== YOLOv10 (arXiv:2405.14458) — Section 3.1 Consistent Dual Assignments (Page 4) =====
  {
    en: "In dual label assignments, the one-to-many branch provides much richer supervisory signals than one-to-one branch.",
    vi: "Trong cơ chế gán nhãn kép, nhánh một-cho-nhiều (one-to-many) cung cấp tín hiệu giám sát phong phú hơn nhiều so với nhánh một-cho-một (one-to-one).",
    ja: "デュアルラベル割り当てでは、一対多分岐は一対一分岐に比べてはるかに豊かな教師信号を提供する。",
  },
  {
    en: "Intuitively, if we can harmonize the supervision of the one-to-one head with that of one-to-many head, we can optimize the one-to-one head towards the direction of one-to-many head’s optimization.",
    vi: "Về mặt trực giác, nếu ta có thể hài hòa hóa tín hiệu giám sát của đầu một-cho-một với đầu một-cho-nhiều, ta sẽ tối ưu được đầu một-cho-một theo đúng chiều hướng tối ưu của đầu một-cho-nhiều.",
    ja: "直感的には、一対一ヘッドの教師信号を一対多ヘッドと調和させることができれば、一対一ヘッドを一対多ヘッドの最適化方向へ導くことができる。",
  },
  {
    en: "As a result, the one-to-one head can provide improved quality of samples during inference, leading to better performance.",
    vi: "Nhờ đó, đầu một-cho-một có thể tạo ra các mẫu dự đoán chất lượng cao hơn trong lúc suy luận, mang lại hiệu năng phát hiện tốt hơn.",
    ja: "その結果、推論時に一対一ヘッドがより高品質なサンプルを出力できるようになり、性能向上につながる。",
  },
  {
    en: "During training, two heads are jointly optimized with the model, allowing the backbone and neck to enjoy the rich supervision provided by the one-to-many assignment.",
    vi: "Trong khi huấn luyện, hai đầu được tối ưu đồng thời cùng mô hình, cho phép mạng xương sống (backbone) và phần cổ (neck) hưởng nguồn tín hiệu giám sát dồi dào từ phép gán một-cho-nhiều.",
    ja: "学習中は両ヘッドをモデルと同時に最適化することで、バックボーンとネックが一対多割り当てによる豊かな教師信号を活用できる。",
  },
  {
    en: "During inference, we discard the one-to-many head and utilize the one-to-one head to make predictions.",
    vi: "Trong khi suy luận, chúng tôi loại bỏ đầu một-cho-nhiều và chỉ sử dụng đầu một-cho-một để đưa ra dự đoán.",
    ja: "推論時には一対多ヘッドを破棄し、一対一ヘッドのみを用いて予測を行う。",
  },
  {
    en: "This enables YOLOs for the end-to-end deployment without incurring any additional inference cost.",
    vi: "Điều này cho phép triển khai YOLO theo dạng đầu-cuối (end-to-end) mà không phát sinh thêm bất kỳ chi phí suy luận nào.",
    ja: "これにより、追加の推論コストを一切生じさせずにYOLOのエンドツーエンド展開が可能となる。",
  },

  // ===== D-FINE (arXiv:2410.13842) — Abstract =====
  {
    en: "We introduce D-FINE, a powerful real-time object detector that achieves outstanding localization precision by redefining the bounding box regression task in DETR models.",
    vi: "Chúng tôi giới thiệu D-FINE, bộ phát hiện đối tượng thời gian thực mạnh mẽ đạt độ chính xác định vị vượt trội nhờ định nghĩa lại bài toán hồi quy khung bao trong các mô hình DETR.",
    ja: "DETRモデルにおけるバウンディングボックス回帰タスクを再定義することで優れた位置決め精度を達成する強力なリアルタイム物体検出器D-FINEを紹介する。",
  },
  {
    en: "D-FINE comprises two key components: Fine-grained Distribution Refinement (FDR) and Global Optimal Localization Self-Distillation (GO-LSD).",
    vi: "D-FINE gồm hai thành phần cốt lõi: Tinh chỉnh phân phối chi tiết (FDR) và Tự chưng cất định vị tối ưu toàn cục (GO-LSD).",
    ja: "D-FINEは、細粒度分布精緻化（FDR）と大域最適位置決め自己蒸留（GO-LSD）の2つの主要構成要素から成る。",
  },
  {
    en: "FDR transforms the regression process from predicting fixed coordinates to iteratively refining probability distributions, providing a fine-grained intermediate representation that significantly enhances localization accuracy.",
    vi: "FDR chuyển quá trình hồi quy từ dự đoán tọa độ cố định sang tinh chỉnh lặp các phân phối xác suất, cung cấp biểu diễn trung gian chi tiết giúp nâng cao rõ rệt độ chính xác định vị.",
    ja: "FDRは回帰処理を固定座標の予測から確率分布の反復的な精緻化へ変換し、位置決め精度を大幅に向上させる細粒度の中間表現を提供する。",
  },
  {
    en: "Specifically, D-FINE-L / X achieves 54.0% / 55.8% AP on the COCO dataset at 124 / 78 FPS on an NVIDIA T4 GPU.",
    vi: "Cụ thể, D-FINE-L / X đạt 54.0% / 55.8% AP trên bộ dữ liệu COCO ở tốc độ 124 / 78 FPS trên GPU NVIDIA T4.",
    ja: "具体的には、D-FINE-L／XはNVIDIA T4 GPU上で124／78 FPSにてCOCOデータセット54.0%／55.8% APを達成する。",
  },
  {
    en: "When pretrained on Objects365, D-FINE-L / X attains 57.1% / 59.3% AP, surpassing all existing real-time detectors.",
    vi: "Khi được tiền huấn luyện trên Objects365, D-FINE-L / X đạt 57.1% / 59.3% AP, vượt tất cả các bộ phát hiện thời gian thực hiện có.",
    ja: "Objects365で事前学習した場合、D-FINE-L／Xは57.1%／59.3% APに到達し、既存の全リアルタイム検出器を上回る。",
  },

  // ===== RT-DETRv2 & RT-DETRv3 — Abstract =====
  {
    en: "In this report, we present RT-DETRv2, an improved Real-Time DEtection TRansformer (RT-DETR).",
    vi: "Trong báo cáo này, chúng tôi trình bày RT-DETRv2 — phiên bản cải tiến của Real-Time DEtection TRansformer (RT-DETR).",
    ja: "本報告では、RT-DETRを改良したReal-Time DEtection TRansformer（RT-DETRv2）を提示する。",
  },
  {
    en: "To enhance practicality, we propose an optional discrete sampling operator to replace the grid_sample operator that is specific to RT-DETR compared to YOLOs.",
    vi: "Để tăng tính thực tiễn triển khai, chúng tôi đề xuất toán tử lấy mẫu rời rạc tùy chọn thay thế cho grid_sample vốn đặc thù của RT-DETR so với các mô hình YOLO.",
    ja: "実用性を高めるため、YOLO系と比べてRT-DETR固有のgrid_sample演算子を置換する任意の離散サンプリング演算子を提案する。",
  },
  {
    en: "To address these issues, we proposed a hierarchical dense positive supervision method based on RT-DETR, named RT-DETRv3.",
    vi: "Để giải quyết các vấn đề này, chúng tôi đề xuất phương pháp giám sát mẫu dương dày đặc phân cấp dựa trên RT-DETR, đặt tên là RT-DETRv3.",
    ja: "これらの課題に対処するため、RT-DETRに基づく階層的な密正例教師あり学習手法「RT-DETRv3」を提案する。",
  },
  {
    en: "RT-DETRv3-R18 achieves 48.1% AP (+1.6%/+1.4%) compared to RT-DETR-R18/RT-DETRv2-R18, while maintaining the same latency.",
    vi: "RT-DETRv3-R18 đạt 48.1% AP (+1.6%/+1.4%) so với RT-DETR-R18 và RT-DETRv2-R18 trong khi giữ nguyên độ trễ suy luận.",
    ja: "RT-DETRv3-R18は推論遅延を維持したまま、RT-DETR-R18／RT-DETRv2-R18比で+1.6%／+1.4%となる48.1% APを達成する。",
  },
  {
    en: "Furthermore, RT-DETRv3-R101 can attain an impressive 54.6% AP outperforming YOLOv10-X.",
    vi: "Hơn nữa, RT-DETRv3-R101 đạt mức ấn tượng 54.6% AP, vượt cả YOLOv10-X.",
    ja: "さらにRT-DETRv3-R101は54.6% APという高い精度を達成し、YOLOv10-Xを上回る。",
  },
  // ===== RT-DETRv3 (arXiv:2409.08475) — Section 1. Introduction (Page 1, quanh NMS) =====
  {
    en: "Object detection is an important fundamental problem in computer vision, which mainly focuses on obtaining the position and category information of objects in the image.",
    vi: "Phát hiện đối tượng là một bài toán nền tảng quan trọng trong thị giác máy tính, chủ yếu tập trung vào việc thu thập thông tin vị trí và nhãn loại của các đối tượng trong ảnh.",
    ja: "物体検出はコンピュータビジョンにおける重要な基礎課題であり、主に画像内の物体の位置情報とカテゴリ情報を取得することに焦点を当てている。",
  },
  {
    en: "Real-time object detection has higher requirements for algorithm performance, such as inference speed greater than 30 FPS.",
    vi: "Phát hiện đối tượng thời gian thực đặt ra yêu cầu cao hơn về hiệu năng thuật toán, chẳng hạn tốc độ suy luận phải lớn hơn 30 FPS.",
    ja: "リアルタイム物体検出には、推論速度30 FPS以上といった、より高いアルゴリズム性能が要求される。",
  },
  {
    en: "It has enormous value in practical applications such as autonomous driving, video surveillance, and object tracking.",
    vi: "Bài toán này mang lại giá trị to lớn trong nhiều ứng dụng thực tế như xe tự lái, giám sát video và theo dõi đối tượng.",
    ja: "自動運転、映像監視、物体追跡などの実用アプリケーションにおいて極めて大きな価値を持つ。",
  },
  {
    en: "In recent years, real-time object detections have garnered significant attention from both researchers and industry professionals due to its efficient inference speed and superior detection accuracy.",
    vi: "Trong những năm gần đây, phát hiện đối tượng thời gian thực đã thu hút sự chú ý lớn từ cả giới nghiên cứu lẫn chuyên gia công nghiệp nhờ tốc độ suy luận hiệu quả và độ chính xác phát hiện vượt trội.",
    ja: "近年、リアルタイム物体検出は、効率的な推論速度と優れた検出精度により、研究者および産業界の双方から大きな注目を集めている。",
  },
  {
    en: "Among these, the most popular are single-stage real-time object detectors based on CNNs, such as the YOLO series ( [1, 11–13, 22, 24, 26]).",
    vi: "Trong số đó, phổ biến nhất là các bộ phát hiện đối tượng thời gian thực một giai đoạn dựa trên CNN, chẳng hạn như dòng mô hình YOLO ([1, 11–13, 22, 24, 26]).",
    ja: "その中でも最も人気が高いのは、YOLOシリーズ（[1, 11–13, 22, 24, 26]）などのCNNベースのワンステージ・リアルタイム物体検出器である。",
  },
  {
    en: "They all adopted a one-to-many label assignment strategy, designed an efficient inference framework, and used non-maximum suppression (NMS) to filter redundant prediction results.",
    vi: "Tất cả đều áp dụng chiến lược gán nhãn một-cho-nhiều (one-to-many), thiết kế khung suy luận hiệu quả và sử dụng thuật toán loại bỏ phi cực đại (NMS) để lọc bỏ các kết quả dự đoán dư thừa (khung bao trùng lặp).",
    ja: "これらはいずれも一対多（one-to-many）のラベル割り当て戦略を採用し、効率的な推論フレームワークを設計するとともに、非最大値抑制（NMS）を用いて冗長な予測結果（重複する枠）をフィルタリングしている。",
  },
  {
    en: "Although this strategy introduced additional latency, they achieved a trade-off between accuracy and speed.",
    vi: "Mặc dù chiến lược này làm phát sinh thêm độ trễ phụ (additional latency), chúng vẫn đạt được sự cân bằng (trade-off) hợp lý giữa độ chính xác và tốc độ.",
    ja: "この戦略は追加のレイテンシ（推論遅延）を引き起こしたものの、精度と速度のトレードオフ（両立）を実現している。",
  },

  // ===== FPN, SNIP, EfficientDet, TridentNet — Abstract =====
  {
    en: "Feature pyramids are a basic component in recognition systems for detecting objects at different scales.",
    vi: "Kim tự tháp đặc trưng là thành phần cơ bản trong các hệ thống nhận dạng để phát hiện vật thể ở nhiều kích thước khác nhau.",
    ja: "特徴ピラミッドは、さまざまなスケールの物体を検出する認識システムの基本的な構成要素である。",
  },
  {
    en: "In this paper, we exploit the inherent multi-scale, pyramidal hierarchy of deep convolutional networks to construct feature pyramids with marginal extra cost.",
    vi: "Trong bài báo này, chúng tôi khai thác cấu trúc phân tầng kim tự tháp đa tỉ lệ vốn có của mạng tích chập sâu để xây dựng kim tự tháp đặc trưng với chi phí phát sinh rất nhỏ.",
    ja: "本論文では、深層畳み込みネットワークが本来持つマルチスケールなピラミッド階層を活用し、わずかな追加コストで特徴ピラミッドを構築する。",
  },
  {
    en: "This architecture, called a Feature Pyramid Network (FPN), shows significant improvement as a generic feature extractor in several applications.",
    vi: "Kiến trúc này, gọi là Mạng Kim tự tháp Đặc trưng (FPN), cho thấy cải thiện đáng kể khi dùng làm bộ trích xuất đặc trưng tổng quát trong nhiều ứng dụng.",
    ja: "Feature Pyramid Network（FPN）と呼ばれるこのアーキテクチャは、汎用的な特徴抽出器として複数の応用で大幅な改善を示す。",
  },
  {
    en: "In particular, with single model and single-scale, our EfficientDet-D7 achieves state-of-the-art 55.1 AP on COCO test-dev with 77M parameters and 410B FLOPs, being 4x - 9x smaller and using 13x - 42x fewer FLOPs than previous detectors.",
    vi: "Cụ thể, chỉ với một mô hình đơn và một tỉ lệ ảnh, EfficientDet-D7 đạt kỷ lục 55.1 AP trên COCO test-dev với 77M tham số và 410B FLOPs — nhỏ hơn 4–9 lần và ít phép tính hơn 13–42 lần so với các bộ phát hiện trước.",
    ja: "特に単一モデル・単一スケールで、EfficientDet-D7は77Mパラメータ・410B FLOPsにてCOCO test-devで最先端の55.1 APを達成し、従来の検出器より4〜9倍小さくFLOPsも13〜42倍少ない。",
  },
  {
    en: "First, we propose a weighted bi-directional feature pyramid network (BiFPN), which allows easy and fast multiscale feature fusion;",
    vi: "Đầu tiên, chúng tôi đề xuất mạng kim tự tháp đặc trưng hai chiều có trọng số (BiFPN), cho phép hợp nhất đặc trưng đa tỉ lệ dễ dàng và nhanh chóng;",
    ja: "第一に、簡単かつ高速なマルチスケール特徴融合を可能にする重み付き双方向特徴ピラミッドネットワーク（BiFPN）を提案する。",
  },
  {
    en: "Since small and large objects are difficult to recognize at smaller and larger scales respectively, we present a novel training scheme called Scale Normalization for Image Pyramids (SNIP) which selectively back-propagates the gradients of object instances of different sizes as a function of the image scale.",
    vi: "Vì vật thể nhỏ khó nhận diện ở tỉ lệ ảnh thu nhỏ và vật thể lớn khó nhận diện ở tỉ lệ ảnh phóng lớn, chúng tôi đề xuất chiến lược huấn luyện chuẩn hóa tỉ lệ cho kim tự tháp ảnh (SNIP) giúp lan truyền ngược chọn lọc gradient theo kích thước đối tượng tương ứng với tỉ lệ ảnh.",
    ja: "小物体は小さいスケールで、大物体は大きいスケールで認識しにくいため、画像スケールに応じて異なるサイズの物体インスタンスの勾配を選択的に逆伝播させる学習手法SNIPを提案する。",
  },
  {
    en: "On the COCO dataset, our TridentNet with ResNet-101 backbone achieves state-of-the-art single-model results of 48.4 mAP.",
    vi: "Trên bộ dữ liệu COCO, TridentNet với backbone ResNet-101 đạt kết quả đơn mô hình hàng đầu 48.4 mAP.",
    ja: "COCOデータセットにおいて、ResNet-101バックボーンのTridentNetは単一モデルとして最先端の48.4 mAPを達成した。",
  },

  // ===== DETR, Deformable DETR, DAB-DETR, DINO — Abstract =====
  {
    en: "We present a new method that views object detection as a direct set prediction problem.",
    vi: "Chúng tôi trình bày một phương pháp mới xem bài toán phát hiện đối tượng như bài toán dự đoán trực tiếp một tập hợp.",
    ja: "物体検出を直接的な集合予測問題として捉える新しい手法を提示する。",
  },
  {
    en: "Our approach streamlines the detection pipeline, effectively removing the need for many hand-designed components like a non-maximum suppression procedure or anchor generation that explicitly encode our prior knowledge about the task.",
    vi: "Cách tiếp cận của chúng tôi tinh giản quy trình phát hiện, loại bỏ hiệu quả nhiều thành phần thiết kế thủ công như bước hậu xử lý NMS hay sinh khung neo (anchor).",
    ja: "本手法は検出パイプラインを簡素化し、NMS処理やアンカー生成といった多くの人手設計コンポーネントを効果的に排除する。",
  },
  {
    en: "DINO improves over previous DETR-like models in performance and efficiency by using a contrastive way for denoising training, a mixed query selection method for anchor initialization, and a look forward twice scheme for box prediction.",
    vi: "DINO vượt các mô hình DETR trước đó về cả hiệu năng lẫn hiệu quả nhờ huấn luyện khử nhiễu đối nghịch (CDN), chọn truy vấn hỗn hợp để khởi tạo khung neo và cơ chế dự đoán khung nhìn-tới-hai-lần (look forward twice).",
    ja: "DINOは対照的デノイジング学習、アンカー初期化のための混合クエリ選択、枠予測のLook-Forward-Twice方式により、従来のDETR系モデルを性能・効率の両面で上回る。",
  },
  {
    en: "DINO achieves 49.4AP in 12 epochs and 51.3AP in 24 epochs on COCO with a ResNet-50 backbone and multi-scale features, yielding a significant improvement of +6.0AP and +2.7AP, respectively, compared to DN-DETR, the previous best DETR-like model.",
    vi: "DINO đạt 49.4 AP sau 12 epoch và 51.3 AP sau 24 epoch trên COCO với backbone ResNet-50 và đặc trưng đa tỉ lệ, cải thiện vượt trội lần lượt +6.0 AP và +2.7 AP so với mô hình DETR tốt nhất trước đó là DN-DETR.",
    ja: "DINOはResNet-50バックボーンとマルチスケール特徴によりCOCOで12エポック49.4 AP・24エポック51.3 APを達成し、従来最良のDN-DETR比でそれぞれ+6.0 AP・+2.7 APの大幅改善を示す。",
  },

  // ===== Pest-RTDetr (Ecological Informatics 2025) — Introduction =====
  {
    en: "In agricultural production management, insect pests are responsible for approximately 20 % of global crop losses each year (Mateos Fernandez et al., 2022).",
    vi: "Trong quản lý sản xuất nông nghiệp, sâu hại gây ra khoảng 20% tổn thất mùa màng toàn cầu mỗi năm (Mateos Fernandez và cộng sự, 2022).",
    ja: "農業生産管理において、害虫は毎年世界の作物損失の約20%の原因となっている（Mateos Fernandez et al., 2022）。",
  },
  {
    en: "Detecting insect pests is a highly challenging task in agricultural image processing (Suto, 2021).",
    vi: "Phát hiện sâu hại là một nhiệm vụ rất khó trong xử lý ảnh nông nghiệp (Suto, 2021).",
    ja: "害虫の検出は、農業画像処理において非常に難しい課題である（Suto, 2021）。",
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

  // ===== IP102 (CVPR 2019) — Abstract =====
  {
    en: "Insect pests are one of the main factors affecting agricultural product yield.",
    vi: "Sâu hại là một trong những yếu tố chính ảnh hưởng đến năng suất nông sản.",
    ja: "害虫は農作物の収量に影響を与える主要因の一つである。",
  },
  {
    en: "To bridge this gap, we establish IP102, a large-scale benchmark dataset for insect pest recognition containing 75,222 images categorized into 102 distinct pest classes across 8 major crop superclasses.",
    vi: "Để lấp đầy khoảng trống này, chúng tôi xây dựng IP102 — bộ dữ liệu chuẩn quy mô lớn cho nhận diện sâu hại gồm 75,222 ảnh phân vào 102 loài sâu bệnh thuộc 8 siêu lớp cây trồng chính.",
    ja: "このギャップを埋めるため、主要8作物スーパークラスにまたがる102種の害虫クラスに分類された75,222枚から成る大規模ベンチマークデータセットIP102を構築した。",
  },
];

/**
 * Chuẩn hóa mạnh để khớp chữ trích từ PDF (ligature, dấu gạch nối ngắt dòng, dấu trọng âm tách rời).
 */
export function normalizeForMatch(text: string): string {
  return text
    .replace(/\u00ad/g, "")
    .replace(/ﬁ/g, "fi")
    .replace(/ﬂ/g, "fl")
    .replace(/ﬀ/g, "ff")
    .replace(/ﬃ/g, "ffi")
    .replace(/ﬄ/g, "ffl")
    .replace(/´\s*([a-zA-Z])/g, "$1")
    .replace(/([A-Za-z])-\s+([a-z])/g, "$1$2")
    .replace(/\$|\{|\}|\\textbf|\\texttt|\\url/g, "")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, " ")
    .replace(/[^a-zA-Z0-9%\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}
