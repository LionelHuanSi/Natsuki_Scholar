# Natsuki Scholar

Ứng dụng Next.js hỗ trợ tìm bài báo trên arXiv, đọc PDF và dịch đoạn được chọn theo ngữ cảnh.

## Chạy ứng dụng

Yêu cầu Node.js và npm. Tạo `.env.local` từ `.env.example`, sau đó điền Gemini API key do bạn quản lý để bật phân tích chủ đề và dịch. Key chỉ được đọc ở API phía máy chủ; không đưa key vào mã frontend hoặc commit lên Git.

```powershell
npm ci
Copy-Item .env.example .env.local
# Điền GEMINI_API_KEY trong .env.local
npm run dev
```

Mở `http://localhost:3000`. Demo “Real-Time Object Detection” dùng dữ liệu chuẩn bị sẵn, không gọi Gemini để tìm chủ đề. Chủ đề khác dùng Gemini để lập nhóm truy vấn rồi lấy metadata/abstract từ arXiv. Khi mở PDF arXiv, ứng dụng tải và trích văn bản theo yêu cầu; PDF tải lên được lưu trong vùng riêng của máy chủ.

## Chuẩn bị dữ liệu demo

Danh sách 16 bài được khai báo và đối chiếu với arXiv trong `scripts/process_arxiv_demo.py`. Script tải PDF tạm thời, trích văn bản và ảnh bằng PyMuPDF, rồi ghi `analysis.json` và thư mục `images` vào `public/papers/demo/<slug>/`.

```powershell
python -m pip install -r scripts/requirements-pdf.txt
python scripts/process_arxiv_demo.py
```

Việc trích xuất tự động chưa được hiệu đính học thuật. Đọc `extraction.status`, `verified` và `reuseRightsNote` trong JSON trước khi dùng hoặc phân phối nội dung. Hàng số liệu không được nối vào đoạn văn; các bảng nhận diện được lưu thành ảnh crop để giữ bố cục gốc, chưa được chuyển thành ô dữ liệu có cấu trúc. Dịch VI/JA được tạo và lưu cache khi người dùng yêu cầu; dự án chưa tạo sẵn bản dịch cho toàn bộ đoạn.

## Kiểm tra

```powershell
npx tsc --noEmit
npm run build
```
