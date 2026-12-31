import { apiError, apiOk } from '@/lib/api';
import { createServerSupabase, getUser, hasSupabase } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** GET danh sách yêu thích · POST thêm · DELETE ?track_id= bỏ */
export async function GET() {
  if (!hasSupabase) return apiOk({ data: ['seed-2', 'seed-5'], mode: 'demo' });
  const user = await getUser();
  if (!user) return apiError('unauthorized', 'Cần đăng nhập.', 401);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from('favorites').select('track_id').eq('user_id', user.id).order('created_at', { ascending: false });
  if (error) return apiError('db_error', error.message, 500);
  return apiOk({ data: (data || []).map((x: any) => x.track_id) });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const trackId = String(body.track_id || '');
  if (!trackId) return apiError('validation_error', 'Thiếu track_id.', 400);
  if (!hasSupabase) return apiOk({ track_id: trackId, favorite: true, mode: 'demo' }, 201);
  const user = await getUser();
  if (!user) return apiError('unauthorized', 'Cần đăng nhập.', 401);
  const supabase = await createServerSupabase();
  const { error } = await supabase.from('favorites').upsert({ user_id: user.id, track_id: trackId });
  if (error) return apiError('db_error', error.message, 500);
  return apiOk({ track_id: trackId, favorite: true }, 201);
}

export async function DELETE(req: Request) {
  const trackId = new URL(req.url).searchParams.get('track_id') || '';
  if (!trackId) return apiError('validation_error', 'Thiếu track_id.', 400);
  if (!hasSupabase) return apiOk({ track_id: trackId, favorite: false, mode: 'demo' });
  const user = await getUser();
  if (!user) return apiError('unauthorized', 'Cần đăng nhập.', 401);
  const supabase = await createServerSupabase();
  const { error } = await supabase.from('favorites').delete().eq('user_id', user.id).eq('track_id', trackId);
  if (error) return apiError('db_error', error.message, 500);
  return apiOk({ track_id: trackId, favorite: false });
}
