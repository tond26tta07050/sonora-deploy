'use client';
import { useEffect, useState } from 'react';
import { DEMO_TRACKS, DEMO_PLAYLISTS } from './demo';

/**
 * Store demo (localStorage) — dùng khi chưa nối Supabase.
 * Khi đã có Supabase, thay bằng fetch /api/v1 (xem DEPLOY.md bước 4).
 */
export type Track = (typeof DEMO_TRACKS)[number] & { size?: number; peaks?: number[] };
export type Playlist = { id: string; title: string; trackIds: string[] };
export type ShareLink = { id: string; trackId: string; token: string; expires_at: number | null; revoked_at: number | null; created_at: number };
export type Store = {
  tracks: Track[];
  playlists: Playlist[];
  favorites: string[];
  history: { trackId: string; played_at: number; progress_seconds: number; quality: string }[];
  shareLinks: ShareLink[];
  settings: { defaultQuality: string; glassOpacity: number; allowOffline: boolean };
  profile: { display_name: string; handle: string; email: string };
};

const KEY = 'sonora_store_v1';
const seed = (): Store => ({
  tracks: DEMO_TRACKS.map((t) => ({ ...t, size: 7.7 * 1024 * 1024 })),
  playlists: DEMO_PLAYLISTS,
  favorites: ['seed-2', 'seed-5'],
  history: [],
  shareLinks: [],
  settings: { defaultQuality: 'high', glassOpacity: 0.55, allowOffline: false },
  profile: { display_name: 'Creator Demo', handle: 'creator-demo', email: 'creator@sonora.vn' },
});

export function useStore() {
  const [store, setStore] = useState<Store>(seed);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setStore({ ...seed(), ...JSON.parse(raw) });
    } catch { /* bỏ qua */ }
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* đầy quota */ }
  }, [store, loaded]);
  return { store, setStore, loaded };
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
export const fmtTime = (sec: number | null | undefined) => {
  if (sec == null || !isFinite(sec)) return '0:00';
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
export const fmtBytes = (b: number) => {
  if (b < 1024) return b + ' B';
  if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB';
  if (b < 1024 * 1024 * 1024) return (b / 1024 / 1024).toFixed(1) + ' MB';
  return (b / 1024 / 1024 / 1024).toFixed(2) + ' GB';
};
