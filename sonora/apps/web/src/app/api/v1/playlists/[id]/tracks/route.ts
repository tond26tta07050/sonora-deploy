import { apiError, apiOk } from '@/lib/api';
import { createServerSupabase, getUser, hasSupabase } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

/** POST thêm bài · DELETE ?track_id= xóa bài khỏi playlist */
export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const body = await req.json().catch(() => ({}));
  const trackId = String(body.track_id || '');
  if (!trackId) return apiError('validation_error', 'Thiếu track_id.', 400);
  if (!hasSupabase) return apiOk({ playlist_id: id, track_id: trackId, mode: 'demo' }, 201);
  const user = await getUser();
  if (!user) return apiError('unauthorized', 'Cần đăng nhập.', 401);
  const supabase = await createServerSupabase();
  const { data: pl } = await supabase.from('playlists').select('id').eq('id', id).eq('owner_id', user.id).single();
  if (!pl) return apiError('not_found', 'Không tìm thấy playlist.', 404);
  const { count } = await supabase.from('playlist_tracks').select('*', { count: 'exact', head: true }).eq('playlist_id', id);
  const { error } = await supabase.from('playlist_tracks').insert({ playlist_id: id, track_id: trackId, position: body.position ?? count ?? 0 });
  if (error) return apiError('db_error', error.message, 500);
  return apiOk({ playlist_id: id, track_id: trackId }, 201);
}

export async function DELETE(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const trackId = new URL(req.url).searchParams.get('track_id') || '';
  if (!trackId) return apiError('validation_error', 'Thiếu track_id.', 400);
  if (!hasSupabase) return apiOk({ playlist_id: id, track_id: trackId, mode: 'demo' });
  const user = await getUser();
  if (!user) return apiError('unauthorized', 'Cần đăng nhập.', 401);
  const supabase = await createServerSupabase();
  const { error } = await supabase.from('playlist_tracks').delete().eq('playlist_id', id).eq('track_id', trackId);
  if (error) return apiError('db_error', error.message, 500);
  return apiOk({ playlist_id: id, track_id: trackId });
}
