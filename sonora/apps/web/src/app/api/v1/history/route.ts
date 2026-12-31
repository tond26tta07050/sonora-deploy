import { apiError, apiOk } from '@/lib/api';
import { createServerSupabase, getUser, hasSupabase } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** GET lịch sử nghe · POST ghi lượt nghe (kèm tiến độ + chất lượng) */
export async function GET() {
  if (!hasSupabase) return apiOk({ data: [], mode: 'demo' });
  const user = await getUser();
  if (!user) return apiError('unauthorized', 'Cần đăng nhập.', 401);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from('listening_history').select('*').eq('user_id', user.id).order('played_at', { ascending: false }).limit(50);
  if (error) return apiError('db_error', error.message, 500);
  return apiOk({ data: data || [] });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const trackId = String(body.track_id || '');
  if (!trackId) return apiError('validation_error', 'Thiếu track_id.', 400);
  if (!hasSupabase) return apiOk({ track_id: trackId, recorded: true, mode: 'demo' }, 201);
  const user = await getUser();
  if (!user) return apiError('unauthorized', 'Cần đăng nhập.', 401);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from('listening_history').insert({
    user_id: user.id, track_id: trackId,
    progress_seconds: Number(body.progress_seconds || 0),
    quality: ['standard', 'high', 'veryhigh', 'lossless'].includes(body.quality) ? body.quality : 'high',
  }).select().single();
  if (error) return apiError('db_error', error.message, 500);
  return apiOk(data, 201);
}
