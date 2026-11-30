# Task 03 — Mobile WebAR (AR Đặt Sofa Vào Phòng Thật)

Ứng dụng web tập trung riêng cho **Task 03: AR trên điện thoại (3D Decor Nội thất)** sử dụng `@google/model-viewer` để hiển thị mô hình sofa 3D (`public/models/sofa.glb`, tỉ lệ 1:1 chuẩn mét, hỗ trợ 5 phiên bản màu nhung) và đặt trực tiếp vào không gian thật qua camera trên cả **iPhone (iOS AR Quick Look)** và **Android (WebXR / Google Scene Viewer)**.

- **Phụ trách**: Trịnh Xuân Thống (Nhóm: Vũ Đình Duy • Trịnh Xuân Thống • Vũ Thị Ngọc Quỳnh)
- **Deadline**: 11/12/2026
- **Model 3D**: GlamVelvetSofa © 2021 Wayfair, giấy phép [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

## Chạy local & mở HTTPS ra ngoài để test điện thoại

1. Cài dependencies:
   ```bash
   npm install
   ```

2. Chạy Vite dev server (cổng `5173`):
   ```bash
   npm run dev
   ```

3. Mở HTTPS Tunnel công khai (bắt buộc để Safari / Chrome trên điện thoại cấp quyền Camera AR):
   ```bash
   npm run tunnel
   ```
   Copy đường link `https://xxxx.trycloudflare.com` mở trực tiếp trên điện thoại hoặc mở trên máy tính rồi quét mã QR.

4. Kiểm tra TypeScript & build production:
   ```bash
   npm run build
   ```
