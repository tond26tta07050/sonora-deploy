import crypto from 'node:crypto';
import { apiError, apiOk } from '@/lib/api';
import { createServerSupabase, getUser, hasSupabase } from '@/lib/supabase';
import { hasR2, signedPutUrl } from '@/lib/r2';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BYTES = 200 * 1024 * 1024; // 200 MB (mục 7)
const QUOTA = Number(process.env.USER_QUOTA_BYTES || 5 * 1024 * 1024 * 1024);

/** POST /api/v1/uploads — tạo phiên upload: kiểm tra dung lượng + quota, cấp URL PUT lên R2. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const fileName = String(body.file_name || '');
  const fileSize = Number(body.file_size || 0);
  const contentType = String(body.content_type || 'application/octet-stream');
  if (!fileName || !fileSize) return apiError('validation_error', 'Thiếu file_name/file_size.', 400);
  if (fileSize > MAX_BYTES) return apiError('file_too_large', 'File vượt quá 200 MB.', 413);

  if (!hasSupabase) {
    return apiOk({ upload_id: crypto.randomUUID(), upload_url: null, storage_key: `uploads/demo/${crypto.randomUUID()}`, mode: 'demo', note: 'Cấu hình Supabase + R2 để nhận URL PUT thật.' }, 201);
  }
  const user = await getUser();
  if (!user) return apiError('unauthorized', 'Cần đăng nhập.', 401);
  const supabase = await createServerSupabase();

  // Hạn mức 5 GB/tài khoản (mục 18): cộng size các asset thuộc tracks của user
  const { data: myTracks } = await supabase.from('tracks').select('id').eq('owner_id', user.id);
  const ids = (myTracks || []).map((t: any) => t.id);
  let used = 0;
  if (ids.length) {
    const { data: assets } = await supabase.from('audio_assets').select('size_bytes').in('track_id', ids);
    used = (assets || []).reduce((a: number, x: any) => a + Number(x.size_bytes || 0), 0);
  }
  if (used + fileSize > QUOTA) return apiError('quota_exceeded', 'Vượt hạn mức 5 GB của tài khoản.', 403);

  const storageKey = `uploads/${user.id}/${crypto.randomUUID()}`;
  const { data, error } = await supabase.from('uploads').insert({ user_id: user.id, storage_key: storageKey, status: 'uploaded' }).select().single();
  if (error) return apiError('db_error', error.message, 500);
  let uploadUrl: string | null = null;
  if (hasR2) { try { uploadUrl = await signedPutUrl(storageKey, contentType); } catch { uploadUrl = null; } }
  return apiOk({ upload_id: data.id, upload_url: uploadUrl, storage_key: storageKey, status: 'uploaded' }, 201);
}
