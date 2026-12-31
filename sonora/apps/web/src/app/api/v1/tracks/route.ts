import { apiError, apiOk, cursorPage, rateLimited } from '@/lib/api';
import { DEMO_TRACKS } from '@/lib/demo';
import { createServerSupabase, getUser, hasSupabase } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** GET /api/v1/tracks?cursor=&limit= — danh sách bài của user (+ public ready). POST tạo draft. */
export async function GET(req: Request) {
  const ip = req.headers.get('x-forwarded-for') || 'local';
  if (rateLimited('tracks:' + ip)) return apiError('rate_limited', 'Quá nhiều yêu cầu.', 429);
  const url = new URL(req.url);
  const limit = Math.min(50, Number(url.searchParams.get('limit') || 20));
  const cursor = url.searchParams.get('cursor');

  if (hasSupabase) {
    const user = await getUser();
    const supabase = await createServerSupabase();
    const { data, error } = await supabase
      .from('tracks')
      .select('*')
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(limit + 1);
    if (error) return apiError('db_error', error.message, 500);
    const rows = (data || []).filter((t: any) => t.owner_id === user?.id || (t.visibility === 'public' && t.status === 'ready'));
    void cursor;
    return apiOk({ data: rows.slice(0, limit), nextCursor: rows.length > limit ? rows[limit - 1].id : null, mode: 'live' });
  }
  return apiOk({ ...cursorPage(DEMO_TRACKS, cursor, limit), mode: 'demo' });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  if (!body.title || !body.artist_id) {
    if (!hasSupabase) return apiOk({ id: crypto.randomUUID(), ...body, status: 'draft', mode: 'demo' }, 201);
    return apiError('validation_error', 'Thiếu title hoặc artist_id.', 400);
  }
  if (!hasSupabase) return apiOk({ id: crypto.randomUUID(), ...body, status: 'draft', mode: 'demo' }, 201);
  const user = await getUser();
  if (!user) return apiError('unauthorized', 'Cần đăng nhập.', 401);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from('tracks').insert({
    owner_id: user.id, artist_id: body.artist_id, title: body.title,
    kind: body.kind || 'song', genre: body.genre || '', bpm: body.bpm ?? null,
    visibility: body.visibility === 'unlisted' ? 'unlisted' : 'private',
    allow_download: Boolean(body.allow_download),
  }).select().single();
  if (error) return apiError('db_error', error.message, 500);
  return apiOk(data, 201);
}
