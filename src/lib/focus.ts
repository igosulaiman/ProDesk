import { isoOf } from './date';
import { Doc, FocusMode, FocusState, live, Session } from './model';
import { mutate, put } from './store';

export const LENGTH_MS: Record<FocusMode, number> = { fokus: 25 * 60_000, rehat: 5 * 60_000, panjang: 15 * 60_000 };
export const MODE_LABEL: Record<FocusMode, string> = { fokus: 'Fokus', rehat: 'Rehat', panjang: 'Rehat panjang' };
const CYCLE = 4;

export function focusOf(doc: Doc): FocusState {
  const cur = doc.focus.current;
  if (cur && !cur.deleted) return cur;
  const firstCat = live(doc.categories).sort((a, b) => a.order - b.order)[0]?.id ?? '';
  return { id: 'current', mode: 'fokus', categoryId: firstCat, running: false, endsAt: 0, leftMs: LENGTH_MS.fokus, segmentStart: 0, cycle: 0, updatedAt: 0 };
}

export const remainingMs = (f: FocusState, now = Date.now()) => (f.running ? Math.max(0, f.endsAt - now) : f.leftMs);

export function start(doc: Doc) {
  const f = focusOf(doc);
  if (f.running) return;
  const now = Date.now();
  const fresh = f.leftMs >= LENGTH_MS[f.mode];
  mutate((d) => put(d, 'focus', { ...f, running: true, endsAt: now + f.leftMs, segmentStart: fresh || !f.segmentStart ? now : f.segmentStart }));
}

export function pause(doc: Doc) {
  const f = focusOf(doc);
  if (!f.running) return;
  mutate((d) => put(d, 'focus', { ...f, running: false, leftMs: remainingMs(f), endsAt: 0 }));
}

export function reset(doc: Doc) {
  const f = focusOf(doc);
  mutate((d) => put(d, 'focus', { ...f, running: false, leftMs: LENGTH_MS[f.mode], endsAt: 0, segmentStart: 0 }));
}

export function setMode(doc: Doc, mode: FocusMode) {
  const f = focusOf(doc);
  mutate((d) => put(d, 'focus', { ...f, mode, running: false, leftMs: LENGTH_MS[mode], endsAt: 0, segmentStart: 0 }));
}

export function setCategory(doc: Doc, categoryId: string) {
  const f = focusOf(doc);
  mutate((d) => put(d, 'focus', { ...f, categoryId }));
}

// Dipanggil tiap detik di setiap perangkat. Id sesi dibuat dari waktu mulainya,
// jadi kalau dua perangkat menutup sesi yang sama, hasilnya tetap satu catatan.
export function finishIfDue(doc: Doc, skip = false): Session | null {
  const f = focusOf(doc);
  if (!skip && (!f.running || Date.now() < f.endsAt)) return null;
  const end = skip ? Date.now() : f.endsAt;
  let logged: Session | null = null;
  mutate((d) => {
    if (f.mode === 'fokus') {
      const begun = f.segmentStart || end - (LENGTH_MS.fokus - remainingMs(f));
      const minutes = Math.max(1, Math.round((end - begun) / 60_000));
      logged = { id: `s-${begun}`, categoryId: f.categoryId, start: begun, end, minutes, date: isoOf(new Date(begun)), updatedAt: 0 };
      put(d, 'sessions', logged);
      const cycle = f.cycle + 1;
      const next: FocusMode = cycle % CYCLE === 0 ? 'panjang' : 'rehat';
      put(d, 'focus', { ...f, mode: next, running: false, leftMs: LENGTH_MS[next], endsAt: 0, segmentStart: 0, cycle });
    } else {
      put(d, 'focus', { ...f, mode: 'fokus', running: false, leftMs: LENGTH_MS.fokus, endsAt: 0, segmentStart: 0 });
    }
  });
  return logged;
}

export const sessionsOn = (doc: Doc, day: string) => live(doc.sessions).filter((s) => s.date === day).sort((a, b) => a.start - b.start);

export function mmss(ms: number) {
  const total = Math.ceil(ms / 1000);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}
