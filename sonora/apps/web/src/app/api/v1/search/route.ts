import { apiError, apiOk, rateLimited } from '@/lib/api';
import { DEMO_TRACKS } from '@/lib/demo';
import { createServerSupabase, getUser, hasSupabase } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const normalize = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

/** GET /api/v1/search?q= — tìm không dấu theo title/artist/genre (mục 3). */
export async function GET(req: Request) {
  const ip = req.headers.get('x-forwarded-for') || 'local';
  if (rateLimited('search:' + ip)) return apiError('rate_limited', 'Quá nhiều yêu cầu.', 429);
  const q = (new URL(req.url).searchParams.get('q') || '').trim();
  const limit = Math.min(50, Number(new URL(req.url).searchParams.get('limit') || 20));

  if (!hasSupabase) {
    const nq = normalize(q);
    const data = DEMO_TRACKS.filter((t) => !nq || normalize(`${t.title} ${t.artist} ${t.genre}`).includes(nq)).slice(0, limit);
    return apiOk({ data, mode: 'demo' });
  }
  const user = await getUser();
  const supabase = await createServerSupabase();
  let query = supabase.from('tracks').select('*, artists(name)').is('deleted_at', null).order('created_at', { ascending: false }).limit(limit * 2);
  if (q) query = query.or(`title.ilike.%${q}%,genre.ilike.%${q}%`);
  const { data, error } = await query;
  if (error) return apiError('db_error', error.message, 500);
  const nq = normalize(q);
  const rows = (data || []).filter((t: any) => {
    const visible = t.owner_id === user?.id || (t.visibility === 'public' && t.status === 'ready');
    if (!visible) return false;
    if (!nq) return true;
    return normalize(`${t.title} ${t.artists?.name || ''} ${t.genre}`).includes(nq);
  }).slice(0, limit);
  return apiOk({ data: rows });
}
