import { apiError, apiOk } from '@/lib/api';
import { DEMO_TRACKS } from '@/lib/demo';
import { createServerSupabase, getUser, hasSupabase } from '@/lib/supabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  if (!hasSupabase) {
    const t = DEMO_TRACKS.find((x) => x.id === id);
    return t ? apiOk({ ...t, mode: 'demo' }) : apiError('not_found', 'Không tìm thấy bài.', 404);
  }
  const user = await getUser();
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from('tracks').select('*').eq('id', id).is('deleted_at', null).single();
  if (error || !data) return apiError('not_found', 'Không tìm thấy bài.', 404);
  if (data.owner_id !== user?.id && !(data.visibility === 'public' && data.status === 'ready')) {
    return apiError('not_found', 'Không tìm thấy bài.', 404);
  }
  return apiOk(data);
}

export async function PATCH(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const body = await req.json().catch(() => ({}));
  if (!hasSupabase) return apiOk({ id, ...body, mode: 'demo' });
  const user = await getUser();
  if (!user) return apiError('unauthorized', 'Cần đăng nhập.', 401);
  const allowed: Record<string, any> = {};
  for (const k of ['title', 'genre', 'bpm', 'visibility', 'allow_download', 'kind']) if (body[k] !== undefined) allowed[k] = body[k];
  if (allowed.visibility && !['private', 'unlisted'].includes(allowed.visibility)) return apiError('validation_error', 'MVP chỉ hỗ trợ private/unlisted.', 400);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from('tracks').update(allowed).eq('id', id).eq('owner_id', user.id).select().single();
  if (error || !data) return apiError('not_found', 'Không tìm thấy bài hoặc không có quyền.', 404);
  return apiOk(data);
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  if (!hasSupabase) return apiOk({ id, deleted: true, mode: 'demo' });
  const user = await getUser();
  if (!user) return apiError('unauthorized', 'Cần đăng nhập.', 401);
  const supabase = await createServerSupabase();
  const { error } = await supabase.from('tracks').delete().eq('id', id).eq('owner_id', user.id);
  if (error) return apiError('db_error', error.message, 500);
  return apiOk({ id, deleted: true });
}
