import { createBrowserClient, createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

/** Supabase client — browser (anon key) và server (service role cho API/worker). */
const _u = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const _k = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
export const hasSupabase = Boolean(_u && _k && !_u.includes('your-') && !_k.includes('your-'));

export function createBrowserSupabase() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}

export async function createServerSupabase() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: () => {},
      },
    },
  );
}

/** Service role — CHỈ dùng ở server (API routes). Không bao giờ expose ra client. */
export async function createAdminSupabase() {
  const { createClient } = await import('@supabase/supabase-js');
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } },
  );
}

export async function getUser() {
  if (!hasSupabase) return null;
  const supabase = await createServerSupabase();
  const { data } = await supabase.auth.getUser();
  return data.user;
}
