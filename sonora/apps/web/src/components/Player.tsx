'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { fmtTime, type Track } from '@/lib/store';
import { seededPeaks } from '@/lib/demo';

export const QUALITIES = [
  { id: 'standard', label: 'Standard', codec: 'AAC', bitrate: '128 kbps' },
  { id: 'high', label: 'High', codec: 'AAC', bitrate: '256 kbps' },
  { id: 'veryhigh', label: 'Very High', codec: 'AAC', bitrate: '320 kbps' },
  { id: 'lossless', label: 'Lossless', codec: 'FLAC', bitrate: '16-bit / 44,1 kHz' },
];
export const KIND_LABEL: Record<string, string> = { song: 'Bài hát', beat: 'Beat', demo: 'Demo' };

type Ctx = {
  current: Track | null;
  isPlaying: boolean;
  queue: string[];
  queueIndex: number;
  quality: string;
  shuffle: boolean;
  repeatMode: string;
  playerOpen: boolean;
  playTrack: (id: string, list?: string[]) => void;
  togglePlay: () => void;
  next: (auto?: boolean) => void;
  prev: () => void;
  seekTo: (frac: number) => void;
  setQuality: (q: string) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  setPlayerOpen: (v: boolean) => void;
  trackById: (id: string) => Track | undefined;
  onPlayHistory?: (id: string) => void;
};
const PlayerCtx = createContext<Ctx | null>(null);
export const usePlayer = () => useContext(PlayerCtx)!;

const I = {
  play: <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z" /></svg>,
  pause: <svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1.2" /><rect x="14" y="5" width="4" height="14" rx="1.2" /></svg>,
  next: <svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 6l8 6-8 6z" /><rect x="16" y="6" width="2.5" height="12" rx="1" /></svg>,
  prev: <svg viewBox="0 0 24 24" fill="currentColor"><path d="M18 6l-8 6 8 6z" /><rect x="5.5" y="6" width="2.5" height="12" rx="1" /></svg>,
  shuffle: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5" /></svg>,
  repeat: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m17 2 4 4-4 4" /><path d="M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4" /><path d="M21 13v1a4 4 0 0 1-4 4H3" /></svg>,
  down: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="m6 9 6 6 6-6" /></svg>,
  heart: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20.5C7 16.5 3 13.3 3 9.3 3 6.4 5.2 4.5 7.7 4.5c1.7 0 3.3.9 4.3 2.4 1-1.5 2.6-2.4 4.3-2.4 2.5 0 4.7 1.9 4.7 4.8 0 4-4 7.2-9 11.2Z" /></svg>,
  share: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 10.6 6.8-4.2M8.6 13.4l6.8 4.2" /></svg>,
  download: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12" /><path d="m7 11 5 5 5-5" /><path d="M4 21h16" /></svg>,
};

export function Cover({ t, className = '' }: { t: Track; className?: string }) {
  return (
    <div className={`cover ${className}`} style={{ background: t.coverGradient }}>
      {(t.title || '?').trim().slice(0, 2).toUpperCase()}
    </div>
  );
}

export function PlayerProvider({ children, tracks, onPlayHistory }: { children: ReactNode; tracks: Track[]; onPlayHistory?: (id: string) => void }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [queue, setQueue] = useState<string[]>([]);
  const [queueIndex, setQueueIndex] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [quality, setQualityState] = useState('high');
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState('off');
  const [playerOpen, setPlayerOpen] = useState(false);
  const tracksRef = useRef(tracks);
  tracksRef.current = tracks;
  const historyRef = useRef(onPlayHistory);
  historyRef.current = onPlayHistory;

  const trackById = useCallback((id: string) => tracksRef.current.find((t) => t.id === id), []);
  const current = queueIndex >= 0 ? trackById(queue[queueIndex]) || null : null;

  const bindMediaSession = useCallback((t: Track) => {
    if (!('mediaSession' in navigator)) return;
    try {
      (navigator as any).mediaSession.metadata = new (window as any).MediaMetadata({
        title: t.title, artist: t.artist,
        artwork: [{ src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' }],
      });
    } catch { /* bỏ qua */ }
    const ms = (navigator as any).mediaSession;
    ms.setActionHandler('play', () => audioRef.current?.play().catch(() => {}));
    ms.setActionHandler('pause', () => audioRef.current?.pause());
    ms.setActionHandler('previoustrack', () => prevRef.current());
    ms.setActionHandler('nexttrack', () => nextRef.current(false));
    ms.setActionHandler('seekbackward', null);
    ms.setActionHandler('seekforward', null);
  }, []);

  const playTrack = useCallback((id: string, list?: string[]) => {
    const t = trackById(id);
    if (!t) return;
    let q = list && list.length ? [...list] : queue.length ? [...queue] : tracksRef.current.map((x) => x.id);
    if (!q.includes(id)) q = tracksRef.current.map((x) => x.id);
    setQueue(q);
    const idx = q.indexOf(id);
    setQueueIndex(idx);
    const a = audioRef.current;
    if (a) { a.src = t.src; a.play().catch(() => {}); }
    bindMediaSession(t);
    historyRef.current?.(id);
  }, [queue, trackById, bindMediaSession]);

  const togglePlay = useCallback(() => {
    const a = audioRef.current;
    if (!a) return;
    if (!a.src) { const first = queue[0] || tracksRef.current[0]?.id; if (first) playTrack(first); return; }
    if (a.paused) a.play().catch(() => {}); else a.pause();
  }, [queue, playTrack]);

  const next = useCallback((auto = false) => {
    const a = audioRef.current;
    if (!queue.length) return;
    if (auto && repeatMode === 'one' && a) { a.currentTime = 0; a.play().catch(() => {}); return; }
    let ni = queueIndex + 1;
    if (shuffle && queue.length > 1) { do { ni = Math.floor(Math.random() * queue.length); } while (ni === queueIndex); }
    else if (ni >= queue.length) { if (repeatMode === 'all' || !auto) ni = 0; else { a?.pause(); return; } }
    if (queue[ni]) playTrack(queue[ni]);
  }, [queue, queueIndex, shuffle, repeatMode, playTrack]);

  const prev = useCallback(() => {
    const a = audioRef.current;
    if (a && a.currentTime > 3) { a.currentTime = 0; return; }
    let pi = queueIndex - 1;
    if (pi < 0) pi = queue.length - 1;
    if (queue[pi]) playTrack(queue[pi]);
  }, [queue, queueIndex, playTrack]);

  const nextRef = useRef(next); nextRef.current = next;
  const prevRef = useRef(prev); prevRef.current = prev;

  const seekTo = useCallback((frac: number) => {
    const a = audioRef.current;
    if (!a || !isFinite(a.duration) || !a.duration) return;
    a.currentTime = Math.max(0, Math.min(1, frac)) * a.duration;
  }, []);

  useEffect(() => {
    const a = new Audio();
    a.preload = 'metadata';
    audioRef.current = a;
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnded = () => nextRef.current(true);
    const onPlaying = () => { const t = trackById(queue[queueIndex]); if (t) bindMediaSession(t); };
    a.addEventListener('play', onPlay);
    a.addEventListener('pause', onPause);
    a.addEventListener('ended', onEnded);
    a.addEventListener('playing', onPlaying);
    // Tiến độ bằng rAF, cập nhật DOM trực tiếp (không vẽ lại cả màn hình — mục 5)
    let raf = 0;
    const loop = () => {
      const pct = a.duration ? (a.currentTime / a.duration) * 100 : 0;
      const fill = document.getElementById('mini-progress-fill'); if (fill) fill.style.width = pct + '%';
      const cur = document.getElementById('p-current'); if (cur) cur.textContent = fmtTime(a.currentTime);
      const dur = document.getElementById('p-duration'); if (dur) dur.textContent = fmtTime(a.duration);
      const bars = document.querySelectorAll('#waveform .bar');
      if (bars.length) { const played = Math.floor((pct / 100) * bars.length); bars.forEach((b, i) => b.classList.toggle('played', i < played)); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); a.pause(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const peaks = current ? seededPeaks(current.title + current.artist) : [];
  const isIPhone = typeof navigator !== 'undefined' && (/iPhone/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

  const value: Ctx = {
    current, isPlaying, queue, queueIndex, quality, shuffle, repeatMode, playerOpen,
    playTrack, togglePlay, next, prev, seekTo,
    setQuality: setQualityState,
    toggleShuffle: () => setShuffle((v) => !v),
    cycleRepeat: () => setRepeatMode((m) => (m === 'off' ? 'all' : m === 'all' ? 'one' : 'off')),
    setPlayerOpen, trackById, onPlayHistory,
  };

  return (
    <PlayerCtx.Provider value={value}>
      {children}
      {/* Mini player */}
      <div id="miniplayer" className={`glass ${current ? 'show' : ''}`} aria-label="Trình phát thu nhỏ">
        {current && (
          <>
            <Cover t={current} />
            <button className="mini-info" onClick={() => setPlayerOpen(true)} aria-label="Mở trình phát">
              <div className="t">{current.title}</div>
              <div className="a">{current.artist}</div>
            </button>
            <button className="icon-btn primary" aria-label="Phát/Tạm dừng" onClick={togglePlay}>{isPlaying ? I.pause : I.play}</button>
            <button className="icon-btn ghost" aria-label="Bài tiếp" onClick={() => next(false)}>{I.next}</button>
            <div className="mini-progress"><div id="mini-progress-fill" /></div>
          </>
        )}
      </div>
      {/* Full player */}
      <section id="player" className={playerOpen && current ? 'open' : ''} aria-label="Trình phát toàn màn hình">
        {current && (
          <div className="player-scroll">
            <div className="player-top">
              <button className="icon-btn ghost" aria-label="Đóng trình phát" onClick={() => setPlayerOpen(false)}>{I.down}</button>
              <span className="lbl">Đang phát</span>
              <span style={{ width: 44 }} />
            </div>
            <Cover t={current} className="player-cover" />
            <div className="player-title">{current.title}</div>
            <div className="player-artist">{current.artist} · {KIND_LABEL[current.kind] || ''}{current.bpm ? ` · ${current.bpm} BPM` : ''}</div>
            <div className="player-actions">
              <button className="icon-btn ghost" aria-label="Yêu thích" onClick={() => alert('Dùng nút tim trong danh sách để thêm yêu thích.')}>{I.heart}</button>
              <button className="icon-btn ghost" aria-label="Chia sẻ" onClick={() => alert('Vào Studio → tạo link chia sẻ cho bài này.')}>{I.share}</button>
              <button className="icon-btn ghost" aria-label="Tải xuống" onClick={() => { const a = document.createElement('a'); a.href = current.src; a.download = current.title + '.mp3'; a.target = '_blank'; a.click(); }}>{I.download}</button>
            </div>
            <div className="waveform" id="waveform" role="slider" aria-label="Thanh tiến độ" tabIndex={0}
              onClick={(e) => seekTo((e.clientX - e.currentTarget.getBoundingClientRect().left) / e.currentTarget.offsetWidth)}>
              {peaks.map((p, i) => <div key={i} className="bar" style={{ height: `${Math.round(p * 100)}%` }} />)}
            </div>
            <div className="times"><span id="p-current">0:00</span><span /><span id="p-duration">{fmtTime(current.duration)}</span></div>
            <div className="controls">
              <button className={`icon-btn ${shuffle ? 'on' : ''}`} aria-label="Phát ngẫu nhiên" onClick={() => setShuffle((v) => !v)}>{I.shuffle}</button>
              <button className="icon-btn" aria-label="Bài trước" onClick={prev}>{I.prev}</button>
              <button className="icon-btn primary play-main" aria-label="Phát/Tạm dừng" onClick={togglePlay}>{isPlaying ? I.pause : I.play}</button>
              <button className="icon-btn" aria-label="Bài tiếp" onClick={() => next(false)}>{I.next}</button>
              <button className={`icon-btn ${repeatMode !== 'off' ? 'on' : ''}`} aria-label="Lặp lại" onClick={() => setRepeatMode((m) => (m === 'off' ? 'all' : m === 'all' ? 'one' : 'off'))}>{I.repeat}</button>
            </div>
            <div className="quality-row" role="group" aria-label="Chất lượng">
              {QUALITIES.map((q) => <button key={q.id} className={`chip ${quality === q.id ? 'active' : ''}`} onClick={() => setQualityState(q.id)}>{q.label} · {q.codec}</button>)}
            </div>
            <p style={{ textAlign: 'center', color: 'var(--text3)', fontSize: 12, marginTop: 10 }}>
              {QUALITIES.find((q) => q.id === quality)?.codec} {QUALITIES.find((q) => q.id === quality)?.bitrate} · URL nghe hết hạn sau 2 giờ, tự xin URL mới khi lỗi 403
            </p>
            {!isIPhone && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 8 }}>
                <span style={{ color: 'var(--text2)', fontSize: 12 }}>Âm lượng</span>
                <input type="range" min={0} max={100} defaultValue={100} aria-label="Âm lượng"
                  onInput={(e) => { if (audioRef.current) audioRef.current.volume = Number((e.target as HTMLInputElement).value) / 100; }} />
              </div>
            )}
            <div className="section-title">Hàng chờ <span style={{ color: 'var(--text2)', fontSize: 13, fontWeight: 600 }}>{queue.length} bài</span></div>
            {queue.map((qid, i) => {
              const qt = trackById(qid);
              if (!qt) return null;
              return (
                <button key={qid + i} className={`queue-item ${i === queueIndex ? 'current' : ''}`} onClick={() => playTrack(qid)}>
                  <Cover t={qt} />
                  <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                    <div style={{ fontWeight: 700, fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{qt.title}</div>
                    <div style={{ color: 'var(--text2)', fontSize: 12 }}>{qt.artist} · {fmtTime(qt.duration)}</div>
                  </div>
                  {i === queueIndex ? <span className="badge">Đang phát</span> : null}
                </button>
              );
            })}
          </div>
        )}
      </section>
    </PlayerCtx.Provider>
  );
}
