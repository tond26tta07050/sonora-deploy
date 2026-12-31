import { apiError, apiOk } from '@/lib/api';
import { DEMO_PLAYLISTS } from '@/lib/demo';
import { createServerSupabase, getUser, hasSupabase } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** GET/POST /api/v1/playlists */
export async function GET() {
  if (!hasSupabase) return apiOk({ data: DEMO_PLAYLISTS, mode: 'demo' });
  const user = await getUser();
  if (!user) return apiError('unauthorized', 'Cần đăng nhập.', 401);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from('playlists').select('*, playlist_tracks(track_id, position)').eq('owner_id', user.id).order('created_at', { ascending: false });
  if (error) return apiError('db_error', error.message, 500);
  const mapped = (data || []).map((p: any) => ({ id: p.id, title: p.title, visibility: p.visibility, trackIds: (p.playlist_tracks || []).sort((a: any, b: any) => a.position - b.position).map((x: any) => x.track_id) }));
  return apiOk({ data: mapped });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const title = String(body.title || '').trim();
  if (!title) return apiError('validation_error', 'Thiếu title.', 400);
  if (!hasSupabase) return apiOk({ id: crypto.randomUUID(), title, trackIds: [], mode: 'demo' }, 201);
  const user = await getUser();
  if (!user) return apiError('unauthorized', 'Cần đăng nhập.', 401);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from('playlists').insert({ owner_id: user.id, title, visibility: body.visibility === 'unlisted' ? 'unlisted' : 'private' }).select().single();
  if (error) return apiError('db_error', error.message, 500);
  return apiOk({ ...data, trackIds: [] }, 201);
}
