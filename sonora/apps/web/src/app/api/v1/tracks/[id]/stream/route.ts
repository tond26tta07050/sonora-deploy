import { apiError, apiOk, rateLimited } from '@/lib/api';
import { DEMO_TRACKS } from '@/lib/demo';
import { createServerSupabase, getUser, hasSupabase } from '@/lib/supabase';
import { hasR2, signedGetUrl, SIGNED_TTL } from '@/lib/r2';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const QUALITIES = ['standard', 'high', 'veryhigh', 'lossless'];

/** GET /api/v1/tracks/:id/stream?quality=high — cấp URL ký sẵn 2 giờ (mục 8). */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const ip = req.headers.get('x-forwarded-for') || 'local';
  if (rateLimited('stream:' + ip, 120)) return apiError('rate_limited', 'Quá nhiều yêu cầu.', 429);
  const quality = new URL(req.url).searchParams.get('quality') || 'high';
  if (!QUALITIES.includes(quality)) return apiError('validation_error', 'quality không hợp lệ.', 400);

  if (!hasSupabase) {
    const t = DEMO_TRACKS.find((x) => x.id === id);
    if (!t) return apiError('not_found', 'Không tìm thấy bài.', 404);
    return apiOk({ url: t.src, quality, expires_in: SIGNED_TTL(), mode: 'demo' });
  }
  const user = await getUser();
  const supabase = await createServerSupabase();
  const { data: track } = await supabase.from('tracks').select('*').eq('id', id).is('deleted_at', null).single();
  if (!track) return apiError('not_found', 'Không tìm thấy bài.', 404);
  const isOwner = track.owner_id === user?.id;
  const isPublic = track.visibility === 'public' && track.status === 'ready';
  if (!isOwner && !isPublic) return apiError('not_found', 'Không tìm thấy bài.', 404);

  const { data: assets } = await supabase.from('audio_assets').select('*').eq('track_id', id).eq('kind', 'stream');
  const list = assets || [];
  const asset = list.find((a: any) => a.bitrate === quality) || list.find((a: any) => a.bitrate === 'high') || list.find((a: any) => a.codec !== 'waveform') || null;
  if (!asset) return apiError('not_ready', 'Bài chưa sẵn sàng để nghe.', 409);
  if (!hasR2) return apiError('storage_not_configured', 'Chưa cấu hình R2.', 503);
  try {
    const url = await signedGetUrl(asset.storage_key);
    return apiOk({ url, quality: asset.bitrate || quality, codec: asset.codec, expires_in: SIGNED_TTL() });
  } catch (e) {
    return apiError('sign_failed', String(e), 500);
  }
}
