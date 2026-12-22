/**
 * Dữ liệu học thuật biên soạn kỹ cho toàn bộ 19 bài báo FULL PDF trong 3 chủ đề nghiên cứu:
 * - Tóm tắt cốt lõi 2–3 câu (VI/JA) cho Hover Preview Card (gọn, không cần cuộn).
 * - Tối đa 3 điểm nổi bật / kết quả thực nghiệm (VI/JA) có số liệu thật từ bài báo.
 * - Giải thích ngữ cảnh chuyên sâu theo bài báo / từ khóa kỹ thuật.
 */

export interface PaperInsight {
  id: string;
  pages: number;
  summaryVi: string;
  summaryJa: string;
  highlightsVi: string[];
  highlightsJa: string[];
  contextNoteVi: string;
  contextNoteJa: string;
}

export const PAPER_INSIGHTS: Record<string, PaperInsight> = {
  "paper-pest-rtdetr-2025": {
    id: "paper-pest-rtdetr-2025",
    pages: 12,
    summaryVi:
      "Cải tiến kiến trúc RT-DETR riêng cho bài toán nhận diện sâu hại đa loài ngoài đồng ruộng (tập IP102 & P15), xử lý đồng thời mất cân bằng dữ liệu đuôi dài, vật thể nhỏ và che khuất lá.",
    summaryJa:
      "圃場の多種害虫検出（IP102・P15）に特化してRT-DETRを改良し、ロングテール不均衡・微小物体・葉の遮蔽を同時に解決した研究。",
    highlightsVi: [
      "68.40% mAP50 ở tốc độ 80 FPS trên IP102",
      "DAS-ResNet50 chú ý biến dạng (+2.50% mAP) + hợp nhất CF (+3.21%)",
      "Focal Loss & MPDIoU giúp giảm sai lệch khi côn trùng chồng lấn",
    ],
    highlightsJa: [
      "IP102で68.40% mAP50・80 FPSを達成",
      "DAS-ResNet50（+2.50%）とCF融合（+3.21%）を統合",
      "Focal LossとMPDIoUで密集重なりの位置ズレを抑制",
    ],
    contextNoteVi:
      "Bài báo này là điểm giao thoa trực tiếp giữa RT-DETR và dữ liệu nông nghiệp thực địa (IP102). Khi đọc, hãy chú ý cách tác giả thay thế từng khối (backbone DAS-ResNet50, fusion CF dùng Bottleneck, hàm mất mát MPDIoU) và chứng minh bằng bảng ablation.",
    contextNoteJa:
      "RT-DETRと実農地データ（IP102）を直接結び付けた論文です。DAS-ResNet50、CF融合、MPDIoUといった各改善モジュールとアブレーション実験の対応に注目して読むと理解が深まります。",
  },
  "paper-ip102-cvpr-2019": {
    id: "paper-ip102-cvpr-2019",
    pages: 10,
    summaryVi:
      "Công trình đặt nền móng cho bộ dữ liệu chuẩn IP102 gồm 75,222 ảnh và 102 loài sâu hại thuộc 8 nhóm cây trồng, phơi bày thách thức phân bố đuôi dài và khác biệt rất nhỏ giữa các loài.",
    summaryJa:
      "主要8作物・102害虫種・75,222枚から成る標準ベンチマークIP102を構築し、ロングテール分布や種間類似性の課題を定量化した基盤論文。",
    highlightsVi: [
      "75,222 ảnh phân loại · ~19,000 ảnh gán khung bao (bounding box)",
      "Hệ phả hệ 2 tầng: 8 siêu lớp cây trồng → 102 loài sâu hại",
      "Baseline Faster R-CNN đạt 54.7% AP50, cao hơn SSD & YOLOv3",
    ],
    highlightsJa: [
      "分類75,222枚・物体検出枠付き約19,000枚",
      "8作物スーパークラス→102害虫種の2階層分類体系",
      "Faster R-CNNが54.7% AP50でSSD・YOLOv3を凌駕",
    ],
    contextNoteVi:
      "Mọi nghiên cứu phát hiện sâu hại hiện đại đều lấy IP102 làm thước đo so sánh (benchmark). Điểm mấu chốt cần nắm là phân bố dữ liệu mất cân bằng cực mạnh (nhiều loài chỉ có vài chục ảnh) và hình thái sâu thay đổi mạnh giữa ấu trùng – trưởng thành.",
    contextNoteJa:
      "現代の害虫検出研究のほぼすべてがIP102を評価基準にしています。極端なクラス不均衡と発育段階による形態変化がこの分野の核心課題であることを押さえましょう。",
  },
  "paper-rtdetr-cvpr-2023": {
    id: "paper-rtdetr-cvpr-2023",
    pages: 10,
    summaryVi:
      "RT-DETR (CVPR 2024): Transformer phát hiện thời gian thực đầu tiên vượt YOLO mà không cần hậu xử lý NMS nhờ Hybrid Encoder và chọn truy vấn tối thiểu bất định.",
    summaryJa:
      "RT-DETR（CVPR 2024）：ハイブリッドエンコーダと不確実性最小クエリ選択により、NMSなしでYOLOを凌駕した初のリアルタイム検出Transformer。",
    highlightsVi: [
      "53.0% AP ở 114 FPS trên GPU T4 (RT-DETR-L, không cần NMS)",
      "Tách tương tác nội tầng (AIFI) & hợp nhất xuyên tầng (CCFF)",
      "Điều chỉnh tốc độ linh hoạt theo số lớp decoder không cần train lại",
    ],
    highlightsJa: [
      "T4 GPUで53.0% AP・114 FPS（NMS不要）",
      "スケール内相互作用（AIFI）とスケール間融合（CCFF）を分離",
      "再学習なしでデコーダ層数を変え速度を調整可能",
    ],
    contextNoteVi:
      "Đây là bài báo bản lề nối giữa nhánh YOLO và DETR. Tác giả chứng minh nút thắt độ trễ của YOLO đến từ NMS khi ảnh đông vật thể, đồng thời giải quyết điểm yếu tốc độ của DETR bằng Hybrid Encoder.",
    contextNoteJa:
      "YOLOとDETRの橋渡しとなる重要論文です。密集場面におけるNMSの遅延変動を定量化し、ハイブリッドエンコーダでDETRの高速化を実現しています。",
  },
  "arxiv-2004.10934": {
    id: "arxiv-2004.10934",
    pages: 17,
    summaryVi:
      "YOLOv4 hệ thống hóa hàng loạt kỹ thuật cải tiến CNN thành Bag of Freebies (chỉ tăng chi phí lúc train) và Bag of Specials (tăng nhẹ suy luận nhưng nâng rõ AP), huấn luyện gọn trên 1 GPU.",
    summaryJa:
      "CNN精度向上技術をBag of Freebies（学習時のみ）とBag of Specials（推論負荷小）に体系化し、単一GPUで学習可能なYOLOv4を提案。",
    highlightsVi: [
      "43.5% AP (65.7% AP50) trên MS COCO ở ~65 FPS (Tesla V100)",
      "Phổ cập Mosaic augmentation, CSPDarknet53, PANet, CIoU loss",
      "Khảo sát ablation chi tiết từng kỹ thuật trên cả phân loại lẫn phát hiện",
    ],
    highlightsJa: [
      "MS COCOで43.5% AP（65.7% AP50）・約65 FPS（V100）",
      "Mosaic拡張・CSPDarknet53・PANet・CIoU損失を定着",
      "分類・検出双方で詳細なアブレーション検証を実施",
    ],
    contextNoteVi:
      "YOLOv4 định hình khung phân loại kỹ thuật (BoF vs. BoS) mà cả YOLOv7, YOLOv9, RT-DETRv2 đều kế thừa. Nếu mới đọc họ YOLO, nên nắm chắc khái niệm Mosaic, CSP và PANet từ bài này.",
    contextNoteJa:
      "BoFとBoSの分類枠組みはYOLOv7やRT-DETRv2にも受け継がれています。Mosaic拡張・CSP・PANetの基礎を理解する出発点として最適です。",
  },
  "arxiv-2207.02696": {
    id: "arxiv-2207.02696",
    pages: 15,
    summaryVi:
      "YOLOv7 cải tiến cả kiến trúc lẫn quy trình huấn luyện bằng mạng E-ELAN (mở rộng–trộn–gộp nhánh không phá đường gradient), tái tham số hóa có kế hoạch và nhãn mềm phụ trợ.",
    summaryJa:
      "勾配経路を壊さないE-ELAN、計画的再パラメータ化、補助ヘッドによる動的ラベル割り当てを組み合わせ、5〜160 FPS全域で首位を獲得したYOLOv7。",
    highlightsVi: [
      "56.8% AP cao nhất nhóm real-time ≥ 30 FPS trên GPU V100",
      "Đề xuất E-ELAN (expand, shuffle, merge cardinality) giữ ổn định gradient",
      "Huấn luyện trực tiếp từ đầu trên MS COCO không cần pre-train ngoài",
    ],
    highlightsJa: [
      "V100で30 FPS以上のリアルタイム検出器最高の56.8% AP",
      "勾配経路を保つE-ELAN（拡張・シャッフル・統合）を提案",
      "外部事前学習なし・MS COCOのみでゼロから学習",
    ],
    contextNoteVi:
      "Điểm đột phá của YOLOv7 là tối ưu *chi phí huấn luyện* (trainable bag-of-freebies) mà không làm chậm tốc độ suy luận. Ở Mục 3.1, tác giả đối chiếu chi phí truy cập bộ nhớ (Ma et al.) và activation (Dollár et al.) trước khi đề xuất E-ELAN.",
    contextNoteJa:
      "推論速度を落とさず学習過程を最適化するTrainable Bag-of-Freebiesが核心です。3.1節ではメモリアクセス負荷や活性化要素数の分析を踏まえE-ELANを導入しています。",
  },
  "arxiv-2402.13616": {
    id: "arxiv-2402.13616",
    pages: 18,
    summaryVi:
      "YOLOv9 giải quyết hiện tượng mất thông tin qua mạng sâu (information bottleneck) bằng Programmable Gradient Information (PGI) kết hợp kiến trúc nhẹ GELAN.",
    summaryJa:
      "深いネットワークでの情報ボトルネック問題をPGI（プログラム可能な勾配情報）と軽量設計GELANで解決したYOLOv9。",
    highlightsVi: [
      "Giảm 49% tham số & 43% FLOPs so với YOLOv8-X nhưng vẫn tăng +0.6% AP",
      "Nhánh phụ PGI cung cấp gradient tin cậy chỉ dùng lúc huấn luyện",
      "GELAN tối ưu tận dụng tham số, chạy tốt trên cả phần cứng phổ thông",
    ],
    highlightsJa: [
      "YOLOv8-X比でパラメータ49%・FLOPs43%削減しつつ+0.6% AP",
      "学習時のみ稼働するPGI補助分岐で信頼できる勾配を確保",
      "GELANにより高いパラメータ効率を実現",
    ],
    contextNoteVi:
      "Đọc YOLOv9 giúp bạn hiểu vì sao mạng nơ-ron càng sâu không phải lúc nào càng giữ được chi tiết vật thể nhỏ — và cách PGI bảo toàn tín hiệu gốc khi lan truyền ngược.",
    contextNoteJa:
      "深層化に伴う特徴情報損失（情報ボトルネック）の理論分析と、逆伝播時に正確な勾配を供給するPGIの発想が読みどころです。",
  },
  "arxiv-2405.14458": {
    id: "arxiv-2405.14458",
    pages: 21,
    summaryVi:
      "YOLOv10 là thế hệ YOLO đầu tiên loại bỏ hoàn toàn hậu xử lý NMS bằng cơ chế gán nhãn kép nhất quán (consistent dual assignments), kết hợp thiết kế tối ưu toàn diện tốc độ–độ chính xác.",
    summaryJa:
      "一貫したデュアル割り当てによりYOLO系として初めてNMS後処理を完全排除し、推論遅延を大幅に削減したYOLOv10。",
    highlightsVi: [
      "YOLOv10-B nhanh hơn YOLOv9-C 46% độ trễ & ít hơn 25% tham số",
      "YOLOv10-S nhanh hơn RT-DETR-R18 1.8× ở cùng mức AP trên COCO",
      "Kết hợp one-to-many (lúc train) & one-to-one (lúc suy luận, không NMS)",
    ],
    highlightsJa: [
      "YOLOv10-BはYOLOv9-Cと同性能で遅延46%・パラメータ25%削減",
      "YOLOv10-Sは同等APでRT-DETR-R18比1.8倍高速",
      "学習時は1対多、推論時は1対1割り当てでNMSを不要化",
    ],
    contextNoteVi:
      "YOLOv10 phản đòn trực tiếp luận điểm của RT-DETR (rằng YOLO bị chậm vì NMS). Cặp bài YOLOv10 ↔ RT-DETR là trọng tâm khi so sánh hai trường phái CNN một giai đoạn và Transformer.",
    contextNoteJa:
      "RT-DETRの「YOLOはNMSが弱点」という指摘への直接的な回答となった論文です。CNN系とTransformer系の比較軸として必読です。",
  },
  "arxiv-2304.08069": {
    id: "arxiv-2304.08069",
    pages: 14,
    summaryVi:
      "Bản arXiv v3 đầy đủ (gồm phụ lục) của RT-DETR: đề xuất Hybrid Encoder và Uncertainty-minimal Query Selection giúp Transformer chạy thời gian thực đầu-cuối, vượt YOLO không cần NMS.",
    summaryJa:
      "RT-DETRの完全版arXiv論文（付録含む）。ハイブリッドエンコーダと不確実性最小クエリ選択でNMS不要のリアルタイム検出を実現。",
    highlightsVi: [
      "RT-DETR-R50 đạt 53.1% AP / 108 FPS; R101 đạt 54.3% AP / 74 FPS (T4)",
      "Vượt DINO-R50 +2.2% AP và nhanh hơn khoảng 21× về FPS",
      "Pre-train Objects365 nâng lên 55.3% / 56.2% AP",
    ],
    highlightsJa: [
      "R50で53.1% AP・108 FPS、R101で54.3% AP・74 FPS（T4）",
      "DINO-R50を精度+2.2% AP・速度約21倍で上回る",
      "Objects365事前学習で55.3%／56.2% APへ到達",
    ],
    contextNoteVi:
      "Ở bản arXiv v3 (14 trang), phần phụ lục cung cấp đầy đủ bảng so sánh với cả bản L/X và S/M của YOLO cũng như phân tích chi tiết độ nhạy ngưỡng NMS.",
    contextNoteJa:
      "14ページ版の付録には、YOLO各サイズとの網羅比較やNMS閾値感度分析の実験データが詳述されています。",
  },
  "arxiv-2407.17140": {
    id: "arxiv-2407.17140",
    pages: 4,
    summaryVi:
      "RT-DETRv2 bổ sung bộ cải tiến thực dụng (Bag-of-Freebies) cho RT-DETR: lấy mẫu đa tỉ lệ chọn lọc, toán tử discrete sampling dễ triển khai phần cứng và data augmentation động.",
    summaryJa:
      "RT-DETRに選択的マルチスケールサンプリング・離散サンプリング・動的データ拡張を加え、実用性と精度を高めたRT-DETRv2。",
    highlightsVi: [
      "Thay grid_sample bằng discrete sampling → dễ deploy TensorRT/edge",
      "Số điểm sampling khác nhau cho từng tỉ lệ đặc trưng trong decoder",
      "Tăng AP trên mọi kích cỡ mô hình mà không giảm tốc độ suy luận",
    ],
    highlightsJa: [
      "grid_sampleを離散サンプリングへ置換しエッジ展開の制約を解消",
      "スケールごとに異なるサンプリング点数を設定",
      "推論速度を維持したまま全モデル規模でAP向上",
    ],
    contextNoteVi:
      "Bản báo cáo kỹ thuật ngắn (4 trang) tập trung vào tính thực tiễn khi triển khai công nghiệp — đặc biệt quan trọng nếu bạn chạy mô hình trên camera/Jetson.",
    contextNoteJa:
      "4ページの技術報告ながら、実機展開（TensorRT・エッジ端末）の制約解消に直結する工夫が凝縮されています。",
  },
  "arxiv-2409.08475": {
    id: "arxiv-2409.08475",
    pages: 9,
    summaryVi:
      "RT-DETRv3 khắc phục việc ghép cặp Hungarian quá thưa khi huấn luyện bằng giám sát dương dày đặc phân cấp (nhánh phụ CNN + nhiễu self-attention), chỉ dùng lúc train.",
    summaryJa:
      "ハンガリアン法の疎な教師信号という課題を、学習時限定の補助CNN分岐と自己アテンション摂動による階層的密教師で解決したRT-DETRv3。",
    highlightsVi: [
      "RT-DETRv3-R18 đạt 48.1% AP (+1.6% so với RT-DETR-R18, cùng latency)",
      "RT-DETRv3-R101 đạt 54.6% AP, vượt YOLOv10-X",
      "Toàn bộ module phụ chỉ bật khi train → 0 chi phí phát sinh lúc suy luận",
    ],
    highlightsJa: [
      "R18で48.1% AP（RT-DETR比+1.6%、遅延同一）",
      "R101で54.6% APを達成しYOLOv10-Xを凌駕",
      "追加モジュールはすべて学習時限定で推論コスト増ゼロ",
    ],
    contextNoteVi:
      "Ý tưởng cốt lõi: DETR gán nhãn 1-1 nên ít tín hiệu dương mỗi ảnh hơn YOLO (1-nhiều). RT-DETRv3 mượn lại giám sát dày đặc của CNN trong lúc train rồi tháo bỏ khi inference.",
    contextNoteJa:
      "1対1マッチングゆえの正例不足を、CNN由来の密な補助教師で補う発想はYOLOv10のデュアル割り当てと対比すると理解しやすいです。",
  },
  "arxiv-2410.13842": {
    id: "arxiv-2410.13842",
    pages: 18,
    summaryVi:
      "D-FINE định nghĩa lại hồi quy khung bao trong DETR thành tinh chỉnh phân phối xác suất chi tiết (FDR) kết hợp tự chưng cất GO-LSD, lập kỷ lục mới ở nhóm thời gian thực.",
    summaryJa:
      "DETRの枠回帰を細粒度分布の精緻化（FDR）として再定義し、自己蒸留GO-LSDを組み合わせてリアルタイム最高精度を更新したD-FINE。",
    highlightsVi: [
      "D-FINE-L/X: 54.0% / 55.8% AP ở 124 / 78 FPS trên GPU NVIDIA T4",
      "Pre-train Objects365 đạt 57.1% / 59.3% AP — vượt mọi detector real-time",
      "Áp dụng được cho nhiều dòng DETR khác (+tới 5.3% AP, ít tham số)",
    ],
    highlightsJa: [
      "T4上でL/Xが54.0%／55.8% AP・124／78 FPS",
      "Objects365事前学習で57.1%／59.3% APの首位性能",
      "他のDETR系にも適用でき最大+5.3% AP向上",
    ],
    contextNoteVi:
      "Thay vì dự đoán cứng 4 số (x, y, w, h) vốn nhạy với nhiễu biên, D-FINE tối ưu phân phối xác suất vị trí 4 cạnh rồi tự chưng cất ngược xuống các lớp decoder nông hơn.",
    contextNoteJa:
      "境界が曖昧な物体でも固定座標ではなく確率分布として逐次補正する点が革新ポイントです。",
  },
  "arxiv-2005.12872": {
    id: "arxiv-2005.12872",
    pages: 26,
    summaryVi:
      "DETR gốc (ECCV 2020) — bài báo mở ra kỷ nguyên phát hiện đối tượng đầu-cuối bằng Transformer + ghép cặp Hungarian, loại bỏ hoàn toàn anchor và hậu xử lý NMS.",
    summaryJa:
      "物体検出をTransformer＋ハンガリアン法による集合予測として定式化し、アンカーとNMSを撤廃したDETR原論文。",
    highlightsVi: [
      "Đơn giản hóa pipeline: CNN backbone → Transformer → bipartite loss",
      "Loại bỏ anchor thủ công & NMS nhưng vẫn đạt AP ngang Faster R-CNN",
      "Hạn chế được các bài sau khắc phục: hội tụ chậm (500 epoch) & yếu vật nhỏ",
    ],
    highlightsJa: [
      "CNN特徴→Transformer→二部マッチングの単純な構成",
      "アンカー・NMS不要でFaster R-CNN同等のAPを達成",
      "収束の遅さ（500エポック）と小物体性能が後続研究の課題に",
    ],
    contextNoteVi:
      "Đọc DETR gốc để hiểu bản chất `object queries`, `bipartite matching` (Hungarian loss) và vì sao mọi biến thể Deformable DETR → DAB-DETR → DINO → RT-DETR đều ra đời.",
    contextNoteJa:
      "Object Queriesと二部マッチングの仕組みを押さえることで、後続のDETR系進化全体が一本の線でつながります。",
  },
  "arxiv-2010.04159": {
    id: "arxiv-2010.04159",
    pages: 16,
    summaryVi:
      "Deformable DETR thay attention toàn cục bằng attention biến dạng chỉ nhìn vài điểm quanh vị trí tham chiếu — hội tụ nhanh gấp 10× và xử lý tốt hơn hẳn vật thể nhỏ.",
    summaryJa:
      "参照点周囲の少数点のみを参照する変形アテンションを導入し、DETR比10倍の高速収束と小物体精度改善を達成。",
    highlightsVi: [
      "Giảm 10× số epoch huấn luyện so với DETR gốc (50 so với 500 epoch)",
      "Dùng được đặc trưng đa tỉ lệ mà không bùng nổ chi phí O(N²)",
      "Tăng mạnh độ chính xác AP_S trên các vật thể kích thước nhỏ",
    ],
    highlightsJa: [
      "DETRの1/10のエポック数（50エポック）で収束",
      "計算爆発を起こさずマルチスケール特徴を利用可能",
      "特に小物体（AP_S）の検出精度が大幅に向上",
    ],
    contextNoteVi:
      "Đây là nền tảng trực tiếp cho ảnh drone/UAV độ phân giải cao và sâu hại siêu nhỏ, vì dense self-attention gốc trên ảnh lớn quá nặng để tính toán.",
    contextNoteJa:
      "高解像度UAV画像や微小害虫の検出では必須となる疎アテンションの基盤技術です。",
  },
  "arxiv-2201.12329": {
    id: "arxiv-2201.12329",
    pages: 19,
    summaryVi:
      "DAB-DETR làm rõ ý nghĩa hình học của object queries bằng cách biểu diễn chúng trực tiếp dưới dạng khung neo động 4D (x, y, w, h) và cập nhật qua từng lớp decoder.",
    summaryJa:
      "Object Queryを4次元動的アンカーボックス（x, y, w, h）として明示表現し、デコーダ層ごとに更新するDAB-DETR。",
    highlightsVi: [
      "45.7% AP với ResNet50-DC5 chỉ trong 50 epoch trên COCO",
      "Khung neo 4D giúp cross-attention tập trung đúng kích thước vật thể",
      "Mở đường trực tiếp cho cơ chế khử nhiễu (DN-DETR & DINO)",
    ],
    highlightsJa: [
      "ResNet50-DC5・50エポックで45.7% APを達成",
      "4Dアンカーで物体サイズに応じた空間注意を誘導",
      "DN-DETRやDINOのデノイジング学習へ直結",
    ],
    contextNoteVi:
      "Trong ảnh drone đông đúc, truy vấn 4D (vị trí + kích thước) giúp mạng tránh gom nhầm đặc trưng nền xung quanh vật thể nhỏ.",
    contextNoteJa:
      "密集した小物体場面で、幅・高さを含む4Dクエリが背景ノイズの混入を防ぎます。",
  },
  "arxiv-2203.03605": {
    id: "arxiv-2203.03605",
    pages: 23,
    summaryVi:
      "DINO kết hợp huấn luyện khử nhiễu đối nghịch (CDN), chọn truy vấn hỗn hợp và dự đoán look-forward-twice, lần đầu đưa DETR lên đỉnh bảng xếp hạng COCO.",
    summaryJa:
      "対照的デノイジング学習（CDN）・混合クエリ選択・Look-Forward-Twiceを統合し、DETR系初のCOCO首位を達成したDINO。",
    highlightsVi: [
      "49.4% AP sau 12 epoch & 51.3% AP sau 24 epoch (ResNet-50, +6.0 AP)",
      "Đạt 63.2% AP trên COCO val2017 (Swin-L + Objects365)",
      "Hội tụ cực nhanh, ổn định cả khi vật thể xếp dày đặc",
    ],
    highlightsJa: [
      "R50で12エポック49.4%・24エポック51.3% AP（DN-DETR比+6.0）",
      "Swin-L＋Objects365でCOCO val2017 63.2% AP",
      "高密度配置でも安定して高速収束",
    ],
    contextNoteVi:
      "DINO là chuẩn mực độ chính xác cho nhánh DETR (không real-time), thường dùng làm mốc trần (upper bound) khi đánh giá mô hình nhanh như RT-DETR.",
    contextNoteJa:
      "DETR系の精度ベンチマーク基準であり、RT-DETRなどの高速モデルを比較する上限指標としてよく引用されます。",
  },
  "arxiv-1612.03144": {
    id: "arxiv-1612.03144",
    pages: 10,
    summaryVi:
      "FPN (CVPR 2017) khai thác cấu trúc kim tự tháp vốn có của CNN bằng đường top-down và kết nối ngang, trở thành thành phần chuẩn để phát hiện vật thể đa tỉ lệ.",
    summaryJa:
      "CNN本来のピラミッド階層をトップダウン経路と横方向接続で統合し、マルチスケール検出の標準部品となったFPN。",
    highlightsVi: [
      "Trích xuất đặc trưng giàu ngữ nghĩa ở cả tầng phân giải cao (vật nhỏ)",
      "Tăng mạnh recall và AP_S với chi phí tính toán phát sinh rất nhỏ",
      "Là tiền thân trực tiếp của PANet (YOLO), BiFPN và CCFF (RT-DETR)",
    ],
    highlightsJa: [
      "高解像度層にも深い意味特徴を伝播し小物体検出を改善",
      "追加コストを抑えつつ再現率とAP_Sを大きく向上",
      "PANet・BiFPN・CCFFなど現代ネック構造の出発点",
    ],
    contextNoteVi:
      "Hầu hết các bộ phát hiện sâu hại và UAV hiện đại đều bắt nguồn từ ý tưởng kết hợp tầng nông (chi tiết hình học) và tầng sâu (ngữ nghĩa) của FPN.",
    contextNoteJa:
      "浅層の空間詳細と深層の意味特徴を融合する設計原則は、ほぼ全検出器に共通しています。",
  },
  "arxiv-1711.08189": {
    id: "arxiv-1711.08189",
    pages: 10,
    summaryVi:
      "SNIP chứng minh CNN không bất biến tỉ lệ và đề xuất huấn luyện chọn lọc theo thang kích thước ảnh — chỉ lan truyền gradient cho vật thể có kích thước phù hợp.",
    summaryJa:
      "CNNのスケール非不変性を実証し、画像スケールに応じて適切なサイズの物体のみ勾配伝播させるSNIP学習法を提案。",
    highlightsVi: [
      "Single model đạt 45.7% AP, ensemble 3 mạng đạt 48.3% mAP trên COCO",
      "Giải thưởng Best Student Entry tại thử thách COCO 2017",
      "Nền tảng lý thuyết quan trọng cho bài toán vật nhỏ cực đoan (UAV)",
    ],
    highlightsJa: [
      "単一モデル45.7%・アンサンブル48.3% mAP（COCO）",
      "COCO 2017チャレンジでBest Student Entry受賞",
      "UAV等の極端なスケール変動に対する理論的基礎",
    ],
    contextNoteVi:
      "Khi ảnh drone có cả ô tô rất nhỏ (15px) và xe buýt rất lớn (300px), phân tích trong SNIP giải thích rõ vì sao resize ảnh tùy tiện làm sụt AP_S nghiêm trọng.",
    contextNoteJa:
      "ドローン画像のような極端な大小混在環境で、安易なリサイズが精度を落とす理由を明快に示しています。",
  },
  "arxiv-1911.09070": {
    id: "arxiv-1911.09070",
    pages: 10,
    summaryVi:
      "EfficientDet giới thiệu mạng BiFPN hai chiều có trọng số học được và quy tắc co giãn đồng thời (compound scaling), đạt hiệu năng–tài nguyên vượt trội từ thiết bị nhẹ tới server.",
    summaryJa:
      "重み付き双方向特徴ピラミッドBiFPNと複合スケーリングを提案し、軽量から大規模まで高効率なモデル群を実現。",
    highlightsVi: [
      "EfficientDet-D7 đạt 55.1% AP (77M params, 410B FLOPs)",
      "Nhỏ hơn 4×–9× và ít hơn 13×–42× FLOPs so với detector trước đó",
      "BiFPN loại bỏ node đơn lẻ, thêm trọng số học được cho mỗi cạnh hợp nhất",
    ],
    highlightsJa: [
      "D7で55.1% AP（77M params・410B FLOPs）を達成",
      "従来比でサイズ4〜9倍小さくFLOPs13〜42倍少ない",
      "BiFPNで各入力特徴の寄与度を重み付け学習",
    ],
    contextNoteVi:
      "Rất hữu ích khi triển khai phát hiện vật thể trên flycam/drone bị giới hạn pin và chip nhúng vì compound scaling cho phép chọn đúng điểm cân bằng kích thước D0–D7.",
    contextNoteJa:
      "バッテリーや計算資源が限られるドローン搭載向けに、D0〜D7から柔軟に規模選定できる点が実用的です。",
  },
  "arxiv-1901.01892": {
    id: "arxiv-1901.01892",
    pages: 10,
    summaryVi:
      "TridentNet thiết kế 3 nhánh tích chập song song dùng chung trọng số nhưng khác độ giãn (dilation rate), mỗi nhánh chuyên biệt một dải kích thước vật thể.",
    summaryJa:
      "重みを共有しつつ膨張率の異なる3並列ブランチで、各物体サイズ帯に特化した特徴表現を生成するTridentNet。",
    highlightsVi: [
      "Đạt 48.4% mAP single-model với ResNet-101 trên COCO",
      "Không tăng thêm tham số nhờ chia sẻ trọng số giữa 3 nhánh",
      "Bản xấp xỉ nhanh đạt cải thiện rõ rệt với 0 chi phí suy luận tăng thêm",
    ],
    highlightsJa: [
      "ResNet-101単一モデルでCOCO 48.4 mAP達成",
      "3ブランチで重み共有するためパラメータ増なし",
      "高速近似版は推論コスト増ゼロで精度改善",
    ],
    contextNoteVi:
      "Giúp hiểu sâu mối liên hệ giữa *trường nhìn hiệu dụng (receptive field)* và kích thước vật thể — một góc nhìn bổ sung cho FPN và SNIP.",
    contextNoteJa:
      "受容野の大きさと物体サイズの関係を制御実験で検証しており、FPNやSNIPを補完する視点が得られます。",
  },
};

export function getPaperInsight(paperId: string): PaperInsight | undefined {
  return PAPER_INSIGHTS[paperId];
}
