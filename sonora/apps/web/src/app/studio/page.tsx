'use client';
import { useEffect, useRef, useState } from 'react';
import { useAppStore } from '@/components/Shell';
import { Cover, KIND_LABEL, usePlayer } from '@/components/Player';
import { fmtBytes, uid, type Track } from '@/lib/store';

const GRADIENTS = [
  'linear-gradient(135deg,#7A2A5E,#3B2A7A)', 'linear-gradient(135deg,#1E4A6B,#3B2A7A)',
  'linear-gradient(135deg,#B25E3A,#7A2A5E)', 'linear-gradient(135deg,#2A6B7A,#1E4A6B)',
  'linear-gradient(135deg,#5E2A7A,#B25E3A)', 'linear-gradient(135deg,#3A7A4A,#2A6B7A)',
];
const STAGES = ['uploaded', 'validating', 'processing', 'ready'] as const;
const STAGE_LABEL: Record<string, string> = { uploaded: 'Tải lên', validating: 'Kiểm tra', processing: 'Chuyển mã', ready: 'Sẵn sàng', failed: 'Thất bại' };
const QUOTA = 5 * 1024 * 1024 * 1024;

export default function StudioPage() {
  const { store, setStore } = useAppStore();
  const { playTrack } = usePlayer();
  const [stage, setStage] = useState<(typeof STAGES)[number] | 'idle'>('idle');
  const [progress, setProgress] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [isSample, setIsSample] = useState(false);
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState(store.profile.display_name);
  const [kind, setKind] = useState<Track['kind']>('demo');
  const [genre, setGenre] = useState('');
  const [bpm, setBpm] = useState('');
  const [visibility, setVisibility] = useState<'private' | 'unlisted'>('private');
  const [allowDownload, setAllowDownload] = useState(false);
  const [rights, setRights] = useState(false);
  const [expiryHours, setExpiryHours] = useState('24');
  const [apiNote, setApiNote] = useState('');
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);
  useEffect(() => { setArtist(store.profile.display_name); }, [store.profile.display_name]);

  const used = store.tracks.reduce((a, t) => a + (t.size || 0), 0);
  const live = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && !process.env.NEXT_PUBLIC_SUPABASE_URL.includes('your-'));

  const runSim = (f: File | null, sample: boolean) => {
    if (!sample && !f) return;
    setFile(f); setIsSample(sample);
    setStage('uploaded'); setProgress(0);
    setTitle(sample ? 'Bài mẫu SONORA' : f!.name.replace(/\.[^.]+$/, ''));
    if (timer.current) clearInterval(timer.current);
    timer.current = setInterval(() => {
      setProgress((p) => {
        const next = p + Math.random() * 14 + 4;
        if (next >= 100) {
          if (timer.current) clearInterval(timer.current);
          setStage('validating');
          setTimeout(() => setStage('processing'), 900);
          setTimeout(() => setStage('ready'), 2600);
          return 100;
        }
        return next;
      });
    }, 180);
  };

  const save = () => {
    if (!title.trim()) { window.alert('Hãy nhập tên bài.'); return; }
    if (!rights) { window.alert('Cần xác nhận bạn có quyền đối với bản ghi này.'); return; }
    const sampleSrc = `https://www.soundhelix.com/examples/mp3/SoundHelix-Song-${(store.tracks.length % 16) + 1}.mp3`;
    const track: Track = {
      id: uid(), title: title.trim(), artist: artist.trim() || store.profile.display_name, kind,
      genre: genre.trim(), bpm: bpm ? Math.min(240, Math.max(30, Number(bpm))) : null,
      duration: isSample ? 360 : 180,
      src: isSample || !file ? sampleSrc : URL.createObjectURL(file),
      coverGradient: GRADIENTS[store.tracks.length % GRADIENTS.length],
      quality: 'high', visibility, status: 'ready', allow_download: allowDownload,
      created_at: Date.now(), size: file?.size ?? 8 * 1024 * 1024,
    };
    setStore((s) => ({ ...s, tracks: [track, ...s.tracks] }));
    setStage('idle'); setFile(null); setIsSample(false); setProgress(0); setTitle(''); setRights(false);
    window.alert(live ? 'Đã lưu bài (kết nối Supabase/R2 qua /api/v1 khi worker được bật).' : 'Đã lưu bài vào thư viện demo. Khi nối Supabase, file sẽ qua R2 + worker FFmpeg.');
  };

  const createRealUploadSession = async () => {
    setApiNote('Đang gọi POST /api/v1/uploads…');
    try {
      const res = await fetch('/api/v1/uploads', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ file_name: file?.name || 'sample.mp3', file_size: file?.size || 8388608, content_type: file?.type || 'audio/mpeg' }) });
      const data = await res.json().catch(() => ({}));
      setApiNote(res.ok ? `API trả về: ${JSON.stringify(data).slice(0, 300)}` : `Lỗi ${res.status}: ${JSON.stringify(data).slice(0, 300)}`);
    } catch (e) {
      setApiNote('Không gọi được API: ' + String(e));
    }
  };

  const createShare = (track: Track) => {
    const token = uid() + uid();
    const hours = expiryHours === '0' ? null : Number(expiryHours);
    const link = { id: uid(), trackId: track.id, token, expires_at: hours ? Date.now() + hours * 3600 * 1000 : null, revoked_at: null, created_at: Date.now() };
    setStore((s) => ({ ...s, shareLinks: [link, ...s.shareLinks] }));
    window.prompt('Link chia sẻ đã tạo — sao chép gửi đối tác:', `${window.location.origin}/shared/${token}`);
  };

  const stageIdx = STAGES.indexOf(stage === 'idle' ? 'uploaded' : stage);

  return (
    <>
      <h1 className="page-title">Studio</h1>
      <p className="page-sub">Tải bài của bạn lên, hệ thống kiểm tra và chuyển mã thành AAC/FLAC, rồi tạo link chia sẻ cho người nghe.</p>

      <div className="card" style={{ padding: 18 }}>
        <div className="dropzone" onClick={() => !file && document.getElementById('audio-file')?.click()}>
          <div style={{ fontSize: 34 }}>🎵</div>
          <div className="dz-title">{file ? file.name : 'Chọn file âm thanh'}</div>
          <div className="dz-sub">WAV · FLAC · MP3 · AAC — tối đa 200 MB / 15 phút (bản demo mô phỏng pipeline)</div>
        </div>
        <input id="audio-file" type="file" accept="audio/*,.wav,.flac,.mp3,.m4a,.aac,.ogg" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) runSim(f, false); }} />
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
          <button className="btn btn-ghost" onClick={() => runSim(null, true)}>Dùng file mẫu</button>
          <button className="btn btn-ghost btn-sm" onClick={createRealUploadSession}>Tạo phiên upload thật (API)</button>
        </div>
        {apiNote && <p className="mono" style={{ fontSize: 11, color: 'var(--text2)', marginTop: 10, wordBreak: 'break-all' }}>{apiNote}</p>}

        {(stage !== 'idle') && (
          <div style={{ marginTop: 16 }}>
            <div className="progress"><div style={{ width: `${Math.round(progress)}%` }} /></div>
            <div className="stepper" style={{ marginTop: 10 }}>
              {STAGES.map((s, i) => <span key={s} className={`step ${i < stageIdx || stage === 'ready' ? 'done' : i === stageIdx ? 'now' : ''}`}>{STAGE_LABEL[s]}</span>)}
            </div>
            <p style={{ color: 'var(--text2)', fontSize: 12, marginTop: 8 }}>
              Đang: {STAGE_LABEL[stage]}… {Math.round(progress)}% — Nguồn lossy (MP3) sẽ không tạo FLAC/bitrate cao hơn nguồn.
            </p>
          </div>
        )}

        {stage === 'ready' && (
          <div style={{ marginTop: 18, display: 'grid', gap: 12 }}>
            <div className="field"><label>Tiêu đề *</label><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div className="field"><label>Nghệ sĩ</label><input className="input" value={artist} onChange={(e) => setArtist(e.target.value)} /></div>
              <div className="field"><label>Loại</label>
                <select className="input" value={kind} onChange={(e) => setKind(e.target.value as Track['kind'])}>
                  <option value="song">Bài hát</option><option value="beat">Beat</option><option value="demo">Demo</option>
                </select>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
              <div className="field"><label>Thể loại</label><input className="input" value={genre} onChange={(e) => setGenre(e.target.value)} placeholder="Pop, Lo-fi…" /></div>
              <div className="field"><label>BPM (30–240)</label><input className="input" type="number" min={30} max={240} value={bpm} onChange={(e) => setBpm(e.target.value)} /></div>
              <div className="field"><label>Quyền xem</label>
                <select className="input" value={visibility} onChange={(e) => setVisibility(e.target.value as 'private' | 'unlisted')}>
                  <option value="private">Chỉ mình tôi</option><option value="unlisted">Chỉ người có link</option>
                </select>
              </div>
            </div>
            <label className="switch-row"><span>Cho phép tải xuống</span><span className="switch"><input type="checkbox" checked={allowDownload} onChange={(e) => setAllowDownload(e.target.checked)} /><span /></span></label>
            <label style={{ display: 'flex', gap: 10, fontSize: 13, color: 'var(--text2)', lineHeight: 1.5 }}>
              <input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} style={{ marginTop: 3 }} />
              <span>Tôi xác nhận có quyền đối với bản ghi này (sáng tác / biểu diễn / sản xuất) và chịu trách nhiệm về nội dung. *</span>
            </label>
            <button className="btn btn-primary btn-block" onClick={save}>Lưu & phát hành (demo)</button>
          </div>
        )}
      </div>

      <div className="section-title">Bài của tôi <span style={{ color: 'var(--text2)', fontSize: 13 }}>{store.tracks.length} bài · {fmtBytes(used)} / 5 GB</span></div>
      <div className="quota-bar"><div style={{ width: `${Math.min(100, (used / QUOTA) * 100)}%` }} /></div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', margin: '14px 0 6px', flexWrap: 'wrap' }}>
        <span style={{ fontSize: 13, color: 'var(--text2)' }}>Hạn link chia sẻ:</span>
        <select className="input" style={{ width: 190 }} value={expiryHours} onChange={(e) => setExpiryHours(e.target.value)}>
          <option value="1">1 giờ</option><option value="24">24 giờ</option><option value="168">7 ngày</option><option value="0">Không hết hạn</option>
        </select>
      </div>
      {store.tracks.map((t) => (
        <div key={t.id} className="track-row" style={{ cursor: 'default' }}>
          <Cover t={t} />
          <div className="info" style={{ flex: 1, minWidth: 0 }} onClick={() => playTrack(t.id)} role="button" tabIndex={0}>
            <div className="t">{t.title}</div>
            <div className="a">{t.artist} · {KIND_LABEL[t.kind]} · {t.visibility === 'private' ? 'Riêng tư' : 'Chỉ người có link'} · {fmtBytes(t.size || 0)}</div>
          </div>
          <span className="badge" style={t.status === 'ready' ? { background: 'rgba(124,245,200,.15)', color: 'var(--success)' } : undefined}>{STAGE_LABEL[t.status] || t.status}</span>
          <button className="btn btn-ghost btn-sm" onClick={() => createShare(t)}>Tạo link</button>
          <button className="btn btn-ghost btn-sm" onClick={() => { if (window.confirm('Xóa bài này khỏi thư viện demo?')) setStore((s) => ({ ...s, tracks: s.tracks.filter((x) => x.id !== t.id), favorites: s.favorites.filter((x) => x !== t.id) })); }}>Xóa</button>
        </div>
      ))}

      <div className="section-title">Link chia sẻ đã tạo</div>
      {store.shareLinks.length ? store.shareLinks.map((l) => {
        const track = store.tracks.find((t) => t.id === l.trackId);
        const expired = l.expires_at !== null && Date.now() > l.expires_at;
        return (
          <div key={l.id} className="card" style={{ padding: 14, marginBottom: 10 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <strong style={{ flex: 1, minWidth: 160 }}>{track?.title || '(bài đã xóa)'}</strong>
              {l.revoked_at ? <span className="badge red">Đã thu hồi</span> : expired ? <span className="badge red">Hết hạn</span> : <span className="badge green">Đang hoạt động</span>}
            </div>
            <div className="mono" style={{ fontSize: 11, color: 'var(--text2)', margin: '8px 0', wordBreak: 'break-all' }}>/shared/{l.token}</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button className="btn btn-ghost btn-sm" onClick={() => { const u = `${window.location.origin}/shared/${l.token}`; navigator.clipboard?.writeText(u).catch(() => {}); window.prompt('Sao chép link:', u); }}>Sao chép link</button>
              {!l.revoked_at && <button className="btn btn-danger btn-sm" onClick={() => setStore((s) => ({ ...s, shareLinks: s.shareLinks.map((x) => x.id === l.id ? { ...x, revoked_at: Date.now() } : x) }))}>Thu hồi</button>}
            </div>
          </div>
        );
      }) : <div className="empty card">Chưa có link nào. Chọn một bài → Tạo link.</div>}
    </>
  );
}
