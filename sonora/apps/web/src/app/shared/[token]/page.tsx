'use client';
import { use, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useAppStore } from '@/components/Shell';
import { Cover, usePlayer } from '@/components/Player';
import type { Track } from '@/lib/store';

export default function SharedPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const { store, loaded } = useAppStore();
  const { playTrack } = usePlayer();
  const [apiTrack, setApiTrack] = useState<Track | null>(null);
  const [apiError, setApiError] = useState('');

  const link = useMemo(() => store.shareLinks.find((l) => l.token === token), [store.shareLinks, token]);
  const localTrack = link ? store.tracks.find((t) => t.id === link.trackId) : undefined;
  const track = localTrack || apiTrack || undefined;

  useEffect(() => {
    if (!loaded || link) return;
    let alive = true;
    fetch(`/api/v1/shared/${encodeURIComponent(token)}`)
      .then(async (r) => {
        const data = await r.json().catch(() => ({}));
        if (!alive) return;
        if (!r.ok) { setApiError(data?.error?.message || 'Link không hợp lệ.'); return; }
        if (data?.track) setApiTrack(data.track as Track);
        else if (data?.error) setApiError(data.error.message || 'Link không hợp lệ.');
      })
      .catch(() => { if (alive) setApiError('Link không tồn tại trên máy này. Hãy mở link bằng đúng trình duyệt đã tạo, hoặc kiểm tra link đã bị thu hồi/hết hạn.'); });
    return () => { alive = false; };
  }, [loaded, link, token]);

  if (!loaded) return <div className="empty card">Đang mở link chia sẻ…</div>;

  if (link?.revoked_at) {
    return (
      <div className="shared-hero card">
        <div style={{ fontSize: 40 }}>🔒</div>
        <h1>Link đã bị thu hồi</h1>
        <p>Chủ sở hữu đã tắt link này. Hãy liên hệ người gửi để nhận link mới.</p>
        <Link href="/" className="btn btn-primary">Về SONORA</Link>
      </div>
    );
  }
  if (link && link.expires_at !== null && Date.now() > link.expires_at) {
    return (
      <div className="shared-hero card">
        <div style={{ fontSize: 40 }}>⌛</div>
        <h1>Link đã hết hạn</h1>
        <p>Link chia sẻ này đã quá thời hạn nghe. Hãy xin người gửi link mới.</p>
        <Link href="/" className="btn btn-primary">Về SONORA</Link>
      </div>
    );
  }
  if (!track) {
    return (
      <div className="shared-hero card">
        <div style={{ fontSize: 40 }}>🔗</div>
        <h1>Không tìm thấy bài hát</h1>
        <p>{apiError || 'Link không hợp lệ hoặc bài đã bị xóa.'}</p>
        <Link href="/" className="btn btn-primary">Về SONORA</Link>
      </div>
    );
  }

  return (
    <div className="shared-hero card">
      <div style={{ color: 'var(--accent)', fontSize: 12, letterSpacing: 2, fontWeight: 800 }}>ĐƯỢC CHIA SẺ QUA SONORA</div>
      <div style={{ display: 'flex', justifyContent: 'center', margin: '18px 0' }}>
        <Cover t={track} className="player-cover" />
      </div>
      <h1 style={{ fontSize: 24, margin: '6px 0 4px' }}>{track.title}</h1>
      <p style={{ color: 'var(--text2)', margin: '0 0 18px' }}>{track.artist} · {track.genre}</p>
      <button className="btn btn-primary btn-block" onClick={() => playTrack(track.id, [track.id])}>▶ Nghe ngay — không cần đăng ký</button>
      <p style={{ color: 'var(--text3)', fontSize: 12, marginTop: 12 }}>Link nghe hết hạn theo thời hạn chủ sở hữu đặt. Báo cáo vi phạm: dùng nút báo cáo ở danh sách bài trong thư viện.</p>
    </div>
  );
}
