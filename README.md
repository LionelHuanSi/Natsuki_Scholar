# Natsuki Scholar (菜月) — MVP Phase 2

Không gian làm việc giúp sinh viên mới làm nghiên cứu: biến một ý tưởng sơ khai thành **bản đồ từ khóa học thuật**, gợi ý **bài báo nền tảng**, rồi **đọc – bôi đen – hiểu** ngay tại chỗ mà không phải chuyển tab.

> **Không cần API key, không tốn phí.** Mọi tính năng "AI" chạy bằng **AI giả lập** (mock AI) phía server: có độ trễ mạng, stream từng chữ, có thể hủy, có thể giả lập lỗi — trải nghiệm giống hệt khi nối LLM thật.

## Chạy ứng dụng

```bash
npm ci
npm run dev          # mở http://localhost:3000
```

Không cần file `.env`. Nếu muốn so sánh với LLM thật cho phần giải thích ngữ cảnh, xem `.env.example` và `docs/HUONG_DAN_API_KEY.md` (tùy chọn).

## Luồng sử dụng

| Màn hình | Nội dung |
|---|---|
| **Khởi tạo** | Nhập ý tưởng (VI/JA/EN) hoặc tải PDF. AI giả lập stream từng bước suy luận và các khái niệm nhận diện được. Ý tưởng ngoài phạm vi dữ liệu → gợi ý chủ đề thay thế. |
| **Bản đồ từ khóa** | Cây 3 cấp (đề tài → từ khóa → bài báo). Có lọc năm công bố (Tất cả / 5 năm gần đây / Tùy chọn), độ liên quan tối thiểu, nút đặt lại, thu gọn/mở từng nhánh, zoom bằng cuộn chuột 50–200%, kéo thả, căn giữa. Bảng bên phải: thẻ giải thích thuật ngữ EN/JA/VI cho người mới và danh sách bài báo đề xuất. |
| **Không gian đọc** | 3 cột: *từ khóa & bài báo* · *trình đọc* · *giải thích / dịch / lịch sử*. Bôi đen → nút nổi "Giải thích ngữ cảnh / Dịch". Kết quả tách rõ khối **Nguyên văn** và khối **AI**, có Copy, nhãn `[Nguồn: Đoạn X · Mục Y]` bấm để cuộn về đoạn gốc và tô vàng 3 giây. Lưu giải thích (chống trùng). |
| **Lịch sử giải thích** | Mới nhất lên đầu, tìm kiếm, lọc theo bài báo, ghi chú cá nhân (≤ 2.000 ký tự), xóa, mở lại đúng bài và đúng đoạn. |

Nút ☀/☾ trên header chuyển chế độ Sáng/Tối (mặc định Sáng, nhớ qua LocalStorage). Nút ⚙ mở bảng **Giả lập AI** để tái hiện mạng chậm hoặc lỗi 503 khi demo.

## AI giả lập hoạt động thế nào

| API | Giả lập | Dữ liệu dùng |
|---|---|---|
| `POST /api/research` | Chấm điểm ý tưởng theo từ điển khái niệm VI/JA/EN của từng chủ đề, stream NDJSON các bước | `src/server/mockAi/topicAnalyzer.ts` |
| `GET /api/topics/:key`, `GET /api/papers/:id` | Trả thẻ bài báo trước, toàn văn khi mở đọc (lazy load) | `Mock_Data/topics.json`, `public/papers/demo/*/analysis.json`, `src/repositories/` |
| `POST /api/term` | Định nghĩa dễ hiểu + ví dụ + thuật ngữ liên quan | `src/data/keywordInsights.ts`, `src/data/glossary.ts` (48 thuật ngữ × 3 ngôn ngữ) |
| `POST /api/context` (explain) | Phân loại câu (đóng góp / hạn chế / kết quả / phương pháp / bối cảnh), rút trích tên mô hình, chỉ số, bộ dữ liệu, thuật ngữ; xác định vai trò của mục; liên kết đoạn trước/sau; hỗ trợ "đơn giản hơn / sâu hơn / ví dụ / tóm tắt / so sánh / vì sao" và câu hỏi tự do | `src/server/mockAi/contextEngine.ts` |
| `POST /api/context` (translate) | Bộ nhớ dịch cấp câu (như công cụ CAT) → dịch thuật ngữ → bản dịch tham khảo | `src/data/translationMemory.ts` (37 câu VI/JA) |

Độ trễ dao động ±25%, phản hồi stream theo cụm 1–3 từ. Header `x-mock-latency` / `x-mock-fail` (do bảng ⚙ gửi) điều khiển tốc độ và lỗi. Khi có `LLM_API_KEY`, `/api/context` tự chuyển sang LLM thật.

## Kịch bản demo PV2 (~5 phút)

1. **Khởi tạo** → bấm ví dụ *"Phát hiện đối tượng theo thời gian thực cho camera giao thông"* → xem AI stream 4 bước + khái niệm.
2. **Bản đồ từ khóa**: chọn *Real-Time Detection Transformer* → thẻ thuật ngữ EN/JA/VI (có khung chờ tải). Lọc *5 năm gần đây*, kéo độ liên quan lên 85% → cây co lại; kéo 100% → trạng thái rỗng → *Xóa bộ lọc*. Thu gọn một nhánh, cuộn chuột để zoom.
3. **Đọc ngay** *DETRs Beat YOLOs…* → không gian đọc 3 cột, thẻ bài đang đọc được làm nổi bật.
4. Bôi đen câu *"However, we observe that … affected by the NMS."* → **Giải thích ngữ cảnh** → bấm *Cho ví dụ* → bấm nhãn `[Nguồn: …]` để nhảy về đoạn gốc.
5. Tab **Dịch** → bản dịch tiếng Việt; đổi **JA** → dịch lại sang tiếng Nhật. **Copy trích dẫn**.
6. **Lưu giải thích** → bấm lần nữa (báo trùng) → tab **Lịch sử** → thêm ghi chú → tìm kiếm.
7. Chuyển **Chế độ Tối**, tải lại trang (giữ nguyên) → **Lịch sử giải thích** → *Mở lại đoạn này*.
8. ⚙ bật *lỗi 503* → bôi đen một câu khác → thấy lỗi thân thiện → **Thử lại**.
9. (Tùy chọn) Chủ đề *"Nhận diện sâu bệnh nông nghiệp đa loài…"* → đọc bài Pest-RTDetr với bố cục tạp chí 2 cột, xem PDF gốc.

## Kiểm tra

```bash
npm run validate:data   # schema dữ liệu: năm 1990–2026, relevanceScore 0–100, đủ analysis.json
npx tsc --noEmit
npm run build
# Kiểm thử E2E (cần Chrome; chạy song song với `npm run dev`):
CHROME_PATH=/usr/bin/google-chrome npm run test:e2e
```

`tests/e2e/flow.mjs` chạy toàn luồng khám phá → lọc → đọc → bôi đen → giải thích → nhảy nguồn → dịch → lưu → lịch sử → theme → lỗi/thử lại (37 bước kiểm tra). `tests/e2e/edge.mjs` kiểm tra trường hợp biên: bấm từ khóa liên tục, bấm Lưu liên tục, đổi vùng chọn giữa chừng, mất mạng, mạng chậm, vùng chọn quá ngắn/dài, PDF tải lên, bố cục 1280/1440px (15 bước).

## Chuẩn bị dữ liệu demo (tham khảo)

16 bài báo chủ đề phát hiện đối tượng được trích xuất bằng `scripts/process_arxiv_demo.py` (PyMuPDF) vào `public/papers/demo/<slug>/`. Văn bản trích tự động chưa được hiệu đính; trình đọc lọc bớt nhiễu (nhãn trục biểu đồ, dòng arXiv). Sau khi thêm bài mới, chạy `npm run validate:data -- --fix` để tính `relevanceScore`.

## Cấu trúc chính

```
src/app/api/            API (AI giả lập, dữ liệu, xử lý PDF)
src/server/             catalog dữ liệu + engine AI giả lập + runtime (độ trễ, stream, lỗi)
src/data/               từ điển thuật ngữ, thẻ từ khóa, bộ nhớ dịch, điểm liên quan
src/services/           FilterService (lọc/đề xuất), HistoryStore, AiClient, TopicClient, SelectionContextService
src/components/app/     các màn hình và thành phần giao diện Phase 2
src/lib/                schema dữ liệu, theme, hook giải thích ngữ cảnh, tiện ích DOM trình đọc
```
