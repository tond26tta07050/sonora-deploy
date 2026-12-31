/** Dữ liệu demo — dùng khi chưa cấu hình Supabase (deploy Vercel chạy ngay để kiểm tra UI/player). */
export type DemoTrack = {
  id: string; title: string; artist: string; kind: 'song' | 'beat' | 'demo';
  genre: string; bpm: number | null; duration: number; src: string;
  coverGradient: string; quality: string; visibility: string; status: string;
  allow_download: boolean; created_at: number;
};

export const DEMO_TRACKS: DemoTrack[] = [
  { id: 'seed-1', title: 'Nắng Sài Gòn (Demo)', artist: 'Minh Anh', kind: 'demo', genre: 'Pop', bpm: 92, duration: 372, src: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3', coverGradient: 'linear-gradient(135deg,#7A2A5E,#3B2A7A)', quality: 'high', visibility: 'private', status: 'ready', allow_download: true, created_at: Date.now() - 86400000 },
  { id: 'seed-2', title: 'Midnight Drive', artist: 'SONORA Lab', kind: 'song', genre: 'Electronic', bpm: 118, duration: 400, src: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3', coverGradient: 'linear-gradient(135deg,#1E4A6B,#3B2A7A)', quality: 'high', visibility: 'private', status: 'ready', allow_download: true, created_at: Date.now() - 2 * 86400000 },
  { id: 'seed-3', title: 'Beat Lo-fi 90 BPM', artist: 'Producer VN', kind: 'beat', genre: 'Lo-fi', bpm: 90, duration: 380, src: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3', coverGradient: 'linear-gradient(135deg,#B25E3A,#7A2A5E)', quality: 'high', visibility: 'private', status: 'ready', allow_download: true, created_at: Date.now() - 3 * 86400000 },
  { id: 'seed-4', title: 'Giai điệu mưa', artist: 'Lan Vy', kind: 'demo', genre: 'Ballad', bpm: 72, duration: 360, src: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3', coverGradient: 'linear-gradient(135deg,#2A6B7A,#1E4A6B)', quality: 'high', visibility: 'private', status: 'ready', allow_download: true, created_at: Date.now() - 4 * 86400000 },
  { id: 'seed-5', title: 'City Lights', artist: 'KAI', kind: 'song', genre: 'R&B', bpm: 100, duration: 390, src: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-5.mp3', coverGradient: 'linear-gradient(135deg,#5E2A7A,#B25E3A)', quality: 'high', visibility: 'private', status: 'ready', allow_download: true, created_at: Date.now() - 5 * 86400000 },
  { id: 'seed-6', title: 'Acoustic Morning', artist: 'Tuấn Anh', kind: 'song', genre: 'Acoustic', bpm: 84, duration: 350, src: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-6.mp3', coverGradient: 'linear-gradient(135deg,#3A7A4A,#2A6B7A)', quality: 'high', visibility: 'private', status: 'ready', allow_download: true, created_at: Date.now() - 6 * 86400000 },
];

export const DEMO_PLAYLISTS = [
  { id: 'pl-seed-1', title: 'Demo gửi ca sĩ', trackIds: ['seed-1', 'seed-4'] },
  { id: 'pl-seed-2', title: 'Beat chọn lọc', trackIds: ['seed-3', 'seed-5'] },
];

export function seededPeaks(seedStr: string, n = 56): number[] {
  let h = 2166136261;
  for (const ch of seedStr) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  const out: number[] = [];
  let x = h >>> 0;
  for (let i = 0; i < n; i++) { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; out.push(0.18 + ((x % 1000) / 1000) * 0.82); }
  return out;
}
