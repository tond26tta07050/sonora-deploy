-- SONORA — Kiểm thử tự động RLS (mục 12, 14)
-- Chạy bằng pgTAP hoặc thủ công trong SQL Editor với 2 user A/B.
-- Đạt khi: user A không đọc/sửa/nghe được bài riêng tư của user B (100%).

-- Ví dụ kiểm tra bằng SQL (chạy với JWT của user B):
-- select * from public.tracks where owner_id = '<user-A-id>';
-- Kỳ vọng: 0 dòng (bài private của A không hiện với B).

-- select * from public.audio_assets;
-- Kỳ vọng: 0 dòng với mọi user thường (không policy — chỉ server đọc).

-- update public.tracks set title = 'hack' where owner_id = '<user-A-id>';
-- Kỳ vọng: 0 dòng bị ảnh hưởng.

-- insert into public.tracks (owner_id, title) values ('<user-A-id>', 'hack');
-- Kỳ vọng: lỗi RLS (owner_id phải = auth.uid()).
