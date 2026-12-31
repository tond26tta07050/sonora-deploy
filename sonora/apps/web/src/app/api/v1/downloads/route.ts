import { apiError, apiOk } from '@/lib/api';
import { DEMO_TRACKS } from '@/lib/demo';
import { createServerSupabase, getUser, hasSupabase } from '@/lib/supabase';
import { hasR2, signedGetUrl } from '@/lib/r2';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/v1/downloads {track_id, quality?, device_id?} — mục 9 (1.0).
 * Chỉ tải khi tác giả cho phép; ghi quyền sở hữu (entitlement) vào bảng downloads.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const trackId = String(body.track_id || '');
  const quality = ['standard', 'high', 'veryhigh', 'lossless'].includes(body.quality) ? body.quality : 'high';
  if (!trackId) return apiError('validation_error', 'Thiếu track_id.', 400);

  if (!hasSupabase) {
    const t = DEMO_TRACKS.find((x) => x.id === trackId);
    if (!t) return apiError('not_found', 'Không tìm thấy bài.', 404);
    if (!t.allow_download) return apiError('download_not_allowed', 'Tác giả chưa cho phép tải xuống.', 403);
    return apiOk({ url: t.src, quality, mode: 'demo' });
  }
  const user = await getUser();
  if (!user) return apiError('unauthorized', 'Cần đăng nhập.', 401);
  const supabase = await createServerSupabase();
  const { data: track } = await supabase.from('tracks').select('*').eq('id', trackId).is('deleted_at', null).single();
  if (!track) return apiError('not_found', 'Không tìm thấy bài.', 404);
  if (!track.allow_download && track.owner_id !== user.id) return apiError('download_not_allowed', 'Tác giả chưa cho phép tải xuống.', 403);
  const { data: assets } = await supabase.from('audio_assets').select('*').eq('track_id', trackId).eq('kind', 'stream');
  const asset = (assets || []).find((a: any) => a.bitrate === quality) || (assets || []).find((a: any) => a.codec !== 'waveform');
  if (!asset) return apiError('not_ready', 'Chưa có bản để tải.', 409);
  if (!hasR2) return apiError('storage_not_configured', 'Chưa cấu hình R2.', 503);
  const url = await signedGetUrl(asset.storage_key);
  await supabase.from('downloads').insert({ user_id: user.id, device_id: String(body.device_id || 'web'), audio_asset_id: asset.id, status: 'ready' });
  return apiOk({ url, quality: asset.bitrate || quality, expires_in: 7200 });
}
