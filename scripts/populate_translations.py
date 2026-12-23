"""
Ghi bản dịch học thuật VI/JA chuẩn xác vào `paragraphRecords[].translations`
của các bài báo PDF gốc trong `public/papers/demo/*/analysis.json`.
Chạy lại an toàn (idempotent): chỉ cập nhật những đoạn có bản dịch khớp nội dung.
"""
import json
import os
import re

def norm(text: str) -> str:
    t = text.replace("\u00ad", "").replace("\ufb01", "fi").replace("\ufb02", "fl")
    t = re.sub(r"([A-Za-z])-\s+([a-z])", r"\1\2", t)
    t = re.sub(r"\s+", " ", t).strip().lower()
    return t

# Map: slug -> list of (anchor_prefix, vi_translation, ja_translation)
CURATED = {
    "yolov10": [
        (
            "Over the past years, YOLOs have emerged as the predominant paradigm",
            "Trong những năm qua, dòng YOLO đã trở thành mô hình chủ đạo trong lĩnh vực phát hiện đối tượng thời gian thực nhờ sự cân bằng hiệu quả giữa chi phí tính toán và hiệu năng phát hiện. Các nhà nghiên cứu đã khảo sát nhiều thiết kế kiến trúc, hàm mục tiêu tối ưu hóa, chiến lược tăng cường dữ liệu và đạt được nhiều tiến bộ đáng chú ý. Tuy nhiên, việc phụ thuộc vào bước hậu xử lý loại bỏ phi cực đại (NMS) cản trở việc triển khai YOLO theo kiểu đầu-cuối (end-to-end) và ảnh hưởng xấu đến độ trễ suy luận.",
            "近年、YOLOシリーズは計算コストと検出性能の効果的なバランスにより、リアルタイム物体検出分野の主流パラダイムとなっている。これまでアーキテクチャ設計や最適化目的、データ拡張戦略などが広く研究され大きな進展が見られた。しかし、後処理として非最大値抑制（NMS）に依存していることがエンドツーエンド展開を妨げ、推論遅延にも悪影響を与えている。"
        ),
        (
            "components in YOLOs lacks the comprehensive and thorough inspection",
            "Việc thiết kế nhiều thành phần trong YOLO thiếu sự kiểm tra toàn diện và kỹ lưỡng, dẫn đến dư thừa tính toán đáng kể và hạn chế năng lực biểu diễn của mô hình. Trong công trình này, chúng tôi hướng tới mở rộng giới hạn hiệu năng–hiệu quả của YOLO ở cả khâu hậu xử lý lẫn kiến trúc mô hình. Trước hết, chúng tôi đề xuất chiến lược gán nhãn kép nhất quán (consistent dual assignments) để huấn luyện YOLO không cần NMS, đạt đồng thời hiệu năng cạnh tranh và độ trễ suy luận thấp. Bên cạnh đó, chúng tôi đề xuất chiến lược thiết kế mô hình toàn diện định hướng hiệu quả–độ chính xác, tối ưu hóa hàng loạt thành phần để giảm mạnh chi phí tính toán và nâng cao năng lực mô hình. Kết quả là thế hệ YOLO đầu-cuối thời gian thực mới mang tên YOLOv10, đạt hiệu năng và hiệu quả hàng đầu ở nhiều kích cỡ mô hình.",
            "YOLOの各構成要素の設計には包括的な精査が不足しており、顕著な計算冗長性とモデル能力の制限を生んでいた。本研究では後処理とアーキテクチャの両面から性能・効率の限界を押し上げる。まず、NMS不要学習のための一貫したデュアル割り当てを提案し、高い性能と低い推論遅延を両立する。さらに効率と精度の両視点から各要素を体系的に最適化する包括的設計戦略を導入し、新世代リアルタイム・エンドツーエンド検出器YOLOv10を構築した。"
        ),
        (
            "Real-time object detection has always been a focal point",
            "Phát hiện đối tượng thời gian thực luôn là trọng tâm nghiên cứu của thị giác máy tính, nhằm dự đoán chính xác nhãn lớp và vị trí vật thể trong ảnh với độ trễ thấp. Bài toán được ứng dụng rộng rãi trong xe tự lái, điều hướng robot và theo dõi đối tượng. Gần đây, các nhà nghiên cứu tập trung vào bộ phát hiện dựa trên CNN, trong đó dòng YOLO nổi bật nhờ sự cân bằng khéo léo giữa hiệu năng và hiệu quả. Quy trình phát hiện của YOLO gồm hai phần: lan truyền tiến của mô hình và hậu xử lý NMS.",
            "リアルタイム物体検出は、低遅延で画像内の物体の種類と位置を正確に予測することを目的とするコンピュータビジョンの中核課題であり、自動運転・ロボット航法・物体追跡などに広く応用されている。YOLO系は性能と効率の優れたバランスにより広く普及しており、推論パイプラインはモデルの順伝播処理とNMS後処理の2段階で構成される。"
        ),
        (
            "Specifically, YOLOs usually employ one-to-many label assignment",
            "Cụ thể, YOLO thường dùng chiến lược gán nhãn một-cho-nhiều (one-to-many) khi huấn luyện, trong đó một vật thể thật ứng với nhiều mẫu dương. Dù cho độ chính xác tốt, cách này buộc phải dùng NMS để chọn dự đoán tốt nhất lúc suy luận, làm chậm tốc độ và nhạy cảm với siêu tham số NMS. Một hướng giải quyết là dùng kiến trúc DETR đầu-cuối như RT-DETR, song nếu chỉ tính pha lan truyền tiến thì hiệu quả của DETR vẫn còn dư địa cải thiện so với YOLO. Một hướng khác là gán nhãn một-cho-một (one-to-one) cho bộ phát hiện CNN, nhưng thường phát sinh chi phí suy luận phụ hoặc giảm độ chính xác.",
            "具体的には、YOLOは学習時に1つの正解物体へ複数の正例を割り当てる一対多（one-to-many）戦略を用いるため、推論時に最適な枠を選ぶNMSが不可欠となり、遅延増大とNMS閾値への感度を生む。RT-DETR等のエンドツーエンドDETRはNMSを排除できるものの、順伝播単体の効率面ではYOLOに改善余地が残る。またCNN系の一対一割り当ては追加の推論負荷や精度低下を招きがちである。"
        ),
        (
            "In this work, we aim to address these issues",
            "Trong công trình này, chúng tôi giải quyết các vấn đề trên và đẩy xa hơn giới hạn độ chính xác–tốc độ của YOLO ở cả khâu hậu xử lý lẫn kiến trúc mô hình.",
            "本研究ではこれらの課題を解決し、後処理とモデルアーキテクチャの両面からYOLOの精度・速度の限界をさらに押し上げることを目指す。"
        ),
        (
            "pipeline. To this end, we first tackle the problem of redundant predictions",
            "Để đạt được điều đó, trước tiên chúng tôi xử lý vấn đề dự đoán dư thừa bằng chiến lược gán nhãn kép nhất quán (gồm gán nhãn kép và thước đo khớp nhất quán), giúp mô hình hưởng tín hiệu giám sát phong phú lúc huấn luyện nhưng bỏ hẳn NMS lúc suy luận. Thứ hai, chúng tôi đề xuất chiến lược thiết kế toàn diện định hướng hiệu quả–độ chính xác: về hiệu quả gồm đầu phân loại nhẹ, giảm mẫu tách biệt không gian–kênh và chọn khối theo hạng nội tại; về độ chính xác gồm tích chập kernel lớn và mô-đun tự chú ý cục bộ (PSA) giúp tăng năng lực biểu diễn với chi phí rất thấp.",
            "まず一貫したデュアル割り当て（デュアルラベル割り当て＋一貫したマッチング指標）により、学習時は豊かな教師信号を得つつ推論時のNMSを完全排除する。次に包括的な効率・精度重視設計として、軽量分類ヘッド・空間チャネル分離ダウンサンプリング・ランク誘導ブロック設計で計算冗長性を削減し、大カーネル畳み込みと部分自己アテンション（PSA）により低コストでモデル表現力を強化する。"
        ),
        (
            "Based on these approaches, we succeed in achieving a new family",
            "Nhờ các cải tiến trên, chúng tôi xây dựng thành công họ bộ phát hiện đầu-cuối thời gian thực mới gồm YOLOv10-N / S / M / B / L / X. Thực nghiệm rộng rãi trên COCO cho thấy YOLOv10 vượt xa các mô hình SOTA trước đó về đánh đổi tính toán–độ chính xác: YOLOv10-S / X nhanh hơn RT-DETR-R18 / R101 lần lượt 1.8× / 1.3× ở cùng hiệu năng; YOLOv10-B giảm 46% độ trễ so với YOLOv9-C ở cùng AP; YOLOv10-L / X cao hơn YOLOv8-L / X lần lượt 0.3 AP và 0.5 AP nhưng ít tham số hơn 1.8× và 2.3×.",
            "これらの手法により、N/S/M/B/L/Xの各スケールを備えた新世代リアルタイム・エンドツーエンド検出器YOLOv10を構築した。COCOでの評価では、同等性能でYOLOv10-S/XがRT-DETR-R18/R101より1.8倍・1.3倍高速、YOLOv10-BがYOLOv9-C比で遅延46%削減、YOLOv10-L/XがYOLOv8-L/X比で+0.3/+0.5 APかつパラメータ数1.8分の1・2.3分の1を実現した。"
        ),
        (
            "During training, YOLOs [21, 65, 29, 70] usually leverage TAL",
            "Trong quá trình huấn luyện, các mô hình YOLO thường sử dụng TAL để gán nhiều mẫu dương cho mỗi đối tượng. Chiến lược gán nhãn một-cho-nhiều tạo ra tín hiệu giám sát dồi dào giúp tối ưu thuận lợi và đạt hiệu năng cao, nhưng lại buộc YOLO phụ thuộc vào hậu xử lý NMS làm giảm hiệu quả suy luận khi triển khai thực tế. Trong bài báo này, chúng tôi đề xuất chiến lược huấn luyện không cần NMS với gán nhãn kép và thước đo khớp nhất quán.",
            "学習時、YOLOは通常TALを用いて各物体に複数の正例を割り当てる一対多戦略を採用し、豊富な教師信号で高精度を達成する一方、推論時のNMS依存が展開効率を低下させる。本研究ではデュアルラベル割り当てと一貫したマッチング指標を組み合わせ、高効率かつ競争力のあるNMS不要学習戦略を提案する。"
        ),
        (
            "Dual label assignments. Unlike one-to-many assignment",
            "Gán nhãn kép. Khác với gán một-cho-nhiều, khớp một-cho-một chỉ gán duy nhất một dự đoán cho mỗi nhãn thật, nhờ đó loại bỏ bước hậu xử lý NMS. Tuy nhiên, nó khiến tín hiệu giám sát yếu hơn, làm giảm độ chính xác và tốc độ hội tụ. May mắn thay, hạn chế này có thể được bù đắp nhờ nhánh gán một-cho-nhiều.",
            "デュアルラベル割り当て。一対多とは異なり、一対一マッチングは各正解物体に予測枠を1つだけ割り当てるためNMSを回避できる。しかし教師信号が弱くなり精度や収束速度が低下するが、これは一対多割り当てによって補うことができる。"
        ),
        (
            "dual label assignments for YOLOs to combine the best of both strategies",
            "Chúng tôi tích hợp thêm một đầu (head) một-cho-một cho YOLO với cấu trúc và hàm mục tiêu giống hệt nhánh một-cho-nhiều gốc, nhưng dùng phép khớp một-cho-một để gán nhãn. Khi huấn luyện, cả hai đầu cùng được tối ưu chung để backbone và neck hưởng nguồn giám sát dồi dào từ nhánh một-cho-nhiều. Khi suy luận, chúng tôi loại bỏ hoàn toàn đầu một-cho-nhiều và chỉ dùng đầu một-cho-một để dự đoán — cho phép triển khai đầu-cuối mà không tốn thêm bất kỳ chi phí suy luận nào. Ngoài ra, ở phép khớp một-cho-một, chúng tôi dùng cách chọn top-1 (đạt hiệu năng tương đương Hungarian matching nhưng giảm thời gian huấn luyện).",
            "YOLOに同一構造・同一最適化目的の一対一ヘッドを追加し、学習時は一対多ヘッドと同時に最適化することでバックボーンとネックに豊かな教師信号を供給する。推論時は一対多ヘッドを破棄して一対一ヘッドのみを使用するため、追加推論コストゼロでエンドツーエンド展開が可能となる。また一対一マッチングにはHungarian法と同等性能で学習負荷が低いTop-1選択を採用している。"
        ),
        (
            "Consistent matching metric. During assignments",
            "Thước đo khớp nhất quán. Trong quá trình gán nhãn, cả hai nhánh một-cho-một và một-cho-nhiều đều dùng chung một thước đo để định lượng mức độ tương khớp giữa dự đoán và đối tượng thật, thông qua công thức thống nhất sau:",
            "一貫したマッチング指標。一対一・一対多の両手法はいずれも予測と正解物体の一致度を定量評価する指標を用いる。本研究では予測認識型の割り当てを両分岐で統一するため、以下の共通指標を採用する："
        ),
        (
            "m(α, β) = s · pα · IoU",
            "Công thức (1): m(α, β) = s · p^α · IoU(b̂, b)^β, trong đó p là điểm xác suất phân loại, b̂ và b lần lượt là khung bao dự đoán và khung bao thật. s là tiên nghiệm không gian biểu thị điểm neo (anchor point) có nằm bên trong đối tượng hay không. α và β là hai siêu tham số cân bằng tầm ảnh hưởng giữa tác vụ phân loại ngữ nghĩa và hồi quy vị trí. Hai thước đo tương ứng được ký hiệu là m_o2m = m(α_o2m, β_o2m) và m_o2o = m(α_o2o, β_o2o).",
            "式(1): m(α, β) = s · p^α · IoU(b̂, b)^β。pは分類スコア、b̂とbは予測枠と正解枠、sはアンカー点が物体内部にあるかを示す空間事前分布、αとβは分類と位置回帰のバランスを決めるハイパーパラメータである。一対多および一対一の指標をそれぞれ m_o2m、m_o2o と表記する。"
        ),
        (
            "In dual label assignments, the one-to-many branch provides much richer supervisory signals",
            "Trong cơ chế gán nhãn kép, nhánh một-cho-nhiều cung cấp tín hiệu giám sát phong phú hơn nhiều so với nhánh một-cho-một. Về mặt trực giác, nếu có thể hài hòa hóa tín hiệu giám sát của đầu một-cho-một với đầu một-cho-nhiều, ta có thể định hướng tối ưu đầu một-cho-một theo đúng chiều tối ưu của đầu một-cho-nhiều. Nhờ đó, đầu một-cho-một tạo ra các mẫu dự đoán chất lượng cao hơn khi suy luận, giúp cải thiện độ chính xác tổng thể. Để thực hiện điều này, chúng tôi trước hết phân tích khoảng cách giám sát giữa hai đầu. Do tính ngẫu nhiên khi huấn luyện, ta bắt đầu xét hai đầu có cùng khởi tạo và sinh cùng dự đoán (cùng p và IoU cho mỗi cặp dự đoán–vật thể). Nhận thấy mục tiêu hồi quy của hai nhánh không xung đột (các dự đoán khớp dùng chung đích còn dự đoán không khớp bị bỏ qua), nên khoảng cách giám sát chỉ nằm ở mục tiêu phân loại. Với mỗi đối tượng, ta ký hiệu IoU lớn nhất với các dự đoán là u*, còn điểm khớp lớn nhất của nhánh một-cho-nhiều và một-cho-một là m*.",
            "デュアルラベル割り当てでは、一対多分岐は一対一分岐に比べてはるかに豊かな教師信号を提供する。直感的には、一対一ヘッドの教師信号を一対多ヘッドの教師信号と調和させることができれば、一対一ヘッドを一対多ヘッドの最適化方向へ導くことができる。その結果、推論時に一対一ヘッドがより高品質なサンプルを出力でき、検出性能が向上する。この目的で、まず両ヘッド間の教師ギャップ（supervision gap）を解析する。同じ初期値・同じ予測（同一のpとIoU）から出発すると、回帰ターゲットは両分岐間で競合しないため、教師ギャップは分類ターゲットの相違に集約される。各物体の最大IoUをu*、両分岐の最大マッチングスコアをm*と表記する。"
        ),
        (
            "for task aligned loss as in",
            "đối với hàm mất mát căn chỉnh tác vụ (task aligned loss). Từ đó, khoảng cách giám sát giữa hai nhánh được suy ra thông qua khoảng cách 1-Wasserstein giữa hai mục tiêu phân loại khác nhau.",
            "（task aligned loss）。したがって、2つの分岐間の教師ギャップは異なる分類目標間の1-Wasserstein距離として導出できる。"
        ),
        (
            "We can observe that the gap decreases",
            "Có thể thấy khoảng cách giám sát giảm dần khi t_o2m,i tăng (tức dự đoán i xếp hạng càng cao trong Ω) và đạt cực tiểu khi t_o2m,i = u* (i là mẫu dương tốt nhất của nhánh một-cho-nhiều). Để đảm bảo điều này, chúng tôi đề xuất thước đo khớp nhất quán α_o2o = r · α_o2m và β_o2o = r · β_o2m, suy ra m_o2o = m_o2m^r.",
            "t_o2m,iが増加する（すなわちiがΩ内で上位に順位付けされる）ほどギャップは縮小し、iが最良の正例（t_o2m,i = u*）のときに最小となる。これを実現するため、α_o2o = r·α_o2m および β_o2o = r·β_o2m（すなわち m_o2o = m_o2m^r）という一貫したマッチング指標を提案する。"
        ),
        (
            "o2m. Therefore, the best positive sample",
            "Do đó, mẫu dương tốt nhất của đầu một-cho-nhiều cũng chính là mẫu tốt nhất của đầu một-cho-một, giúp cả hai đầu được tối ưu nhất quán và hài hòa. Mặc định, chúng tôi chọn r = 1 (tức α_o2o = α_o2m và β_o2o = β_o2m). Kết quả thống kê trên Hình 2(b) xác nhận tỷ lệ cặp khớp một-cho-một nằm trong top-1/5/10 của nhánh một-cho-nhiều tăng rõ rệt khi dùng thước đo nhất quán.",
            "これにより一対多ヘッドにとって最良の正例が一対一ヘッドにとっても最良となり、両ヘッドを調和的に最適化できる。簡便のためデフォルトでは r = 1 とする。図2(b)の通り、一貫したマッチング指標を用いることで一対一と一対多の整合性が明確に向上する。"
        ),
        (
            "In addition to the post-processing, the model architectures",
            "Bên cạnh khâu hậu xử lý, thiết kế kiến trúc của YOLO cũng tạo thách thức lớn trong cân bằng hiệu quả–độ chính xác. Do thiếu sự kiểm tra toàn diện các thành phần, mô hình vẫn tồn tại dư thừa tính toán đáng kể. Vì vậy, chúng tôi thực hiện thiết kế mô hình toàn diện trên cả hai góc độ hiệu quả và độ chính xác.",
            "後処理に加え、YOLOのモデルアーキテクチャ自体も効率と精度のトレードオフにおける大きな課題である。本研究では効率と精度の両視点から構成要素を包括的に見直し設計を行う。"
        ),
        (
            "architecture in YOLOs. However, they exhibit notable disparities",
            "Đầu phân loại và đầu hồi quy của YOLO có sự chênh lệch chi phí rất lớn: trong YOLOv8-S, FLOPs và số tham số của đầu phân loại (5.95G / 1.51M) gấp 2.5× và 2.4× đầu hồi quy (2.34G / 0.64M). Tuy nhiên, phân tích lỗi cho thấy đầu hồi quy mới mang ý nghĩa quyết định hơn. Vì vậy, chúng tôi dùng đầu phân loại nhẹ gồm 2 lớp tích chập tách biệt theo chiều sâu (depthwise separable conv 3×3) nối với 1 lớp 1×1.",
            "YOLOv8-Sでは分類ヘッドの計算量・パラメータ数（5.95G/1.51M）が回帰ヘッド（2.34G/0.64M）の2.5倍・2.4倍を占めるが、精度への寄与は回帰ヘッドの方が大きい。そこで分類ヘッドを3×3のDepthwise Separable畳み込み2層＋1×1畳み込み1層に軽量化する。"
        ),
        (
            "2HWC2) and parameter count of O(18C2)",
            "Để giảm chi phí ở tầng giảm mẫu (downsampling), chúng tôi tách rời hai phép toán giảm kích thước không gian và tăng số kênh: trước tiên dùng tích chập pointwise (1×1) điều chỉnh số kênh, sau đó dùng depthwise (3×3) để giảm độ phân giải không gian. Cách này giảm mạnh số phép tính và tham số đồng thời bảo toàn thông tin tốt hơn.",
            "ダウンサンプリング層では空間縮小とチャネル増加を分離し、先にPointwise畳み込み（1×1）でチャネル数を変換してからDepthwise畳み込み（3×3）で空間解像度を下げる。これにより計算量とパラメータ数を大幅削減しつつ情報損失を抑える。"
        ),
        (
            "observation suggests that simply applying the same block",
            "Việc áp dụng cùng một khối kiến trúc giống hệt cho mọi tầng là chưa tối ưu. Chúng tôi đề xuất cơ chế thiết kế khối theo hạng nội tại (rank-guided block design), sử dụng khối nghịch đảo gọn nhẹ CIB (Compact Inverted Block) cho các tầng dư thừa được xác định dựa trên hạng số học từ thấp đến cao mà không làm suy giảm độ chính xác.",
            "全ステージに同一ブロックを使う設計は最適ではない。固有ランクに基づくランク誘導ブロック設計を導入し、冗長性の高いステージを安価なDepthwise/Pointwise畳み込みで構成されたCIB（Compact Inverted Block）へ適応的に置換することで精度を維持しつつ効率を高める。"
        ),
        (
            "to enlarge the receptive field and enhance",
            "Tích chập chiều sâu kernel lớn (7×7) giúp mở rộng vùng tiếp nhận nhưng có thể gây nhiễu tầng nông phát hiện vật thể nhỏ. Do đó, chúng tôi chỉ đặt kernel 7×7 trong khối CIB ở các tầng sâu của các phiên bản mô hình nhỏ, kèm nhánh tái tham số hóa 3×3 để tối ưu mượt mà không tăng chi phí suy luận.",
            "大カーネルDepthwise畳み込み（7×7）は受容野を拡大するが浅層に適用すると小物体検出を阻害し遅延を増やす。そのため小規模モデルの深層ステージのCIBにのみ7×7を採用し、推論負荷ゼロの構造再パラメータ化（3×3並列分岐）で学習安定性を確保する。"
        ),
        (
            "to its remarkable global modeling capability",
            "Nhằm đưa khả năng mô hình hóa toàn cục của self-attention vào YOLO với chi phí thấp, chúng tôi đề xuất mô-đun Tự chú ý cục bộ (PSA — Partial Self-Attention). Đặc trưng sau lớp 1×1 được chia đôi theo kênh; chỉ một nửa đi qua các khối MHSA + FFN, sau đó ghép nối lại và hợp nhất bằng tích chập 1×1. PSA chỉ đặt sau Stage 4 (độ phân giải thấp nhất) để tránh độ phức tạp bậc hai.",
            "自己アテンションの優れた大域モデリング能力を低コストで導入するため、部分自己アテンション（PSA）を提案する。特徴をチャネル方向に2分割し、片側のみMHSA＋FFNを通して結合・融合する。さらに解像度最小のStage 4直後に限定配置することで計算爆発を回避する。"
        ),
        (
            "As shown in Tab. 1, our YOLOv10 achieves",
            "Như thể hiện trong Bảng 1, YOLOv10 đạt độ chính xác và độ trễ đầu-cuối dẫn đầu trên toàn bộ dải kích thước. So với baseline YOLOv8 ở 5 phiên bản N/S/M/L/X, YOLOv10 tăng 1.2% / 1.4% / 0.5% / 0.3% / 0.5% AP, đồng thời giảm 28–57% tham số, 23–38% FLOPs và 37–70% độ trễ suy luận.",
            "表1に示す通り、YOLOv10は全モデルスケールで最先端の精度・エンドツーエンド遅延を達成した。YOLOv8比でN/S/M/L/XのAPが+0.3〜+1.4%向上しつつ、パラメータ数28〜57%削減・計算量23〜38%削減・レイテンシ37〜70%短縮を実現した。"
        ),
        (
            "Ablation study. We present the ablation results",
            "Thực nghiệm loại bỏ (ablation) trên YOLOv10-S và YOLOv10-M cho thấy: huấn luyện không NMS với gán nhãn kép nhất quán giảm trực tiếp 4.63 ms độ trễ đầu-cuối của YOLOv10-S mà vẫn giữ 44.3% AP; thiết kế hướng hiệu quả giảm 11.8M tham số và 20.8 GFLOPs (giảm 0.65 ms trên bản M); thiết kế hướng độ chính xác tăng thêm 1.8 AP (bản S) và 0.7 AP (bản M) với phụ phí chỉ 0.17–0.18 ms.",
            "アブレーション実験（表2）では、一貫したデュアル割り当てによるNMS不要学習がYOLOv10-Sのエンドツーエンド遅延を4.63ms削減しつつ44.3% APを維持。効率設計によりM版で11.8Mパラメータ・20.8 GFLOPs削減（-0.65ms）、精度設計によりわずか0.17〜0.18msの増加でS版+1.8 AP・M版+0.7 APの向上を確認した。"
        ),
    ],
    "rt-detr": [
        (
            "The YOLO series has become the most popular framework",
            "Dòng YOLO đã trở thành khung phổ biến nhất cho phát hiện đối tượng thời gian thực nhờ cân bằng hợp lý giữa tốc độ và độ chính xác. Tuy nhiên, bước hậu xử lý NMS ảnh hưởng tiêu cực đến cả hai chỉ số này. Các mô hình Transformer đầu-cuối (DETR) loại bỏ được NMS nhưng chi phí tính toán cao. Trong bài báo này, chúng tôi đề xuất RT-DETR — bộ phát hiện đầu-cuối thời gian thực đầu tiên giải quyết triệt để mâu thuẫn đó bằng bộ mã hóa lai hiệu quả (Hybrid Encoder) và chọn truy vấn bất định tối thiểu (Uncertainty-minimal Query Selection). RT-DETR-R50 / R101 đạt 53.1% / 54.3% AP trên COCO ở 108 / 74 FPS trên GPU T4.",
            "YOLOシリーズは速度と精度のバランスからリアルタイム物体検出の主流だが、NMS後処理が双方に悪影響を与える。本論文では効率的なハイブリッドエンコーダと不確実性最小クエリ選択を備えた初のリアルタイム・エンドツーエンド検出器RT-DETRを提案する。COCOでR50/R101が53.1%/54.3% AP、T4 GPUで108/74 FPSを達成し既存YOLOを上回る。"
        ),
        (
            "to their reasonable trade-off between speed and accuracy. However, these detectors",
            "Tuy nhiên, các bộ phát hiện này thường cần NMS để hậu xử lý, không chỉ làm chậm tốc độ suy luận mà còn đưa vào siêu tham số gây bất ổn định ở cả tốc độ lẫn độ chính xác. Mỗi kịch bản thực tế lại cần chọn ngưỡng NMS khác nhau rất tốn công, cản trở sự phát triển của phát hiện thời gian thực.",
            "しかしこれらの検出器はNMS後処理を必要とし、推論を遅くするだけでなくハイパーパラメータによる速度・精度の不安定さを招く。運用環境ごとに適切なNMS閾値を調整する手間も実用化の障壁となる。"
        ),
        (
            "In this paper, we propose the Real-Time DEtection TRansformer (RT-DETR)",
            "Chúng tôi đề xuất RT-DETR với hai đóng góp cốt lõi: bộ mã hóa lai hiệu quả (tách tương tác nội tầng và hợp nhất xuyên tầng để tăng tốc độ xử lý đa tỉ lệ) và cơ chế chọn truy vấn bất định tối thiểu (tối ưu đồng thời điểm phân loại và chất lượng định vị IoU). Ngoài ra, RT-DETR cho phép tùy chỉnh tốc độ linh hoạt theo số tầng decoder mà không cần huấn luyện lại.",
            "本論文ではマルチスケール特徴の高速処理を実現するハイブリッドエンコーダと、分類・位置決め不確実性を明示最適化するクエリ選択を備えたRT-DETRを提案する。さらに再学習なしでデコーダ層数を変える柔軟な速度調整も可能とする。"
        ),
        (
            "NMS is a widely used post-processing algorithm",
            "NMS là thuật toán hậu xử lý phổ biến dùng để loại bỏ các khung bao dự đoán chồng lấn, dựa trên hai ngưỡng: ngưỡng tin cậy (confidence) và ngưỡng IoU. Các khung dưới ngưỡng tin cậy bị lọc bỏ trước; sau đó với hai khung trùng IoU vượt ngưỡng, khung điểm thấp hơn bị loại. Thời gian chạy NMS phụ thuộc trực tiếp vào số lượng khung và hai ngưỡng này.",
            "NMSは重複する予測枠を削除する後処理であり、確信度閾値とIoU閾値の2つを用いる。確信度閾値未満の枠を除外した後、IoUが閾値を超えるペアからスコアの低い枠を繰り返し削除するため、処理時間は残存枠数と両閾値に強く依存する。"
        ),
        (
            "RT-DETR consists of a backbone, an efficient hybrid encoder",
            "RT-DETR gồm backbone, bộ mã hóa lai hiệu quả (Efficient Hybrid Encoder) và bộ giải mã Transformer có các đầu dự đoán phụ trợ. Đặc trưng từ 3 tầng cuối {S3, S4, S5} của backbone đi vào bộ mã hóa lai (tương tác nội tầng AIFI + hợp nhất xuyên tầng CCFF), sau đó cơ chế chọn truy vấn bất định tối thiểu chọn tập truy vấn khởi tạo cho decoder tinh chỉnh lặp ra nhãn và khung bao.",
            "RT-DETRはバックボーン、効率的ハイブリッドエンコーダ、補助予測ヘッド付きTransformerデコーダで構成される。{S3, S4, S5}特徴をAIFIとCCFFで変換した後、不確実性最小クエリ選択で初期クエリを選び、デコーダが反復的にクラスと枠を最適化する。"
        ),
    ],
    "yolov7": [
        (
            "YOLOv7 surpasses all known object detectors",
            "YOLOv7 vượt mọi bộ phát hiện đối tượng đã biết về cả tốc độ lẫn độ chính xác trong dải 5–160 FPS và đạt 56.8% AP cao nhất nhóm thời gian thực ≥ 30 FPS trên GPU V100. YOLOv7-E6 đạt 55.9% AP ở 56 FPS V100, nhanh hơn SWIN-L 509% và ConvNeXt-XL 551%. Toàn bộ mô hình được huấn luyện từ đầu trên MS COCO không dùng dữ liệu hay trọng số tiền huấn luyện ngoài.",
            "YOLOv7は5〜160 FPSの範囲で既存の全検出器を上回り、V100上で30 FPS以上のリアルタイム検出器最高の56.8% APを達成した。追加データや事前学習重みを用いずMS COCOのみでゼロから学習している。"
        ),
        (
            "Real-time object detection is a very important topic",
            "Phát hiện đối tượng thời gian thực là chủ đề rất quan trọng trong thị giác máy tính (theo dõi đa đối tượng, xe tự lái, robot, y tế). Phần lớn thiết bị thực thi là CPU/GPU di động hoặc NPU. YOLOv7 được thiết kế nhằm hỗ trợ hiệu quả cả GPU di động lẫn GPU đám mây.",
            "リアルタイム物体検出は自動運転・追跡・ロボティクス等の重要基盤であり、モバイルCPU/GPUやNPUで実行される。YOLOv7はエッジからクラウドまで各種GPUでの高速動作を狙っている。"
        ),
        (
            "In most of the literature on designing the efficient architectures",
            "Trong phần lớn tài liệu thiết kế kiến trúc hiệu quả, các yếu tố chính thường chỉ là số tham số, khối lượng tính toán và mật độ tính toán. Ma và cộng sự còn phân tích chi phí truy cập bộ nhớ (tỉ lệ kênh vào/ra, số nhánh, phép toán element-wise). Dollár và cộng sự chú trọng thêm kích thước tensor đầu ra của hàm kích hoạt khi co giãn mô hình. Dựa trên phân tích đường truyền gradient của CSPVoVNet và ELAN, chúng tôi đề xuất E-ELAN nhằm mở rộng–trộn–gộp kênh mà không phá vỡ đường truyền gradient gốc.",
            "効率的アーキテクチャ設計の大半はパラメータ数・計算量・計算密度に注目してきた。Maらはメモリアクセスコスト（入出力チャネル比・分岐数・要素演算）、Dollárらは活性化テンソル要素数を重視した。本論文はELANの勾配経路解析に基づき、元の勾配経路を損なわずに学習能力を高めるE-ELANを提案する。"
        ),
        (
            "E-ELAN uses expand, shuffle, merge cardinality",
            "E-ELAN sử dụng ba thao tác mở rộng, trộn và gộp bậc lực lượng (expand, shuffle, merge cardinality) để liên tục nâng khả năng học của mạng mà không phá vỡ đường truyền gradient gốc. E-ELAN chỉ thay đổi kiến trúc bên trong khối tính toán, giữ nguyên hoàn toàn tầng chuyển tiếp (transition layer) bằng cách dùng tích chập nhóm (group convolution).",
            "E-ELANは拡張・シャッフル・カーディナリティ統合を用いて元の勾配経路を維持しつつ学習能力を高める。遷移層は変更せず、計算ブロック内にグループ畳み込みを導入する。"
        ),
    ],
    "d-fine": [
        (
            "We introduce D-FINE, a powerful real-time object detector",
            "Chúng tôi giới thiệu D-FINE, bộ phát hiện đối tượng thời gian thực mạnh mẽ đạt độ chính xác định vị vượt trội nhờ định nghĩa lại bài toán hồi quy khung bao trong các mô hình DETR. D-FINE gồm hai thành phần cốt lõi: Tinh chỉnh phân phối chi tiết (FDR) — chuyển hồi quy tọa độ cố định sang tinh chỉnh lặp các phân phối xác suất — và Tự chưng cất định vị tối ưu toàn cục (GO-LSD). D-FINE-L / X đạt 54.0% / 55.8% AP trên COCO ở 124 / 78 FPS trên GPU NVIDIA T4 (57.1% / 59.3% AP khi tiền huấn luyện trên Objects365).",
            "DETRの枠回帰タスクを再定義し卓越した位置決め精度を達成するリアルタイム検出器D-FINEを提案する。固定座標ではなく確率分布を反復精緻化するFDRと大域最適自己蒸留GO-LSDを備え、T4 GPUでL/X版が124/78 FPSにてCOCO 54.0%/55.8% APを達成した。"
        ),
    ],
    "rt-detrv2": [
        (
            "In this report, we present RT-DETRv2",
            "Trong báo cáo này, chúng tôi trình bày RT-DETRv2 — phiên bản nâng cấp của RT-DETR. Để tăng tính thực tiễn triển khai, chúng tôi đề xuất toán tử lấy mẫu rời rạc tùy chọn thay thế cho grid_sample vốn đặc thù của RT-DETR, kèm theo chiến lược tăng cường dữ liệu động và tinh chỉnh siêu tham số thích ứng theo kích cỡ giúp nâng độ chính xác mà không làm giảm tốc độ.",
            "RT-DETRを改良したRT-DETRv2を提示する。実装上の互換性を高める離散サンプリング演算子の導入に加え、動的データ拡張とスケール適応ハイパーパラメータ最適化により速度を落とさず精度を向上させた。"
        ),
    ],
    "rt-detrv3": [
        (
            "RT-DETR is the first real-time end-to-end transformer",
            "RT-DETR là bộ phát hiện Transformer đầu-cuối thời gian thực đầu tiên, song còn hạn chế về tín hiệu giám sát thưa và phân bố mẫu dương khi huấn luyện. Chúng tôi đề xuất phương pháp giám sát mẫu dương dày đặc phân cấp RT-DETRv3 giúp cải thiện rõ độ chính xác trên mọi kích cỡ mô hình: RT-DETRv3-R18 đạt 48.1% AP (+1.6%/+1.4% so với RT-DETR/v2 cùng độ trễ), còn R101 đạt 54.6% AP vượt cả YOLOv10-X.",
            "RT-DETRの疎な教師信号の課題を解決する階層的密正例教師あり学習手法RT-DETRv3を提案する。遅延を維持したままR18で48.1% AP（+1.6%/+1.4%）、R101でYOLOv10-Xを上回る54.6% APを達成した。"
        ),
        (
            "Object detection is an important fundamental problem in computer vision",
            "Phát hiện đối tượng là một bài toán nền tảng quan trọng trong thị giác máy tính, chủ yếu tập trung vào việc xác định",
            "物体検出はコンピュータビジョンにおける重要な基礎課題であり、主に画像中の"
        ),
        (
            "position and category information of objects in the image. Real-time object detection has higher requirements",
            "thông tin vị trí và nhãn loại của các đối tượng trong ảnh. Phát hiện đối tượng thời gian thực đặt ra yêu cầu cao hơn về hiệu năng thuật toán, chẳng hạn tốc độ suy luận lớn hơn 30 FPS. Nó mang lại giá trị to lớn trong các ứng dụng thực tế như xe tự lái, giám sát video và theo dõi đối tượng. Trong những năm gần đây, phát hiện đối tượng thời gian thực nhận được sự quan tâm lớn từ cả giới nghiên cứu lẫn doanh nghiệp nhờ tốc độ suy luận hiệu quả và độ chính xác vượt trội. Trong số đó, phổ biến nhất là các bộ phát hiện thời gian thực một giai đoạn dựa trên CNN như dòng YOLO ([1, 11–13, 22, 24, 26]). Tất cả đều áp dụng chiến lược gán nhãn một-cho-nhiều (one-to-many), thiết kế khung suy luận hiệu quả và dùng loại bỏ phi cực đại (NMS) để lọc các kết quả dự đoán dư thừa. Mặc dù chiến lược này làm phát sinh thêm độ trễ (additional latency), chúng đã đạt được sự cân bằng giữa độ chính xác và tốc độ.",
            "物体の位置とカテゴリ情報を取得することに焦点を当てている。リアルタイム物体検出は推論速度30 FPS超といった高いアルゴリズム性能が求められ、自動運転・映像監視・物体追跡などの実用分野で大きな価値を持つ。近年、高速な推論と高い検出精度により研究・産業の双方から注目されており、特にYOLOシリーズ（[1, 11–13, 22, 24, 26]）に代表されるCNNベースのワンステージ検出器が最も普及している。これらはいずれも一対多（one-to-many）のラベル割り当て戦略を採用し、効率的な推論フレームワークを設計した上で、非最大値抑制（NMS）を用いて重複予測結果をフィルタリングしている。この戦略は追加のレイテンシを生じさせるものの、精度と速度のトレードオフを実現している。"
        ),
    ],
    "yolov4": [
        (
            "There are a huge number of features which are said to improve",
            "Có rất nhiều kỹ thuật được đề xuất để cải thiện độ chính xác CNN. Chúng tôi kiểm chứng thực nghiệm sự kết hợp của hàng loạt tính năng, phân loại thành Bag of Freebies (chỉ tăng chi phí lúc huấn luyện) và Bag of Specials (tăng nhẹ suy luận nhưng cải thiện rõ độ chính xác) để xây dựng YOLOv4 huấn luyện được trên 1 GPU, đạt 43.5% AP (65.7% AP50) trên MS COCO ở ~65 FPS trên Tesla V100.",
            "CNN精度向上の多様な技術をBag of Freebies（学習時のみ）とBag of Specials（推論負荷小）に体系化して検証し、単一GPUで学習可能なYOLOv4を構築した。MS COCOで43.5% AP・約65 FPS（V100）を達成。"
        ),
    ],
    "yolov9": [
        (
            "Today’s deep learning methods focus on how to design",
            "Các phương pháp học sâu hiện nay tập trung thiết kế hàm mục tiêu để dự đoán tiệm cận nhãn thật, nhưng lại bỏ qua việc dữ liệu bị mất thông tin khi đi qua nhiều lớp mạng sâu (information bottleneck). Chúng tôi đề xuất Thông tin Gradient Lập trình được (PGI) để cung cấp tín hiệu gradient tin cậy khi huấn luyện cùng kiến trúc hiệu quả GELAN, giúp YOLOv9 đạt hiệu năng và hiệu suất tham số hàng đầu trên COCO.",
            "従来の深層学習は情報ボトルネックによる層通過時の情報損失を見過ごしていた。本研究では信頼できる勾配情報を供給するPGIと高効率アーキテクチャGELANを提案し、YOLOv9で優れたパラメータ効率とCOCO精度を達成した。"
        ),
    ],
    "fpn": [
        (
            "Feature pyramids are a basic component in recognition systems",
            "Kim tự tháp đặc trưng là thành phần nền tảng để nhận dạng vật thể đa tỉ lệ. Chúng tôi khai thác cấu trúc phân tầng kim tự tháp vốn có của mạng tích chập sâu để xây dựng Mạng Kim tự tháp Đặc trưng (FPN) qua đường nối từ trên xuống (top-down) và liên kết ngang (lateral connections), giúp tăng vọt độ chính xác phát hiện vật thể nhỏ với chi phí phát sinh rất thấp.",
            "特徴ピラミッドは多様なスケールの物体検出に不可欠である。深層CNN本来の階層構造とトップダウン経路・横方向結合を用いたFeature Pyramid Network（FPN）により、わずかな追加コストで微小物体検出を大幅改善した。"
        ),
    ],
    "snip": [
        (
            "An analysis of different techniques for recognizing and detecting",
            "Bài báo phân tích các kỹ thuật phát hiện đối tượng dưới sự biến thiên kích thước cực đoan. Vì vật thể nhỏ khó nhận diện ở ảnh thu nhỏ còn vật thể lớn khó nhận diện ở ảnh phóng to, chúng tôi đề xuất SNIP — chuẩn hóa tỉ lệ cho kim tự tháp ảnh bằng cách lan truyền ngược chọn lọc gradient theo kích thước đối tượng tương ứng từng tỉ lệ.",
            "極端なスケール変動下での物体検出手法を分析し、画像スケールに応じて適正サイズの物体の勾配のみを選択的に逆伝播させる学習手法SNIPを提案する。"
        ),
    ],
    "efficientdet": [
        (
            "Model efﬁciency has become increasingly important in computer vision",
            "Hiệu quả mô hình ngày càng trở nên thiết yếu trong thị giác máy tính. Chúng tôi đề xuất hai cải tiến then chốt: mạng kim tự tháp đặc trưng hai chiều có trọng số (BiFPN) và phương pháp co giãn kép đồng bộ (compound scaling) độ phân giải, độ sâu và độ rộng. EfficientDet-D7 đạt 55.1 AP trên COCO test-dev với 77M tham số và 410B FLOPs — nhỏ hơn 4–9× và ít FLOPs hơn 13–42× các bộ phát hiện trước.",
            "重み付き双方向特徴ピラミッド（BiFPN）と解像度・深さ・幅を統一的に拡張する複合スケーリングを提案する。EfficientDet-D7はCOCO test-devで55.1 APを達成し、従来比で4〜9倍小型・13〜42倍省計算量を実現した。"
        ),
    ],
    "tridentnet": [
        (
            "Scale variation is one of the key challenges in object detection",
            "Biến thiên tỉ lệ là một trong những thách thức lớn nhất của phát hiện đối tượng. Chúng tôi thiết kế TridentNet gồm các nhánh song song chia sẻ trọng số nhưng dùng độ giãn tích chập (dilation rate) khác nhau để tạo vùng tiếp nhận đa tỉ lệ đồng nhất, đạt 48.4 mAP đơn mô hình trên COCO với backbone ResNet-101.",
            "スケール変動への対処として、重み共有かつ異なるdilation率を持つ並列分岐で均一な受容野を提供するTridentNetを提案し、ResNet-101単一モデルでCOCO 48.4 mAPを達成した。"
        ),
    ],
    "detr": [
        (
            "Abstract. We present a new method that views object detection",
            "Chúng tôi đề xuất DETR — xem phát hiện đối tượng là bài toán dự đoán trực tiếp một tập hợp bằng kiến trúc Transformer và phép khớp song phương Hungarian, qua đó loại bỏ hoàn toàn các thành phần thủ công như sinh anchor và hậu xử lý NMS.",
            "物体検出を直接的な集合予測問題として捉え、Transformerとハンガリアン法によりアンカー生成やNMS後処理を完全排除するDETRを提案する。"
        ),
    ],
    "deformable-detr": [
        (
            "DETR has been recently proposed to eliminate the need",
            "DETR gốc hội tụ rất chậm và hạn chế ở vật thể nhỏ do độ phức tạp tính toán bậc hai của attention toàn ảnh. Deformable DETR thay bằng cơ chế chú ý biến dạng đa tỉ lệ — chỉ tập trung vào một tập nhỏ điểm lấy mẫu quan trọng quanh điểm tham chiếu — giúp hội tụ nhanh hơn 10× và cải thiện rõ độ chính xác vật thể nhỏ.",
            "DETRの収束の遅さと小物体性能の低さを解決するため、参照点周辺の少数サンプリング点のみに注目するマルチスケール変形アテンションを提案するDeformable DETRにより、10倍高速な収束と高精度化を実現した。"
        ),
    ],
    "dab-detr": [
        (
            "We present in this paper a novel query formulation",
            "Chúng tôi đề xuất DAB-DETR định nghĩa truy vấn (query) dưới dạng tọa độ khung neo động 4D (x, y, w, h) cập nhật lặp theo từng lớp giải mã. Biểu diễn hình học tường minh này giúp bản đồ attention bám sát cả vị trí lẫn kích thước vật thể, tăng rõ tốc độ hội tụ và AP so với DETR.",
            "DETRのクエリを各デコーダ層で反復更新する動的4Dアンカーボックス(x, y, w, h)として定式化するDAB-DETRにより、物体サイズと位置に応じた注意機構を実現し収束と精度を大幅に向上させた。"
        ),
    ],
    "dino": [
        (
            "Abstract. We present DINO (DETR with Improved deNoising anchOr boxes)",
            "DINO (DETR cải tiến khung neo khử nhiễu) nâng cấp mạnh mẽ cả hiệu năng lẫn tốc độ hội tụ của họ DETR nhờ ba kỹ thuật: huấn luyện khử nhiễu đối nghịch (CDN), chọn truy vấn hỗn hợp khởi tạo khung neo và cơ chế look-forward-twice. Với ResNet-50 đa tỉ lệ trên COCO, DINO đạt 49.4 AP sau 12 epoch và 51.3 AP sau 24 epoch (+6.0 / +2.7 AP so với DN-DETR).",
            "対照的デノイジング学習（CDN）・混合クエリ選択・Look-Forward-Twice方式を備えたDINOを提案する。ResNet-50マルチスケール特徴によりCOCOで12エポック49.4 AP・24エポック51.3 APを達成し、DN-DETRを大きく上回った。"
        ),
    ],
}

total_updated = 0
for slug, entries in CURATED.items():
    p = os.path.join("public", "papers", "demo", slug, "analysis.json")
    if not os.path.exists(p):
        print(f"MISSING {p}")
        continue
    data = json.load(open(p, encoding="utf-8"))
    recs = data.get("paragraphRecords", [])
    hits = 0
    for anchor, vi, ja in entries:
        a_norm = norm(anchor)[:48]
        matched = False
        for r in recs:
            if a_norm in norm(r.get("text", "")):
                tr = r.get("translations")
                if not isinstance(tr, dict):
                    tr = {}
                tr["vi"] = vi
                tr["ja"] = ja
                r["translations"] = tr
                # Sửa nhãn mục cho đoạn nối cột đầu trang 1 của RT-DETRv3 (từ Abstract -> 1. Introduction)
                if slug == "rt-detrv3" and a_norm.startswith("position and category information"):
                    r["section"] = "1. Introduction"
                hits += 1
                matched = True
                break
        if not matched:
            print(f"  WARN [{slug}] no match for: {anchor[:55]!r}")
    with open(p, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    print(f"OK [{slug}]: updated {hits}/{len(entries)} curated paragraph translations")
    total_updated += hits

print(f"TOTAL UPDATED: {total_updated}")
