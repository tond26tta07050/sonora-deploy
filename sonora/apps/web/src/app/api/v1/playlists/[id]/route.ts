import { apiError, apiOk } from '@/lib/api';
import { DEMO_PLAYLISTS } from '@/lib/demo';
import { createServerSupabase, getUser, hasSupabase } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  if (!hasSupabase) {
    const p = DEMO_PLAYLISTS.find((x) => x.id === id);
    return p ? apiOk({ ...p, mode: 'demo' }) : apiError('not_found', 'Không tìm thấy playlist.', 404);
  }
  const user = await getUser();
  if (!user) return apiError('unauthorized', 'Cần đăng nhập.', 401);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from('playlists').select('*, playlist_tracks(track_id, position)').eq('id', id).eq('owner_id', user.id).single();
  if (error || !data) return apiError('not_found', 'Không tìm thấy playlist.', 404);
  return apiOk({ id: data.id, title: data.title, visibility: data.visibility, trackIds: (data.playlist_tracks || []).sort((a: any, b: any) => a.position - b.position).map((x: any) => x.track_id) });
}

export async function PATCH(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const body = await req.json().catch(() => ({}));
  if (!hasSupabase) return apiOk({ id, ...body, mode: 'demo' });
  const user = await getUser();
  if (!user) return apiError('unauthorized', 'Cần đăng nhập.', 401);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from('playlists').update({ title: body.title }).eq('id', id).eq('owner_id', user.id).select().single();
  if (error || !data) return apiError('not_found', 'Không tìm thấy playlist.', 404);
  return apiOk(data);
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  if (!hasSupabase) return apiOk({ id, deleted: true, mode: 'demo' });
  const user = await getUser();
  if (!user) return apiError('unauthorized', 'Cần đăng nhập.', 401);
  const supabase = await createServerSupabase();
  const { error } = await supabase.from('playlists').delete().eq('id', id).eq('owner_id', user.id);
  if (error) return apiError('db_error', error.message, 500);
  return apiOk({ id, deleted: true });
}
