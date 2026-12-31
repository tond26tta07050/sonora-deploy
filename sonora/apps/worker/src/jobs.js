import { S3Client, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { createClient } from '@supabase/supabase-js';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { ffprobe, sha256File, transcode, analyze } from './transcode.js';

/**
 * Worker FFmpeg — hàng đợi Supabase Queues / bảng uploads (mục 6, 7).
 * Job chạy lại an toàn, thử tối đa 3 lần. Nguồn lossy (MP3) không tạo FLAC/bitrate cao hơn nguồn.
 */
const QUALITIES = [
  { id: 'standard', codec: 'AAC', ext: 'm4a', args: ['-c:a', 'aac', '-b:a', '128k'] },
  { id: 'high', codec: 'AAC', ext: 'm4a', args: ['-c:a', 'aac', '-b:a', '256k'] },
  { id: 'veryhigh', codec: 'AAC', ext: 'm4a', args: ['-c:a', 'aac', '-b:a', '320k'] },
  { id: 'lossless', codec: 'FLAC', ext: 'flac', args: ['-c:a', 'flac', '-sample_fmt', 's16', '-ar', '44100'], losslessOnly: true },
];

function s3() {
  // S3-compatible: mặc định Cloudflare R2; không thẻ tín dụng thì trỏ endpoint sang Supabase Storage (xem .env.example)
  const endpoint = process.env.R2_ENDPOINT
    || (process.env.R2_ACCOUNT_ID ? `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com` : undefined);
  return new S3Client({
    region: process.env.R2_REGION || 'auto',
    endpoint,
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true' || Boolean(endpoint && endpoint.includes('supabase.co')),
    credentials: { accessKeyId: process.env.R2_ACCESS_KEY_ID, secretAccessKey: process.env.R2_SECRET_ACCESS_KEY },
  });
}
function db() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export async function processUpload(upload) {
  const supabase = db();
  const client = s3();
  const bucket = process.env.R2_BUCKET_NAME || 'sonora-private';
  const work = await fs.mkdtemp(path.join(os.tmpdir(), 'sonora-'));
  try {
    await supabase.from('uploads').update({ status: 'validating', attempts: upload.attempts + 1 }).eq('id', upload.id);

    // Tải master từ R2
    const obj = await client.send(new GetObjectCommand({ Bucket: bucket, Key: upload.storage_key }));
    const masterPath = path.join(work, 'master.bin');
    await fs.writeFile(masterPath, await obj.Body.transformToByteArray());

    // ffprobe kiểm tra thật (không tin MIME/đuôi file — mục 12)
    const probe = await ffprobe(masterPath);
    const durationMs = Math.round(parseFloat(probe.format?.duration || '0') * 1000);
    const audioStream = probe.streams?.find((s) => s.codec_name);
    const isLosslessSource = ['flac', 'wav', 'aiff', 'alac', 'pcm_s16le', 'pcm_s24le'].includes(audioStream?.codec_name);
    const sha = await sha256File(masterPath);

    await supabase.from('uploads').update({ status: 'processing' }).eq('id', upload.id);
    if (upload.track_id) {
      await supabase.from('tracks').update({ status: 'processing', duration_ms: durationMs || null }).eq('id', upload.track_id);
    }

    // Lưu master
    const masterKey = `masters/${upload.id}/master.${path.extname(upload.storage_key).slice(1) || 'bin'}`;
    await client.send(new PutObjectCommand({ Bucket: bucket, Key: masterKey, Body: await fs.readFile(masterPath) }));
    if (upload.track_id) {
      await supabase.from('audio_assets').upsert(
        { track_id: upload.track_id, kind: 'master', codec: audioStream?.codec_name || 'unknown', storage_key: masterKey, size_bytes: Number(probe.format?.size || 0), sha256: sha },
        { onConflict: 'storage_key' },
      );
    }

    // Chuyển mã các mức (lossy không tạo FLAC)
    for (const q of QUALITIES) {
      if (q.losslessOnly && !isLosslessSource) continue;
      const outPath = path.join(work, `out.${q.ext}`);
      await transcode(masterPath, outPath, q.args, q.ext);
      const stat = await fs.stat(outPath);
      const key = `streams/${upload.id}/${q.id}.${q.ext}`;
      await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: await fs.readFile(outPath) }));
      if (upload.track_id) {
        await supabase.from('audio_assets').upsert(
          { track_id: upload.track_id, kind: 'stream', codec: q.codec, bitrate: q.id, storage_key: key, size_bytes: stat.size, sha256: await sha256File(outPath) },
          { onConflict: 'storage_key' },
        );
      }
    }

    // Waveform + loudness (chỉ lưu số đo)
    const { peaks, loudness } = await analyze(masterPath);
    if (upload.track_id) {
      await supabase.from('tracks').update({ status: 'ready' }).eq('id', upload.track_id);
      await supabase.from('audio_assets').insert({ track_id: upload.track_id, kind: 'stream', codec: 'waveform', storage_key: `waveforms/${upload.id}.json`, size_bytes: JSON.stringify(peaks).length }).catch(() => {});
      if (loudness) console.log(`[loudness] track=${upload.track_id} I=${loudness.input_i} TP=${loudness.input_tp}`);
    }
    await supabase.from('uploads').update({ status: 'ready', error: null }).eq('id', upload.id);
    console.log(`[done] upload=${upload.id} track=${upload.track_id}`);
  } catch (err) {
    console.error(`[failed] upload=${upload.id}:`, err.message);
    const attempts = (upload.attempts || 0) + 1;
    await supabase.from('uploads').update({
      status: attempts >= 3 ? 'failed' : 'uploaded',
      error: String(err.message || err).slice(0, 500),
      attempts,
    }).eq('id', upload.id);
    if (upload.track_id && attempts >= 3) {
      await supabase.from('tracks').update({ status: 'failed' }).eq('id', upload.track_id);
    }
  } finally {
    await fs.rm(work, { recursive: true, force: true }).catch(() => {});
  }
}
