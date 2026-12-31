'use client';
import { Cover, KIND_LABEL, usePlayer } from './Player';
import { useAppStore } from './Shell';
import { fmtTime, uid, type Track } from '@/lib/store';

export function TrackRow({ track, listIds }: { track: Track; listIds?: string[] }) {
  const { playTrack, current, isPlaying } = usePlayer();
  const { store, setStore } = useAppStore();
  const fav = store.favorites.includes(track.id);
  const active = current?.id === track.id;

  const toggleFav = (e: React.MouseEvent) => {
    e.stopPropagation();
    setStore((s) => ({
      ...s,
      favorites: fav ? s.favorites.filter((id) => id !== track.id) : [track.id, ...s.favorites],
    }));
  };

  const share = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const token = uid() + uid();
    const link: StoreShare = { id: uid(), trackId: track.id, token, expires_at: Date.now() + 24 * 3600 * 1000, revoked_at: null, created_at: Date.now() };
    setStore((s) => ({ ...s, shareLinks: [link, ...s.shareLinks] }));
    const url = `${window.location.origin}/shared/${token}`;
    try { await navigator.clipboard.writeText(url); } catch { /* bỏ qua */ }
    window.prompt('Link chia sẻ (hết hạn sau 24 giờ) — sao chép link này:', url);
  };

  const download = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!track.allow_download) { window.alert('Tác giả chưa cho phép tải xuống bài này.'); return; }
    const a = document.createElement('a');
    a.href = track.src; a.download = `${track.title}.mp3`; a.target = '_blank'; a.click();
  };

  const report = (e: React.MouseEvent) => {
    e.stopPropagation();
    const reason = window.prompt('Báo cáo vi phạm — mô tả ngắn gọn lý do:');
    if (reason) window.alert('Đã ghi nhận báo cáo. Đội ngũ sẽ xem xét (POST /api/v1/reports).');
  };

  return (
    <div
      className="track-row"
      role="button"
      tabIndex={0}
      style={active ? { outline: '1px solid var(--primary)' } : undefined}
      onClick={() => playTrack(track.id, listIds)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); playTrack(track.id, listIds); } }}
    >
      <Cover t={track} />
      <div className="info" style={{ flex: 1, minWidth: 0 }}>
        <div className="t">{track.title} {active && isPlaying ? <span className="badge">Đang phát</span> : null}</div>
        <div className="a">{track.artist} · {track.genre} · {KIND_LABEL[track.kind] || track.kind}{track.bpm ? ` · ${track.bpm} BPM` : ''}</div>
      </div>
      <span className="badge grey">{track.status === 'ready' ? 'Sẵn sàng' : track.status}</span>
      <span style={{ color: 'var(--text2)', fontSize: 13, minWidth: 38, textAlign: 'right' }}>{fmtTime(track.duration)}</span>
      <button className="icon-btn" aria-label={fav ? 'Bỏ yêu thích' : 'Yêu thích'} onClick={toggleFav} style={{ color: fav ? 'var(--danger)' : 'var(--text2)' }}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill={fav ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20.5C7 16.5 3 13.3 3 9.3 3 6.4 5.2 4.5 7.7 4.5c1.7 0 3.3.9 4.3 2.4 1-1.5 2.6-2.4 4.3-2.4 2.5 0 4.7 1.9 4.7 4.8 0 4-4 7.2-9 11.2Z" /></svg>
      </button>
      <button className="icon-btn" aria-label="Chia sẻ" onClick={share} style={{ color: 'var(--text2)' }}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 10.6 6.8-4.2M8.6 13.4l6.8 4.2" /></svg>
      </button>
      <button className="icon-btn" aria-label="Tải xuống / Báo cáo" onClick={(e) => { download(e); }} style={{ color: 'var(--text2)' }}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12" /><path d="m7 11 5 5 5-5" /><path d="M4 21h16" /></svg>
      </button>
      <button className="icon-btn" aria-label="Báo cáo vi phạm" onClick={report} style={{ color: 'var(--text3)', width: 36 }}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 21V4m0 1h12l-2.5 3.5L16 12H4" /></svg>
      </button>
    </div>
  );
}

type StoreShare = { id: string; trackId: string; token: string; expires_at: number | null; revoked_at: number | null; created_at: number };
