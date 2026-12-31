'use client';
import { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useAppStore } from '@/components/Shell';
import { TrackRow } from '@/components/TrackRow';
import { KIND_LABEL } from '@/components/Player';

function normalize(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
}

function SearchInner() {
  const { store } = useAppStore();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get('q') || '');
  const [kind, setKind] = useState('all');

  const genres = useMemo(() => Array.from(new Set(store.tracks.map((t) => t.genre).filter(Boolean))), [store.tracks]);
  const [genre, setGenre] = useState('all');

  const results = useMemo(() => {
    const nq = normalize(q.trim());
    return store.tracks.filter((t) => {
      if (kind !== 'all' && t.kind !== kind) return false;
      if (genre !== 'all' && t.genre !== genre) return false;
      if (!nq) return true;
      return normalize(`${t.title} ${t.artist} ${t.genre} ${KIND_LABEL[t.kind] || ''}`).includes(nq);
    });
  }, [store.tracks, q, kind, genre]);

  return (
    <>
      <h1 className="page-title">Tìm kiếm</h1>
      <p className="page-sub">Tìm theo tên bài, nghệ sĩ hoặc thể loại — không dấu cũng được.</p>
      <div className="search-box">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.8-3.8" /></svg>
        <input placeholder="Tìm bài hát, nghệ sĩ, thể loại…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Từ khóa tìm kiếm" />
        {q && <button onClick={() => setQ('')} aria-label="Xóa">✕</button>}
      </div>
      <div className="chips">
        {[{ id: 'all', label: 'Tất cả' }, { id: 'song', label: 'Bài hát' }, { id: 'beat', label: 'Beat' }, { id: 'demo', label: 'Demo' }].map((c) => (
          <button key={c.id} className={`chip ${kind === c.id ? 'active' : ''}`} onClick={() => setKind(c.id)}>{c.label}</button>
        ))}
        {genres.map((g) => <button key={g} className={`chip ${genre === g ? 'active' : ''}`} onClick={() => setGenre(genre === g ? 'all' : g)}>{g}</button>)}
      </div>
      <div className="section-title">Kết quả <span style={{ color: 'var(--text2)', fontSize: 13 }}>{results.length} bài</span></div>
      {results.length ? results.map((t) => <TrackRow key={t.id} track={t} listIds={results.map((x) => x.id)} />) : <div className="empty card">Không tìm thấy bài nào khớp. Thử từ khóa khác.</div>}
    </>
  );
}

export default function SearchPage() {
  return <Suspense fallback={<div className="empty card">Đang tải…</div>}><SearchInner /></Suspense>;
}
