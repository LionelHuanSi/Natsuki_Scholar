/**
 * Thẻ giải thích thuật ngữ cho từng từ khóa trên cây (课题①：用語解説).
 * Đây là "kết quả AI" được chuẩn bị sẵn — API giả lập /api/term trả về nội dung này
 * với độ trễ mạng mô phỏng, nên giao diện hoạt động giống hệt khi nối LLM thật.
 */
export interface KeywordInsight {
  keywordId: string;
  termEn: string;
  termVi: string;
  termJa: string;
  /** Mức độ liên quan của từ khóa với ý tưởng gốc (0–100). */
  relevanceScore: number;
  defVi: string;
  defJa: string;
  exampleVi: string;
  exampleJa: string;
  /** Các khóa trong GLOSSARY nên học kèm. */
  related: string[];
}

export const KEYWORD_INSIGHTS: Record<string, KeywordInsight> = {
  "kw-ipd": {
    keywordId: "kw-ipd",
    termEn: "Multi-Species Insect Pest Detection",
    termVi: "Phát hiện sâu hại đa loài",
    termJa: "多種害虫検出",
    relevanceScore: 96,
    defVi:
      "Dạy máy tính nhìn một bức ảnh ngoài đồng và trả lời hai câu hỏi: có những con sâu nào, và chúng nằm ở đâu. \"Đa loài\" nghĩa là mô hình phải phân biệt hàng chục đến hàng trăm loài khác nhau cùng lúc, không chỉ một loài.",
    defJa:
      "畑の写真を見て「どんな害虫が」「どこにいるか」を答えられるようにする技術です。「多種」とは1種類ではなく、数十〜数百種類を同時に見分ける必要があることを意味します。",
    exampleVi:
      "Nông dân chụp ảnh luống lúa, ứng dụng khoanh khung 3 con rầy nâu và 1 con sâu cuốn lá, kèm gợi ý loại thuốc phù hợp.",
    exampleJa:
      "農家が稲を撮影すると、アプリがトビイロウンカ3匹とコブノメイガ1匹を枠で囲み、適した対策を提案します。",
    related: ["insect-pest", "object-detection", "long-tail", "benchmark"],
  },
  "kw-finegrained": {
    keywordId: "kw-finegrained",
    termEn: "Fine-Grained Feature Extraction",
    termVi: "Trích xuất đặc trưng chi tiết",
    termJa: "細粒度特徴抽出",
    relevanceScore: 88,
    defVi:
      "Nhiều loài sâu trông gần như giống hệt nhau. Kỹ thuật này giúp mô hình chú ý tới những chi tiết rất nhỏ — số đốt râu, vân cánh, hình dạng chân — để phân biệt chúng, giống cách chuyên gia côn trùng soi kính lúp.",
    defJa:
      "多くの害虫はほとんど同じに見えます。この技術は触角の節数や羽の模様、脚の形といった細部に注目させ、昆虫の専門家がルーペで観察するように種類を見分けます。",
    exampleVi:
      "Ngài đục thân và ngài cuốn lá cùng màu nâu; mô hình chỉ phân biệt được nhờ hoa văn mép cánh.",
    exampleJa:
      "ニカメイガとコブノメイガは同じ茶色ですが、羽の縁の模様で区別できます。",
    related: ["fine-grained", "deformable-attention", "attention", "backbone"],
  },
  "kw-occlusion": {
    keywordId: "kw-occlusion",
    termEn: "Occluded & Dense Small-Pest Localization",
    termVi: "Định vị sâu nhỏ bị che khuất, mật độ dày",
    termJa: "遮蔽・高密度の小型害虫の位置特定",
    relevanceScore: 81,
    defVi:
      "Ngoài đồng, sâu thường nấp dưới lá và tụ thành đám. Hướng nghiên cứu này giúp mô hình vẫn tìm đúng từng con dù chỉ thấy một phần thân hoặc các con đè lên nhau.",
    defJa:
      "畑の害虫は葉の下に隠れたり群れたりします。この研究分野は、体の一部しか見えない場合や重なり合っている場合でも、一匹ずつ正しく見つけることを目指します。",
    exampleVi:
      "Một ổ rệp 40 con trên mặt dưới lá — mô hình cần vẽ 40 khung riêng biệt thay vì 1 khung lớn.",
    exampleJa:
      "葉の裏に40匹のアブラムシがいるとき、1つの大きな枠ではなく40個の枠を描く必要があります。",
    related: ["occlusion", "small-object", "multi-scale", "loss"],
  },
  "kw-realtime-edge": {
    keywordId: "kw-realtime-edge",
    termEn: "Real-Time Field Pest Detection (Edge AI)",
    termVi: "Phát hiện sâu hại thời gian thực trên thiết bị biên",
    termJa: "エッジAIによるリアルタイム害虫検出",
    relevanceScore: 74,
    defVi:
      "Chạy mô hình AI trực tiếp trên thiết bị nhỏ đặt ngoài ruộng (bẫy đèn, drone) đủ nhanh để xử lý video liên tục, không cần gửi ảnh lên máy chủ hay có Internet mạnh.",
    defJa:
      "畑に置いた小型機器（誘蛾灯・ドローン）上でAIを直接動かし、サーバーや高速なネット回線なしで連続映像を処理できる速さを実現します。",
    exampleVi:
      "Drone bay dọc cánh đồng, vừa bay vừa đánh dấu điểm có sâu để máy phun thuốc xử lý đúng chỗ.",
    exampleJa:
      "ドローンが畑を飛びながら害虫の位置を記録し、散布機がその場所だけに農薬をまきます。",
    related: ["real-time", "edge-device", "fps", "detr"],
  },
  "yolo-based": {
    keywordId: "yolo-based",
    termEn: "YOLO-based Object Detection",
    termVi: "Phát hiện đối tượng dựa trên YOLO",
    termJa: "YOLOベースの物体検出",
    relevanceScore: 94,
    defVi:
      "YOLO (\"You Only Look Once\") nhìn cả bức ảnh một lần rồi đoán luôn tất cả khung và nhãn, nên rất nhanh. Đây là họ mô hình phổ biến nhất khi cần phát hiện vật thể trong video trực tiếp.",
    defJa:
      "YOLO（You Only Look Once）は画像を一度見るだけで全ての枠とラベルを予測するため非常に高速です。ライブ映像の物体検出で最も広く使われるモデル群です。",
    exampleVi:
      "Camera cửa hàng dùng YOLO để đếm số khách ra vào theo từng giây.",
    exampleJa:
      "店舗のカメラがYOLOで毎秒の来店客数をカウントします。",
    related: ["yolo", "one-stage", "nms", "anchor"],
  },
  "transformer-detection": {
    keywordId: "transformer-detection",
    termEn: "Transformer-based Object Detection",
    termVi: "Phát hiện đối tượng dựa trên Transformer",
    termJa: "Transformerベースの物体検出",
    relevanceScore: 86,
    defVi:
      "Dùng kiến trúc Transformer (giống ChatGPT nhưng cho ảnh) để mỗi vùng ảnh \"nhìn\" được mọi vùng khác. Mô hình coi việc phát hiện là đoán một tập hợp vật thể, nên bỏ được các bước thủ công như anchor và NMS.",
    defJa:
      "Transformer（画像版のChatGPTのような仕組み）を使い、画像の各領域が他の全領域を参照できるようにします。検出を物体の集合予測として扱うため、アンカーやNMSといった手作業の工程が不要になります。",
    exampleVi:
      "DETR nhìn ảnh phòng khách và trả về đúng 1 khung cho mỗi chiếc ghế, không có khung trùng.",
    exampleJa:
      "DETRはリビングの写真から椅子1脚につきちょうど1つの枠を返し、重複がありません。",
    related: ["detr", "transformer", "attention", "bipartite-matching"],
  },
  "real-time-transformer": {
    keywordId: "real-time-transformer",
    termEn: "Real-Time Detection Transformer",
    termVi: "Transformer phát hiện đối tượng thời gian thực",
    termJa: "リアルタイム検出Transformer",
    relevanceScore: 97,
    defVi:
      "Transformer phát hiện vật thể vốn chính xác nhưng chậm. Hướng này (tiêu biểu là RT-DETR) tối ưu bộ mã hoá và cách chọn truy vấn để mô hình chạy nhanh ngang YOLO mà vẫn không cần NMS.",
    defJa:
      "検出Transformerは正確ですが遅いのが課題でした。この分野（代表例RT-DETR）はエンコーダとクエリ選択を最適化し、NMSなしでYOLO並みの速さを実現します。",
    exampleVi:
      "RT-DETR-L đạt 53.0% AP ở 114 FPS trên GPU T4 — vừa chính xác vừa đủ nhanh cho video.",
    exampleJa:
      "RT-DETR-LはT4 GPUで114 FPS・53.0% APを達成し、精度と映像処理の速さを両立します。",
    related: ["detr", "real-time", "encoder", "object-query"],
  },
  "multi-scale-detection": {
    keywordId: "multi-scale-detection",
    termEn: "Multi-scale Object Detection",
    termVi: "Phát hiện đối tượng đa tỉ lệ",
    termJa: "マルチスケール物体検出",
    relevanceScore: 79,
    defVi:
      "Trong cùng một ảnh có vật rất to và vật rất nhỏ. Các phương pháp đa tỉ lệ (như FPN) kết hợp thông tin ở nhiều mức phóng to để không bỏ sót vật thể nào, đặc biệt là vật thể nhỏ.",
    defJa:
      "同じ画像に大きな物体と小さな物体が混在します。FPNなどのマルチスケール手法は複数の拡大率の情報を組み合わせ、特に小さな物体の見逃しを防ぎます。",
    exampleVi:
      "Ảnh đường phố có xe buýt chiếm nửa khung và biển báo chỉ bằng đầu ngón tay — cả hai đều cần được phát hiện.",
    exampleJa:
      "街の写真で画面の半分を占めるバスと指先ほどの標識の両方を検出する必要があります。",
    related: ["fpn", "multi-scale", "small-object", "neck"],
  },
};
