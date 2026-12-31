'use client';
import Link from 'next/link';
import { useAppStore } from '@/components/Shell';
import { TrackRow } from '@/components/TrackRow';
import { usePlayer } from '@/components/Player';

export default function HomePage() {
  const { store, loaded } = useAppStore();
  const { playTrack } = usePlayer();
  const ready = store.tracks.filter((t) => t.status === 'ready');
  const recent = [...ready].sort((a, b) => b.created_at - a.created_at).slice(0, 6);
  const historyTracks = store.history.map((h) => store.tracks.find((t) => t.id === h.trackId)).filter(Boolean).slice(0, 4) as typeof ready;

  if (!loaded) return <div className="empty card">Đang tải SONORA…</div>;
  const allIds = ready.map((t) => t.id);

  return (
    <>
      <div className="card" style={{ padding: 22, background: 'linear-gradient(135deg, rgba(152,117,255,.35), rgba(122,42,94,.35), rgba(30,74,107,.4))' }}>
        <div style={{ fontSize: 12, letterSpacing: 2, color: 'var(--accent)', fontWeight: 800 }}>SONORA · BETA</div>
        <div style={{ fontSize: 28, fontWeight: 900, margin: '8px 0 6px', lineHeight: 1.15 }}>Nghe nhạc của chính bạn,<br />ở bất cứ đâu.</div>
        <p style={{ color: 'var(--text2)', fontSize: 14, lineHeight: 1.55, margin: '0 0 16px' }}>
          Lưu beat, demo và bản thu. Chia sẻ link cho ca sĩ / đối tác — họ nghe ngay, không cần đăng ký. Khóa màn hình điện thoại nhạc vẫn phát.
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn btn-primary" onClick={() => ready[0] && playTrack(ready[0].id, allIds)}>▶ Phát tất cả</button>
          <Link href="/studio" className="btn btn-ghost" style={{ textDecoration: 'none' }}>Tải nhạc lên</Link>
        </div>
        <div className="chips" style={{ marginTop: 16 }}>
          <span className="chip">{ready.length} bài</span>
          <span className="chip">{store.favorites.length} yêu thích</span>
          <span className="chip">{store.playlists.length} playlist</span>
        </div>
      </div>

      <div className="section-title">Mới đăng <Link href="/library">Thư viện →</Link></div>
      {recent.length ? recent.map((t) => <TrackRow key={t.id} track={t} listIds={allIds} />) : <div className="empty card">Chưa có bài nào. Vào Studio để tải bài đầu tiên.</div>}

      {historyTracks.length > 0 && (
        <>
          <div className="section-title">Nghe gần đây</div>
          {historyTracks.map((t) => <TrackRow key={'h-' + t.id} track={t} listIds={historyTracks.map((x) => x.id)} />)}
        </>
      )}

      <div className="section-title">Playlist của bạn</div>
      <div className="h-scroll">
        {store.playlists.map((p) => (
          <Link key={p.id} href={`/library?playlist=${p.id}`} className="card playlist-card" style={{ textDecoration: 'none', color: 'inherit', minWidth: 150 }}>
            <div style={{ fontWeight: 800, fontSize: 15 }}>{p.title}</div>
            <div style={{ color: 'var(--text2)', fontSize: 12, marginTop: 4 }}>{p.trackIds.length} bài</div>
          </Link>
        ))}
        <Link href="/library" className="card playlist-card" style={{ textDecoration: 'none', color: 'inherit', minWidth: 150, display: 'grid', placeItems: 'center' }}>
          <div style={{ fontWeight: 700, color: 'var(--accent)' }}>+ Tạo playlist</div>
        </Link>
      </div>
    </>
  );
}
