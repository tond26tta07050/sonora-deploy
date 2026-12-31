import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';

const exec = promisify(execFile);

/** Chạy ffmpeg/ffprobe an toàn: whitelist protocol, không quyền root, giới hạn tài nguyên (mục 7, 12). */
export async function ffprobe(file) {
  const { stdout } = await exec('ffprobe', [
    '-v', 'error', '-show_entries', 'format=duration,size:stream=codec_name,sample_rate,channels',
    '-of', 'json', file,
  ], { timeout: 60_000 });
  return JSON.parse(stdout);
}

export async function sha256File(file) {
  const buf = await fs.readFile(file);
  return crypto.createHash('sha256').update(buf).digest('hex');
}

export async function transcode(input, output, ffmpegArgs, ext) {
  const args = [
    '-protocol_whitelist', 'file,pipe',
    '-i', input,
    '-vn',
    ...ffmpegArgs,
  ];
  if (ext === 'm4a') args.push('-movflags', '+faststart');
  args.push(output);
  await exec('ffmpeg', args, { timeout: 10 * 60_000 });
  return output;
}

/** Tạo waveform peaks (JSON) + đo loudness EBU R128 — chỉ lưu số đo, không sửa master (mục 7). */
export async function analyze(input) {
  // Waveform: lấy mẫu âm lượng bằng astats, rút gọn thành 56 peaks
  let peaks = [];
  try {
    const { stderr } = await exec('ffmpeg', [
      '-protocol_whitelist', 'file,pipe', '-i', input,
      '-af', 'astats=metadata=1:reset=1', '-f', 'null', '-',
    ], { timeout: 120_000 });
    const rms = [...stderr.matchAll(/RMS level dB:\s*(-?\d+\.?\d*)/g)].map((m) => parseFloat(m[1]));
    const usable = rms.filter((v) => isFinite(v) && v > -60);
    const step = Math.max(1, Math.floor(usable.length / 56));
    for (let i = 0; i < usable.length && peaks.length < 56; i += step) {
      peaks.push(Math.min(1, Math.max(0.05, (usable[i] + 40) / 40)));
    }
  } catch { /* bỏ qua, dùng peaks mặc định */ }
  if (!peaks.length) peaks = Array.from({ length: 56 }, () => 0.4);

  // Loudness EBU R128 (chỉ đo)
  let loudness = null;
  try {
    const { stderr } = await exec('ffmpeg', [
      '-protocol_whitelist', 'file,pipe', '-i', input,
      '-af', 'loudnorm=print_format=json', '-f', 'null', '-',
    ], { timeout: 120_000 });
    const m = stderr.match(/\{[\s\S]*?"input_i"[\s\S]*?\}/);
    if (m) loudness = JSON.parse(m[0]);
  } catch { /* bỏ qua */ }
  return { peaks, loudness };
}
