import { NextResponse } from 'next/server';
import crypto from 'node:crypto';

/** Lỗi thống nhất {error:{code,message,requestId}} + mã trạng thái (mục 11). */
export function apiError(code: string, message: string, status: number) {
  const requestId = crypto.randomUUID();
  return NextResponse.json({ error: { code, message, requestId } }, { status });
}
export function apiOk(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}
export function cursorPage<T>(items: T[], cursor: string | null, limit = 20) {
  const start = cursor ? items.findIndex((i) => (i as any).id === cursor) + 1 : 0;
  const page = items.slice(start, start + limit);
  const nextCursor = page.length === limit ? (page[page.length - 1] as any).id : null;
  return { data: page, nextCursor };
}
/** Rate limit đơn giản theo IP (in-memory; production dùng Upstash/Redis). */
const hits = new Map<string, { n: number; t: number }>();
export function rateLimited(key: string, max = 60, windowMs = 60_000) {
  const now = Date.now();
  const cur = hits.get(key);
  if (!cur || now - cur.t > windowMs) { hits.set(key, { n: 1, t: now }); return false; }
  cur.n += 1;
  return cur.n > max;
}
