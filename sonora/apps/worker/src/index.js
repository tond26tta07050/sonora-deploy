import { createClient } from '@supabase/supabase-js';
import { processUpload } from './jobs.js';

/**
 * SONORA Worker — container chạy liên tục, poll bảng uploads (mục 6).
 * Production: thay poll bằng Supabase Queues (pgmq) khi scale.
 * Chạy: docker build -t sonora-worker . && docker run --env-file .env sonora-worker
 */
const POLL_MS = Number(process.env.POLL_MS || 5000);

function db() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
}

async function tick() {
  const supabase = db();
  const { data, error } = await supabase
    .from('uploads')
    .select('*')
    .eq('status', 'uploaded')
    .lt('attempts', 3)
    .order('created_at', { ascending: true })
    .limit(1);
  if (error) { console.error('[poll]', error.message); return; }
  if (data?.length) await processUpload(data[0]);
}

console.log('[worker] SONORA worker started, polling every', POLL_MS, 'ms');
setInterval(tick, POLL_MS);
tick();
