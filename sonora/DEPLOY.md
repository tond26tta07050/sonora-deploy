# SONORA — Triển khai chính thức (Vercel + Supabase + Cloudflare R2 + Worker FFmpeg)

Tài liệu này đưa dự án `sonora/` (Blueprint 2.1, mục 6) lên production. Kiến trúc:

```
[Vercel: Next.js apps/web + /api/v1] ──► [Supabase: Postgres + RLS + Auth]
        │  URL ký sẵn (PUT/GET)               ▲ poll bảng uploads
        ▼                                     │
[Cloudflare R2: bucket riêng tư] ◄── [Worker FFmpeg (Docker, chạy liên tục)]
```

- **Web/API** chạy trên Vercel (serverless, HTTPS sẵn — bắt buộc cho PWA + Media Session).
- **Dữ liệu** ở Supabase (Postgres, RLS theo mục 10/12).
- **File âm thanh** ở R2 bucket riêng tư; trình duyệt upload thẳng bằng URL ký sẵn, **không** đi qua server Next.js.
- **Worker** là container Node + FFmpeg chạy liên tục (không chạy trên Vercel được) — deploy lên Fly.io / Railway / Render / VPS.

> Trạng thái hiện tại: code đã build production thành công (`npm run build` ✅). Nếu **chưa** điền khóa thật, app tự chạy chế độ demo (dữ liệu mẫu trên trình duyệt). Điền khóa ở Bước 1–3 là API chuyển sang dữ liệu thật.

---

## Bước 0 — Chuẩn bị tài khoản (miễn phí để bắt đầu)

1. [Vercel](https://vercel.com) — gói Hobby đủ cho beta kín.
2. [Supabase](https://supabase.com) — gói Free (500 MB Postgres, 1 GB storage; file nhạc nằm ở R2 nên đủ dùng).
3. [Cloudflare](https://dash.cloudflare.com) — bật **R2** (10 GB miễn phí/tháng, không phí băng thông egress).
4. [Fly.io](https://fly.io) **hoặc** Railway/Render — để chạy worker Docker. (Có thể làm sau; web vẫn chạy thiếu worker, chỉ là upload sẽ không được chuyển mã.)

## Bước 1 — Supabase

1. Tạo project mới (region gần nhất: **Singapore**).
2. Vào **SQL Editor → New query**, dán toàn bộ `supabase/migrations/001_init.sql` → **Run**. Kiểm tra bảng `tracks`, `audio_assets`, `share_links`… đã tạo và RLS đã bật.
3. **Project Settings → API**: lấy `Project URL`, `anon public key`, `service_role key`.
4. **Authentication → Providers → Email**: bật. **Authentication → URL Configuration**: thêm Redirect URLs:
   - `http://localhost:3000/**`
   - `https://<-domain-vercel-của-bạn>/**`
5. Tạo tài khoản beta đầu tiên (Authentication → Users → Add user) để test.

## Bước 2 — Lưu trữ file: Cloudflare R2 **hoặc** Supabase Storage (không cần thẻ)

Chỉ cần **một** trong hai phương án dưới đây (code dùng chung giao thức S3, đổi biến môi trường là chuyển được):

### Phương án A — Cloudflare R2 (chính thức khi có thẻ tín dụng)
1. **R2 → Create bucket** tên `sonora-private` (để **Public access tắt** — bucket riêng tư).
2. **R2 → Manage R2 API Tokens → Create token**: quyền **Object Read & Write**, áp dụng cho bucket trên. Lưu `Access Key ID`, `Secret Access Key`, và `Account ID` (hiện ở trang tổng quan R2).

### Phương án B — Supabase Storage S3 (không thẻ tín dụng, dùng cho beta)
1. **Storage → New bucket**: tên `sonora-private`, **Public bucket = OFF** (riêng tư).
2. **Storage → S3 Configuration**: bật S3 protocol, copy **Endpoint** (`https://<project-ref>.storage.supabase.co/storage/v1/s3`) và **Region** của project.
3. **Storage → S3 Configuration → Access keys → Generate**: lưu `Access Key ID` + `Secret Access Key` (chỉ dùng ở server).
4. Điền vào env (Bước 3): `R2_ENDPOINT`, `R2_REGION`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `S3_FORCE_PATH_STYLE=true`, `R2_BUCKET_NAME=sonora-private`.
   Dung lượng free của Supabase Storage có giới hạn — đủ cho beta kín; khi có thẻ chỉ cần đổi sang R2, không sửa code.

## Bước 3 — Biến môi trường

Copy `.env.example` làm chuẩn. Nơi đặt:

| Nơi | File / vị trí |
|---|---|
| Chạy local | `apps/web/.env.local` (copy từ `.env.example` ở thư mục gốc) |
| Vercel | Dashboard project → Settings → Environment Variables (Production + Preview) |
| Worker | `apps/worker/.env` khi chạy Docker local, hoặc secrets của Fly/Railway khi deploy |

```bash
NEXT_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>   # chỉ server, tuyệt đối không NEXT_PUBLIC_
R2_ACCOUNT_ID=<account-id>
R2_ACCESS_KEY_ID=<access-key>
R2_SECRET_ACCESS_KEY=<secret-key>
R2_BUCKET_NAME=sonora-private
NEXT_PUBLIC_APP_URL=<url-web-của-bạn>
USER_QUOTA_BYTES=5368709120
SIGNED_URL_TTL_SECONDS=7200
```

## Bước 4 — Deploy web lên Vercel

Repo hiện chưa có remote. Đẩy lên GitHub trước:

```bash
cd sonora
git init && git add -A && git commit -m "SONORA v2.1 — production scaffold"
git branch -M main
# tạo repo trống trên GitHub tên "sonora", rồi:
git remote add origin https://github.com/<bạn>/sonora.git
git push -u origin main
```

Trên [Vercel Dashboard](https://vercel.com/new): **Add New → Project → Import** repo `sonora`, đặt:

- **Root Directory:** `apps/web`
- **Framework:** Next.js (tự nhận)
- **Environment Variables:** thêm toàn bộ ở Bước 3
- Bấm **Deploy**

> Cách thay thế: để Root Directory = `/` và dùng `vercel.json` ở thư mục gốc (đã khai báo build workspace + output `apps/web/.next`, region `sin1`). Đừng đặt cả hai cách cùng lúc.

Sau khi deploy: mở URL `https://<project>.vercel.app`, kiểm tra `/api/v1/tracks` trả `mode:"live"`. Test cài PWA trên điện thoại (iPhone: Chia sẻ → Thêm vào Màn hình chính) và **kiểm tra go/no-go mục 8/14**: phát 5 bài/30 phút, khóa màn hình — nhạc không dừng, điều khiển màn hình khóa hoạt động.

## Bước 5 — Deploy worker FFmpeg

Worker poll bảng `uploads` mỗi 5 giây, tải master từ R2, chuyển mã AAC 128/256/320 + FLAC (chỉ khi nguồn lossless), waveform + loudness, thử tối đa 3 lần/job.

**Fly.io (khuyến nghị):**

```bash
cd apps/worker
fly launch --no-deploy --dockerfile Dockerfile --name sonora-worker --region sin
fly secrets set NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... \
  R2_ACCOUNT_ID=... R2_ACCESS_KEY_ID=... R2_SECRET_ACCESS_KEY=... R2_BUCKET_NAME=sonora-private
fly deploy
fly logs        # theo dõi job: [done] upload=... track=...
```

**Local bằng Docker (để test):**

```bash
cd apps/worker
cp ../../.env.example .env   # điền khóa thật vào .env
docker build -t sonora-worker .
docker run --env-file .env -e POLL_MS=5000 sonora-worker
```

## Bước 6 — Kiểm thử trước khi mở beta

```bash
# API sống?
curl https://<domain>/api/v1/tracks
curl https://<domain>/api/v1/me

# RLS (mục 12): đăng nhập user B, chạy supabase/tests/rls_tests.sql
#   → user B không thấy/sửa/file của user A (kỳ vọng 0 dòng / lỗi RLS).
```

Checklist mở beta kín (mục 14): ☐ iPhone phát nền 30 phút ☐ upload 1 file WAV → nhận đủ 4 mức chất lượng ☐ link chia sẻ hết hạn/thu hồi báo đúng ☐ user lạ không nghe được bài private ☐ cài PWA từ màn hình chính.

## Việc còn lại để UI dùng dữ liệu thật 100%

Web hiện dùng lớp dữ liệu demo (`src/lib/store.ts`, `localStorage`) để chạy ngay; **API `/api/v1` đã là bản thật** (Supabase + RLS + R2 ký sẵn). Để chuyển UI sang dữ liệu thật: thay `useStore()` bằng fetch từ `/api/v1` kèm phiên đăng nhập Supabase Auth (magic-link/OTP), và nối nút upload với `POST /api/v1/uploads` (đã có nút “Tạo phiên upload thật (API)” trong Studio để kiểm tra). Worker sẽ tự nhận job từ bảng `uploads`.

Chi phí ước tính vận hành beta (mục 11): ~$0–5/tháng ở quy mô nhỏ (free tiers), lên ~1.000 track khoảng $52–67/tháng.
