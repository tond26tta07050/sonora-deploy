import { apiError, apiOk, rateLimited } from '@/lib/api';
import { createServerSupabase, getUser, hasSupabase } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** POST /api/v1/reports {track_id, reason} — báo cáo vi phạm (mục 3, 13). */
export async function POST(req: Request) {
  const ip = req.headers.get('x-forwarded-for') || 'local';
  if (rateLimited('reports:' + ip, 20)) return apiError('rate_limited', 'Quá nhiều yêu cầu.', 429);
  const body = await req.json().catch(() => ({}));
  const trackId = String(body.track_id || '');
  const reason = String(body.reason || '').trim();
  if (!trackId || reason.length < 3) return apiError('validation_error', 'Thiếu track_id hoặc reason quá ngắn.', 400);
  if (!hasSupabase) return apiOk({ id: crypto.randomUUID(), track_id: trackId, status: 'received', mode: 'demo' }, 201);
  const user = await getUser();
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from('reports').insert({ track_id: trackId, reporter_id: user?.id || null, reason }).select().single();
  if (error) return apiError('db_error', error.message, 500);
  return apiOk(data, 201);
}
