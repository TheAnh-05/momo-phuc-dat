# Chia Tiền Phòng (Duy · Tiến · Bảo · Anh)

Web tính tiền, chia tiền mua chung và tự động bù trừ nợ cho 4 thành viên trong phòng.

- **Chạy local không cần cài DB:** tự động lưu bằng `localStorage` để dùng thử ngay.
- **Đồng bộ 4 máy realtime trên Vercel:** chỉ cần thêm 2 biến môi trường Supabase (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).

## Chạy thử ở máy (local)

```bash
npm install
npm run dev
```

## Deploy lên Vercel + Supabase (miễn phí, 3 bước)

1. **Tạo bảng trên Supabase:**
   - Tạo project miễn phí tại [supabase.com](https://supabase.com).
   - Mở **SQL Editor** → dán toàn bộ nội dung file `supabase/schema.sql` → bấm **Run**.
   - Vào **Project Settings → API**, copy `Project URL` và `anon public key`.

2. **Deploy FE lên Vercel:**
   - Đẩy thư mục này lên GitHub rồi import vào [vercel.com](https://vercel.com) (hoặc chạy `npx vercel`).
   - Trong **Vercel → Project Settings → Environment Variables**, thêm 2 biến:
     - `VITE_SUPABASE_URL` = Project URL của bạn
     - `VITE_SUPABASE_ANON_KEY` = anon public key của bạn
   - Bấm **Redeploy**.

3. **Dùng chung:**
   - Gửi link Vercel cho cả 4 người (Duy, Tiến, Bảo, Anh). Ai nhập giao dịch thì 3 máy còn lại tự cập nhật ngay.
