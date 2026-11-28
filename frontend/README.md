# Quản lý quầy bia — Frontend

Giao diện React + TypeScript + Vite nằm trong `frontend/`, kết nối tới REST API trong `backend/` theo [docs/srs.md](../docs/srs.md) và [docs/api.md](../docs/api.md).

## Chạy ứng dụng

Yêu cầu Node.js 20.19+ hoặc 22.12+.

```sh
cd frontend
npm install
cp .env.example .env
npm run dev
```

* Mặc định `.env.example` đặt `VITE_API_URL=http://localhost:3000/api` (và `VITE_USE_MOCK=false`) để gọi backend chạy local ở cổng 3000. Nếu không đặt `VITE_API_URL`, frontend gọi `/api` và Vite dev server proxy sang `http://localhost:3000`.
* Khi triển khai lên Vercel, đặt Root Directory là `frontend` và cấu hình biến môi trường `VITE_API_URL=https://<tên-dịch-vụ>.onrender.com/api`.
* Có thể đặt `VITE_USE_MOCK=true` để chạy giao diện demo với dữ liệu giả lưu trong trình duyệt (`localStorage`).
* Kiểm tra kiểu và build production: `npm run typecheck`, `npm run build` (tạo thư mục `dist/`).

## Tài khoản mẫu (mật khẩu `123456`)

* Nhân viên quầy: `lan@biahoi.vn`, `minh@biahoi.vn`
* Quản lý ca: `hung@biahoi.vn` (PIN duyệt: `1234`)
* Chủ quán: `hoa@biahoi.vn` (PIN duyệt: `9999`)
* Tài khoản bị khóa: `khoa@biahoi.vn`
