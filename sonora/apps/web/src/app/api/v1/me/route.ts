import { apiError, apiOk } from '@/lib/api';
import { createAdminSupabase, getUser, hasSupabase } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** GET /api/v1/me — hồ sơ user. DELETE cần {confirm:"DELETE"} — xóa tài khoản (mục 13). */
export async function GET() {
  if (!hasSupabase) return apiOk({ mode: 'demo', profile: { display_name: 'Creator Demo', handle: 'creator-demo', email: 'creator@sonora.vn' } });
  const user = await getUser();
  if (!user) return apiError('unauthorized', 'Cần đăng nhập.', 401);
  const supabase = await createAdminSupabase();
  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single();
  const { count } = await supabase.from('tracks').select('*', { count: 'exact', head: true }).eq('owner_id', user.id);
  return apiOk({ id: user.id, email: user.email, profile: profile || null, track_count: count || 0 });
}

export async function DELETE(req: Request) {
  const body = await req.json().catch(() => ({}));
  if (body.confirm !== 'DELETE') return apiError('validation_error', 'Cần gửi {confirm:"DELETE"} để xác nhận xóa tài khoản.', 400);
  if (!hasSupabase) return apiOk({ deleted: true, mode: 'demo' });
  const user = await getUser();
  if (!user) return apiError('unauthorized', 'Cần đăng nhập.', 401);
  const supabase = await createAdminSupabase();
  const { error } = await supabase.auth.admin.deleteUser(user.id);
  if (error) return apiError('db_error', error.message, 500);
  return apiOk({ deleted: true });
}
