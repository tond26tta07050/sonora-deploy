'use client';
import { createContext, useContext, useEffect, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useStore, type Store } from '@/lib/store';
import { PlayerProvider } from './Player';

type StoreCtxT = { store: Store; setStore: Dispatch<SetStateAction<Store>>; loaded: boolean };
const StoreCtx = createContext<StoreCtxT | null>(null);
export const useAppStore = () => {
  const ctx = useContext(StoreCtx);
  if (!ctx) throw new Error('useAppStore must be used within Shell');
  return ctx;
};

const I = {
  home: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" /></svg>,
  library: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 4v16M4 4h13l-2.5 4L17 12H4" /><path d="M20 15v7M17.5 18.5h5" /></svg>,
  studio: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M7 15v-3M11 15V8M15 15v-5M19 15V9" /></svg>,
  search: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.8-3.8" /></svg>,
  settings: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="3.2" /><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a7 7 0 0 0-2-1.2L14.2 3h-4L9.8 5.7a7 7 0 0 0-2 1.2l-2.3-1-2 3.4 2 1.5a7 7 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 2 1.2l.4 2.7h4l.4-2.7a7 7 0 0 0 2-1.2l2.3 1 2-3.4-2-1.5c.06-.4.1-.8.1-1.2Z" /></svg>,
};
const NAV = [
  { href: '/', label: 'Trang chủ', icon: I.home },
  { href: '/library', label: 'Thư viện', icon: I.library },
  { href: '/studio', label: 'Studio', icon: I.studio },
  { href: '/search', label: 'Tìm kiếm', icon: I.search },
  { href: '/settings', label: 'Cài đặt', icon: I.settings },
];

export function Shell({ children }: { children: ReactNode }) {
  const { store, setStore, loaded } = useStore();
  const pathname = usePathname();

  useEffect(() => {
    document.documentElement.style.setProperty('--glass-opacity', String(store.settings.glassOpacity));
  }, [store.settings.glassOpacity]);

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => { /* bỏ qua */ });
    }
  }, []);

  const onPlayHistory = (trackId: string) => {
    setStore((s) => ({
      ...s,
      history: [
        { trackId, played_at: Date.now(), progress_seconds: 0, quality: s.settings.defaultQuality },
        ...s.history.filter((h) => h.trackId !== trackId),
      ].slice(0, 50),
    }));
  };

  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname?.startsWith(href));

  return (
    <StoreCtx.Provider value={{ store, setStore, loaded }}>
      <PlayerProvider tracks={store.tracks} onPlayHistory={onPlayHistory}>
        <div className="bg-gradients" aria-hidden="true"><div className="bg-blob" /></div>
        <div id="app">
          <aside id="sidebar" aria-label="Điều hướng chính">
            <div style={{ padding: '4px 10px 18px' }}>
              <div style={{ fontSize: 22, fontWeight: 900, letterSpacing: 2 }}>SONORA</div>
              <div style={{ color: 'var(--text2)', fontSize: 12, marginTop: 2 }}>Lưu · Nghe · Chia sẻ nhạc</div>
            </div>
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className={`tab-btn side-btn ${isActive(n.href) ? 'active' : ''}`} style={{ flexDirection: 'row', justifyContent: 'flex-start', padding: '0 16px', gap: 12, fontSize: 14 }}>
                {n.icon}<span>{n.label}</span>
              </Link>
            ))}
            <div style={{ marginTop: 'auto', padding: 10, color: 'var(--text3)', fontSize: 12, lineHeight: 1.5 }}>
              {process.env.NEXT_PUBLIC_SUPABASE_URL && !process.env.NEXT_PUBLIC_SUPABASE_URL.includes('your-') ? 'Chế độ live — Supabase + R2' : 'Chế độ demo — dữ liệu lưu trên máy'}
            </div>
          </aside>
          <main id="view" aria-live="polite">{children}</main>
          <nav id="tabbar" className="glass" aria-label="Điều hướng chính">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className={`tab-btn ${isActive(n.href) ? 'active' : ''}`} aria-current={isActive(n.href) ? 'page' : undefined}>
                {n.icon}<span>{n.label}</span>
              </Link>
            ))}
          </nav>
        </div>
      </PlayerProvider>
    </StoreCtx.Provider>
  );
}
