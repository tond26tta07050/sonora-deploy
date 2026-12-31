import crypto from 'node:crypto';
import { apiError, apiOk } from '@/lib/api';
import { createAdminSupabase, hasSupabase } from '@/lib/supabase';
import { hasR2, signedGetUrl } from '@/lib/r2';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const sha256 = (s: string) => crypto.createHash('sha256').update(s).digest('hex');

/** GET /api/v1/shared/:token — nghe qua link không cần đăng ký; báo rõ hết hạn/thu hồi (mục 4). */
export async function GET(_req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  if (!hasSupabase) return apiError('not_found', 'Link không tồn tại ở chế độ demo. Hãy mở link trên cùng trình duyệt đã tạo link.', 404);
  const supabase = await createAdminSupabase();
  const { data: link } = await supabase.from('share_links').select('*').eq('token_hash', sha256(token)).single();
  if (!link) return apiError('not_found', 'Link không hợp lệ.', 404);
  if (link.revoked_at) return apiError('link_revoked', 'Link đã bị chủ sở hữu thu hồi.', 403);
  if (link.expires_at && new Date(link.expires_at).getTime() < Date.now()) return apiError('link_expired', 'Link đã hết hạn.', 403);

  const { data: track } = await supabase.from('tracks').select('*, artists(name)').eq('id', link.track_id).is('deleted_at', null).single();
  if (!track || track.status !== 'ready') return apiError('not_found', 'Bài hát không còn khả dụng.', 404);

  let src = '';
  if (hasR2) {
    const { data: assets } = await supabase.from('audio_assets').select('*').eq('track_id', track.id).eq('kind', 'stream');
    const asset = (assets || []).find((a: any) => a.bitrate === 'high') || (assets || []).find((a: any) => a.codec !== 'waveform');
    if (asset) { try { src = await signedGetUrl(asset.storage_key); } catch { src = ''; } }
  }
  const artistName = (track as any).artists?.name || 'SONORA Creator';
  return apiOk({
    track: {
      id: track.id, title: track.title, artist: artistName, kind: track.kind, genre: track.genre,
      bpm: track.bpm, duration: track.duration_ms ? Math.round(track.duration_ms / 1000) : 0,
      src, coverGradient: 'linear-gradient(135deg,#7A2A5E,#3B2A7A)', visibility: track.visibility,
      status: track.status, allow_download: track.allow_download, created_at: Date.parse(track.created_at),
    },
    expires_at: link.expires_at,
  });
}
