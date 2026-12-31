'use client';
import { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useAppStore } from '@/components/Shell';
import { TrackRow } from '@/components/TrackRow';
import { fmtTime, uid } from '@/lib/store';

const TABS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'fav', label: 'Yêu thích' },
  { id: 'playlists', label: 'Playlist' },
  { id: 'history', label: 'Lịch sử' },
] as const;
type Tab = (typeof TABS)[number]['id'];

function LibraryInner() {
  const { store, setStore } = useAppStore();
  const params = useSearchParams();
  const [tab, setTab] = useState<Tab>(params.get('playlist') ? 'playlists' : 'all');
  const [newTitle, setNewTitle] = useState('');
  const [openId, setOpenId] = useState<string | null>(params.get('playlist'));
  const [addTrackId, setAddTrackId] = useState('');

  const tracksById = useMemo(() => new Map(store.tracks.map((t) => [t.id, t])), [store.tracks]);
  const ready = store.tracks.filter((t) => t.status === 'ready');

  const createPlaylist = () => {
    const title = newTitle.trim();
    if (!title) return;
    const pl = { id: uid(), title, trackIds: [] as string[] };
    setStore((s) => ({ ...s, playlists: [pl, ...s.playlists] }));
    setNewTitle(''); setOpenId(pl.id);
  };
  const deletePlaylist = (id: string) => {
    if (!window.confirm('Xóa playlist này?')) return;
    setStore((s) => ({ ...s, playlists: s.playlists.filter((p) => p.id !== id) }));
    if (openId === id) setOpenId(null);
  };
  const addToPlaylist = (plId: string) => {
    if (!addTrackId) return;
    setStore((s) => ({
      ...s,
      playlists: s.playlists.map((p) => p.id === plId && !p.trackIds.includes(addTrackId) ? { ...p, trackIds: [...p.trackIds, addTrackId] } : p),
    }));
    setAddTrackId('');
  };
  const removeFromPlaylist = (plId: string, tid: string) => {
    setStore((s) => ({ ...s, playlists: s.playlists.map((p) => p.id === plId ? { ...p, trackIds: p.trackIds.filter((x) => x !== tid) } : p) }));
  };

  const favTracks = ready.filter((t) => store.favorites.includes(t.id));
  const historyTracks = store.history.map((h) => ({ h, t: tracksById.get(h.trackId) })).filter((x) => x.t);

  return (
    <>
      <h1 className="page-title">Thư viện</h1>
      <p className="page-sub">Bài hát, beat và demo của bạn. Yêu thích để nghe lại nhanh, gom playlist để gửi đối tác.</p>
      <div className="chips" role="tablist" aria-label="Bộ lọc thư viện">
        {TABS.map((t) => <button key={t.id} role="tab" aria-selected={tab === t.id} className={`chip ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>{t.label}</button>)}
      </div>

      {tab === 'all' && (
        <>
          <div className="section-title">Tất cả bài <span style={{ color: 'var(--text2)', fontSize: 13 }}>{ready.length} bài</span></div>
          {ready.length ? ready.map((t) => <TrackRow key={t.id} track={t} listIds={ready.map((x) => x.id)} />) : <div className="empty card">Chưa có bài nào. Vào Studio để tải lên.</div>}
        </>
      )}

      {tab === 'fav' && (
        <>
          <div className="section-title">Yêu thích <span style={{ color: 'var(--text2)', fontSize: 13 }}>{favTracks.length} bài</span></div>
          {favTracks.length ? favTracks.map((t) => <TrackRow key={t.id} track={t} listIds={favTracks.map((x) => x.id)} />) : <div className="empty card">Chạm tim ở một bài hát để thêm vào đây.</div>}
        </>
      )}

      {tab === 'playlists' && (
        <>
          <div className="card" style={{ padding: 16, marginTop: 18 }}>
            <div style={{ fontWeight: 800, marginBottom: 10 }}>Tạo playlist mới</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input className="input" style={{ flex: 1, minWidth: 180 }} placeholder="Ví dụ: Demo gửi ca sĩ A" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && createPlaylist()} />
              <button className="btn btn-primary" onClick={createPlaylist}>Tạo</button>
            </div>
          </div>
          {store.playlists.map((p) => {
            const tracks = p.trackIds.map((id) => tracksById.get(id)).filter(Boolean) as typeof ready;
            const open = openId === p.id;
            return (
              <div key={p.id} className="card" style={{ padding: 16, marginTop: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <button onClick={() => setOpenId(open ? null : p.id)} style={{ flex: 1, textAlign: 'left', minHeight: 44 }}>
                    <span style={{ fontWeight: 800, fontSize: 16 }}>{p.title}</span>
                    <span style={{ color: 'var(--text2)', fontSize: 12, marginLeft: 8 }}>{tracks.length} bài · {fmtTime(tracks.reduce((a, t) => a + (t.duration || 0), 0))} tổng</span>
                  </button>
                  <button className="btn btn-ghost btn-sm" onClick={() => deletePlaylist(p.id)}>Xóa</button>
                </div>
                {open && (
                  <div style={{ marginTop: 10 }}>
                    {tracks.length ? tracks.map((t) => (
                      <div key={t.id} style={{ display: 'flex', alignItems: 'center' }}>
                        <div style={{ flex: 1 }}><TrackRow track={t} listIds={tracks.map((x) => x.id)} /></div>
                        <button className="icon-btn" aria-label="Xóa khỏi playlist" onClick={() => removeFromPlaylist(p.id, t.id)}>✕</button>
                      </div>
                    )) : <p style={{ color: 'var(--text2)', fontSize: 13 }}>Playlist đang trống.</p>}
                    <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                      <select className="input" style={{ flex: 1, minWidth: 180 }} value={addTrackId} onChange={(e) => setAddTrackId(e.target.value)}>
                        <option value="">— Chọn bài để thêm —</option>
                        {ready.filter((t) => !p.trackIds.includes(t.id)).map((t) => <option key={t.id} value={t.id}>{t.title} — {t.artist}</option>)}
                      </select>
                      <button className="btn btn-primary" onClick={() => addToPlaylist(p.id)}>Thêm vào</button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          {!store.playlists.length && <div className="empty card" style={{ marginTop: 14 }}>Chưa có playlist nào.</div>}
        </>
      )}

      {tab === 'history' && (
        <>
          <div className="section-title">Lịch sử nghe <span style={{ color: 'var(--text2)', fontSize: 13 }}>{historyTracks.length} lượt</span></div>
          {historyTracks.length ? historyTracks.map(({ h, t }) => (
            <div key={h.trackId + h.played_at}>
              <TrackRow track={t!} listIds={historyTracks.map((x) => x.t!.id)} />
              <div style={{ color: 'var(--text3)', fontSize: 11, margin: '-4px 0 8px 66px' }}>{new Date(h.played_at).toLocaleString('vi-VN')} · chất lượng {h.quality}</div>
            </div>
          )) : <div className="empty card">Chưa nghe bài nào. Phát thử một bài ở Trang chủ.</div>}
        </>
      )}
    </>
  );
}

export default function LibraryPage() {
  return <Suspense fallback={<div className="empty card">Đang tải…</div>}><LibraryInner /></Suspense>;
}
