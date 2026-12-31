'use client';
import { useEffect, useState } from 'react';
import { useAppStore } from '@/components/Shell';
import { QUALITIES, usePlayer } from '@/components/Player';
import { fmtBytes } from '@/lib/store';

declare global { interface Window { __deferredInstall?: any } }

export default function SettingsPage() {
  const { store, setStore } = useAppStore();
  const { quality, setQuality } = usePlayer();
  const [deferred, setDeferred] = useState<any>(null);
  const [checks, setChecks] = useState({ mediaSession: false, sw: false, standalone: false });
  const [persisted, setPersisted] = useState<boolean | null>(null);

  useEffect(() => {
    const onBIP = (e: any) => { e.preventDefault(); setDeferred(e); window.__deferredInstall = e; };
    window.addEventListener('beforeinstallprompt', onBIP);
    setChecks({
      mediaSession: 'mediaSession' in navigator,
      sw: 'serviceWorker' in navigator,
      standalone: window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true,
    });
    navigator.storage?.persisted?.().then(setPersisted).catch(() => {});
    return () => window.removeEventListener('beforeinstallprompt', onBIP);
  }, []);

  const used = store.tracks.reduce((a, t) => a + (t.size || 0), 0);
  const QUOTA = 5 * 1024 * 1024 * 1024;
  const live = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && !process.env.NEXT_PUBLIC_SUPABASE_URL.includes('your-'));
  const isIOS = typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent);

  const install = async () => {
    if (deferred) { deferred.prompt(); await deferred.userChoice; setDeferred(null); return; }
    window.alert(isIOS ? 'Trên iPhone: bấm Chia sẻ (↑) → “Thêm vào Màn hình chính”.' : 'Trên Chrome/Android: mở menu ⋮ → “Cài đặt ứng dụng” / “Add to Home screen”. Nếu chưa thấy, hãy dùng HTTPS (Vercel) và truy cập lại.');
  };

  const exportData = () => {
    const blob = new Blob([JSON.stringify(store, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'sonora-export.json'; a.click();
  };

  const requestPersist = async () => {
    try {
      const ok = await navigator.storage?.persist?.();
      setPersisted(ok ?? null);
      window.alert(ok ? 'Trình duyệt đã đồng ý giữ dữ liệu offline lâu dài.' : 'Trình duyệt chưa cấp quyền lưu bền — hãy cài PWA và nghe thường xuyên.');
    } catch { window.alert('Không yêu cầu được storage.persist() trên trình duyệt này.'); }
  };

  return (
    <>
      <h1 className="page-title">Cài đặt</h1>
      <p className="page-sub">Hồ sơ, chất lượng, dung lượng và kiểm tra phát nền theo Blueprint mục 5, 9, 14.</p>

      <div className="settings-group">
        <div className="group-title">Hồ sơ {live ? '' : '· chế độ demo'}</div>
        <div className="field"><label>Tên hiển thị</label><input className="input" value={store.profile.display_name} onChange={(e) => setStore((s) => ({ ...s, profile: { ...s.profile, display_name: e.target.value } }))} /></div>
        <div className="field" style={{ marginTop: 10 }}><label>Handle</label><input className="input" value={store.profile.handle} onChange={(e) => setStore((s) => ({ ...s, profile: { ...s.profile, handle: e.target.value } }))} /></div>
        <div className="field" style={{ marginTop: 10 }}><label>Email</label><input className="input" type="email" value={store.profile.email} onChange={(e) => setStore((s) => ({ ...s, profile: { ...s.profile, email: e.target.value } }))} /></div>
        <p style={{ color: 'var(--text3)', fontSize: 12, marginTop: 10 }}>{live ? 'Đăng nhập thật qua Supabase Auth khi mở /api/v1/me.' : 'Chưa cấu hình Supabase: thông tin chỉ lưu trên máy này. Thêm NEXT_PUBLIC_SUPABASE_URL + ANON_KEY để bật đăng nhập thật.'}</p>
      </div>

      <div className="settings-group">
        <div className="group-title">Nghe nhạc</div>
        <div className="kv"><span>Chất lượng mặc định</span>
          <select className="input" style={{ width: 190 }} value={quality} onChange={(e) => { setQuality(e.target.value); setStore((s) => ({ ...s, settings: { ...s.settings, defaultQuality: e.target.value } })); }}>
            {QUALITIES.map((q) => <option key={q.id} value={q.id}>{q.label} · {q.codec} {q.bitrate}</option>)}
          </select>
        </div>
        <div className="kv"><span>Độ trong suốt kính</span><input type="range" min={0.1} max={0.78} step={0.01} value={store.settings.glassOpacity} onChange={(e) => setStore((s) => ({ ...s, settings: { ...s.settings, glassOpacity: Number(e.target.value) } }))} aria-label="Độ trong suốt kính" /></div>
        <label className="switch-row"><span>Cho phép tải offline (1.0)</span><span className="switch"><input type="checkbox" checked={store.settings.allowOffline} onChange={(e) => setStore((s) => ({ ...s, settings: { ...s.settings, allowOffline: e.target.checked } }))} /><span /></span></label>
        <div className="kv"><span>Dung lượng đã dùng</span><strong>{fmtBytes(used)} / 5 GB</strong></div>
        <div className="quota-bar"><div style={{ width: `${Math.min(100, (used / QUOTA) * 100)}%` }} /></div>
        <div className="kv"><span>Lưu bền (storage.persist)</span><strong>{persisted === null ? '—' : persisted ? 'Đã cấp' : 'Chưa'}</strong></div>
        <button className="btn btn-ghost btn-block" onClick={requestPersist}>Xin quyền lưu offline</button>
      </div>

      <div className="settings-group">
        <div className="group-title">Cài ứng dụng & phát nền (go/no-go)</div>
        <div className="kv"><span>Media Session (màn hình khóa)</span><strong style={{ color: checks.mediaSession ? 'var(--success)' : 'var(--danger)' }}>{checks.mediaSession ? 'Hỗ trợ' : 'Không hỗ trợ'}</strong></div>
        <div className="kv"><span>Service Worker</span><strong style={{ color: checks.sw ? 'var(--success)' : 'var(--danger)' }}>{checks.sw ? 'Hỗ trợ' : 'Không hỗ trợ'}</strong></div>
        <div className="kv"><span>Đang chạy dạng app</span><strong>{checks.standalone ? 'Standalone' : 'Trên trình duyệt'}</strong></div>
        <p style={{ color: 'var(--text2)', fontSize: 13, lineHeight: 1.6 }}>Kiểm tra bắt buộc (mục 8/14): phát 5 bài liên tục 30 phút trên iPhone, khóa màn hình — nhạc không dừng, nút chuyển bài trên màn hình khóa hoạt động. Chỉ đạt mới đi tiếp.</p>
        <button className="btn btn-primary btn-block" onClick={install}>Cài SONORA</button>
        {isIOS && <p style={{ color: 'var(--text2)', fontSize: 12, marginTop: 8 }}>iPhone Safari: nút Chia sẻ → Thêm vào Màn hình chính.</p>}
      </div>

      <div className="settings-group">
        <div className="group-title">Dữ liệu</div>
        <button className="btn btn-ghost btn-block" onClick={exportData}>Xuất dữ liệu (JSON)</button>
        <button className="btn btn-danger btn-block" onClick={() => { if (window.confirm('Xóa toàn bộ dữ liệu demo trên máy này?')) { localStorage.removeItem('sonora_store_v1'); window.location.reload(); } }}>Xóa tài khoản & dữ liệu demo</button>
      </div>
    </>
  );
}
