# Hướng dẫn lấy API key cho tính năng Dịch / Chú giải ngữ cảnh
（文脈翻訳・解説機能のための API キー設定ガイド）

> **Không bắt buộc.** Từ Phase 2, MVP mặc định dùng **AI giả lập chạy offline** (xem README). Chỉ làm theo hướng dẫn này
> khi muốn so sánh với một LLM thật — để trống `LLM_API_KEY` thì app tự quay về AI giả lập.

Tính năng bôi đen để **Dịch** (翻訳) và **Giải thích** (解説) có thể gọi một LLM qua API tương thích OpenAI.
Key chỉ nằm ở server (file `.env`), **không bao giờ** lộ ra trình duyệt và **không được commit** lên GitHub.

> Mỗi thành viên nên tự tạo key riêng: quota miễn phí tính theo key, dùng chung một key rất dễ bị giới hạn (429).
> （各メンバーが自分のキーを作成してください。無料枠はキーごとに計算されます。）

---

## 1. Lấy key Groq (khuyến nghị — miễn phí, không cần thẻ)

1. Vào https://console.groq.com/keys và đăng nhập bằng Google hoặc GitHub.
2. Bấm **Create API Key**, đặt tên tùy ý (ví dụ `natsuki-dev`).
3. Copy chuỗi bắt đầu bằng `gsk_...`. Chuỗi này **chỉ hiện một lần**, hãy lưu lại ngay.

Giới hạn miễn phí tham khảo: khoảng 30 request/phút, 1.000 request/ngày (có thể thay đổi, xem trang Groq).
Mỗi lần bôi đen hoặc đổi tab Dịch ↔ Giải thích tốn 1 request (kết quả trùng sẽ lấy từ cache).

## 2. Tạo file `.env`

Ở thư mục gốc dự án:

```bash
# macOS / Linux / Git Bash
cp .env.example .env

# Windows PowerShell
Copy-Item .env.example .env
```

Mở `.env` và điền key vào dòng `LLM_API_KEY`:

```env
LLM_BASE_URL=https://api.groq.com/openai/v1
LLM_MODEL=openai/gpt-oss-120b
LLM_API_KEY=gsk_xxxxxxxxxxxxxxxxxxxxxxxx

LLM_TIMEOUT_MS=30000
LLM_TEMPERATURE=0.2
```

## 3. Chạy và kiểm tra

```bash
npm install
npm run dev
```

**Phải tắt và chạy lại `npm run dev` mỗi khi sửa `.env`** — Next.js chỉ đọc biến môi trường lúc khởi động.

Mở http://localhost:3000 → chọn từ khóa → mở một bài báo → bôi đen một câu.
Nếu panel bên phải hiện chữ chạy dần (streaming) là đã kết nối thành công.

## 4. Xử lý lỗi thường gặp（よくあるエラー）

| Thông báo / mã lỗi | Nguyên nhân | Cách xử lý |
|---|---|---|
| Thông báo chưa cấu hình key (`NO_KEY`) | `.env` không có `LLM_API_KEY` hoặc chưa khởi động lại | Kiểm tra `.env` nằm ở thư mục gốc, rồi chạy lại `npm run dev` |
| API key không hợp lệ (`AUTH`, HTTP 401/403) | Key sai, bị thu hồi hoặc copy thiếu ký tự | Tạo key mới trên Groq |
| Chạm giới hạn miễn phí (`QUOTA`, HTTP 429) | Gửi quá nhiều request trong thời gian ngắn | Đợi 1 phút, hoặc dùng key riêng / nhà cung cấp khác |
| Không tìm thấy model (HTTP 404) | `LLM_MODEL` không tồn tại ở nhà cung cấp đang dùng | Sửa `LLM_MODEL` đúng tên model của nhà cung cấp |
| AI phản hồi quá lâu (`TIMEOUT`) | Đoạn bôi đen quá dài hoặc mạng chậm | Bôi đoạn ngắn hơn hoặc tăng `LLM_TIMEOUT_MS` |
| Không kết nối được (`NETWORK`) | Mất mạng, `LLM_BASE_URL` sai, mạng trường chặn | Kiểm tra mạng và URL |

## 5. Nhà cung cấp khác (tùy chọn)

Chỉ cần đổi 3 dòng `LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY` (chi tiết trong `.env.example`):

| Nhà cung cấp | Lấy key | `LLM_BASE_URL` | Ghi chú |
|---|---|---|---|
| Google Gemini | https://aistudio.google.com/apikey | `https://generativelanguage.googleapis.com/v1beta/openai` | Tiếng Việt tốt, quota ngày thấp |
| OpenRouter | https://openrouter.ai/keys | `https://openrouter.ai/api/v1` | Nhiều model `:free` |
| Ollama (local) | Không cần key — cài https://ollama.com/download | `http://localhost:11434/v1` | Offline, cần máy đủ mạnh; `LLM_API_KEY` điền giá trị bất kỳ |

## 6. Lưu ý bảo mật（セキュリティ）

- `.env` đã nằm trong `.gitignore`. **Không** đổi tên thành file khác để commit, **không** dán key vào code, Slack/Messenger hay ảnh chụp màn hình.
- Lỡ để lộ key: vào trang quản lý key của nhà cung cấp, **xóa (revoke) key đó** rồi tạo key mới.
- Trước khi commit, chạy `git status` và chắc chắn không có `.env` trong danh sách.
