import crypto from 'node:crypto';
import { apiError, apiOk } from '@/lib/api';
import { createServerSupabase, getUser, hasSupabase } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const sha256 = (s: string) => crypto.createHash('sha256').update(s).digest('hex');

/** POST /api/v1/share-links — tạo token, CHỈ lưu hash vào DB (mục 11, 12). GET liệt kê link của user. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const trackId = String(body.track_id || '');
  if (!trackId) return apiError('validation_error', 'Thiếu track_id.', 400);
  const hours = body.expires_in_hours === null || body.expires_in_hours === undefined ? 24 : Number(body.expires_in_hours);
  const token = crypto.randomBytes(24).toString('hex');
  const expiresAt = hours ? new Date(Date.now() + hours * 3600 * 1000).toISOString() : null;

  if (!hasSupabase) {
    return apiOk({ id: crypto.randomUUID(), track_id: trackId, token, path: `/shared/${token}`, expires_at: expiresAt, mode: 'demo' }, 201);
  }
  const user = await getUser();
  if (!user) return apiError('unauthorized', 'Cần đăng nhập.', 401);
  const supabase = await createServerSupabase();
  const { data: track } = await supabase.from('tracks').select('id,owner_id').eq('id', trackId).single();
  if (!track || track.owner_id !== user.id) return apiError('not_found', 'Không tìm thấy bài hoặc không có quyền.', 404);
  const { data, error } = await supabase.from('share_links')
    .insert({ track_id: trackId, token_hash: sha256(token), expires_at: expiresAt })
    .select('id,track_id,expires_at,created_at').single();
  if (error) return apiError('db_error', error.message, 500);
  return apiOk({ ...data, token, path: `/shared/${token}` }, 201);
}

export async function GET() {
  if (!hasSupabase) return apiOk({ data: [], mode: 'demo' });
  const user = await getUser();
  if (!user) return apiError('unauthorized', 'Cần đăng nhập.', 401);
  const supabase = await createServerSupabase();
  const { data: myTracks } = await supabase.from('tracks').select('id').eq('owner_id', user.id);
  const ids = (myTracks || []).map((t: any) => t.id);
  if (!ids.length) return apiOk({ data: [] });
  const { data, error } = await supabase.from('share_links').select('*').in('track_id', ids).order('created_at', { ascending: false });
  if (error) return apiError('db_error', error.message, 500);
  return apiOk({ data: data || [] });
}
