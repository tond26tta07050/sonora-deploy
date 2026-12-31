# SONORA — Dự án chính thức (Blueprint 2.1)

Web app (PWA) **lưu, nghe và chia sẻ âm nhạc cho creator** — beat, demo, tác phẩm của chính mình. Nghe nhạc qua link không cần đăng ký; phát nền trên iPhone khóa màn hình (player 1 thẻ `<audio>` + Media Session, không Web Audio — mục 8).

## Cấu trúc repo (mục 6)

```
sonora/
├── apps/
│   ├── web/        Next.js 16 — UI kính mờ iOS 27 (mục 5) + API /api/v1 (mục 11)
│   └── worker/     Node + FFmpeg (Docker) — chuyển mã AAC/FLAC, tải lại tối đa 3 lần (mục 7)
├── packages/
│   └── shared/     Zod schema dùng chung: quality, track, upload, share-link (mục 7, 11)
├── supabase/
│   ├── migrations/ 001_init.sql — schema + RLS (mục 10, 12)
│   └── tests/      rls_tests.sql — kiểm thử quyền riêng tư
├── vercel.json     Deploy Vercel (region sin1, header bảo mật, cache SW)
├── .env.example    Toàn bộ biến môi trường cần điền
└── DEPLOY.md       Hướng dẫn triển khai chính thức từng bước
```

Bản mẫu một-file chạy độc lập (demo nhanh không cần backend) nằm ở thư mục anh em `sonora-prototype/`.

## Chạy local

```bash
npm install
cp .env.example apps/web/.env.local   # điền khóa Supabase/R2 để dùng dữ liệu thật; để trống = demo
npm run dev                            # http://localhost:3000
```

Production: `npm run build && npm run start`. Worker: `cd apps/worker && docker build -t sonora-worker . && docker run --env-file .env sonora-worker`.

## Trạng thái triển khai

- ✅ Build production Next.js 16.5.3 thành công; mọi route `/`, `/library`, `/studio`, `/search`, `/settings`, `/shared/[token]` và 13 endpoint `/api/v1/*` hoạt động.
- ✅ Player: queue/shuffle/repeat, waveform tua, 4 mức chất lượng, Media Session màn hình khóa, mini-player nổi (mục 5, 8).
- ✅ PWA: manifest + icon 192/512/maskable, service worker chỉ cache khung app, hướng dẫn cài iPhone.
- ✅ Upload thật qua API: kiểm tra 200 MB + quota 5 GB, URL PUT ký sẵn lên R2; worker ffprobe/chuyển mã/waveform/loudness.
- ✅ Chia sẻ: token ngẫu nhiên, DB chỉ lưu hash SHA-256, hết hạn/thu hồi báo rõ.
- ⚠️ UI hiện đọc/ghi lớp demo `localStorage` (`src/lib/store.ts`); nối UI với phiên đăng nhập Supabase Auth là bước cuối trước khi mở beta — xem mục cuối `DEPLOY.md`.
- ☐ Kiểm tra go/no-go phát nền iPhone 30 phút/5 bài (mục 14) trên thiết bị thật sau khi deploy.

## Deploy

Xem **[DEPLOY.md](DEPLOY.md)** — Supabase → R2 → Vercel → worker Fly.io, kèm checklist kiểm thử.
