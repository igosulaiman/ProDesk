import { useEffect, useState } from 'preact/hooks';
import { api, ApiError } from './api';
import { Base, CollectionKey, COLLECTIONS, Doc, emptyDoc, merge, normalize, prune, recurringFor, rollover } from './model';
import { todayIso } from './date';

export type SyncStatus = 'tersimpan' | 'menyimpan' | 'offline' | 'galat';

interface Snapshot {
  doc: Doc;
  version: number;
  dirty: boolean;
}

const CACHE_KEY = 'prodesk.cache.v1';
const PULL_EVERY_MS = 15_000;
const PUSH_DELAY_MS = 700;

function loadCache(): Snapshot {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) {
      const s = JSON.parse(raw);
      return { doc: normalize(s.doc), version: Number(s.version) || 0, dirty: !!s.dirty };
    }
  } catch {
    /* cache rusak atau tidak tersedia: mulai dari kosong lalu ambil dari server */
  }
  return { doc: emptyDoc(), version: 0, dirty: false };
}

let snap = loadCache();
let status: SyncStatus = 'tersimpan';
let statusNote = '';
const listeners = new Set<() => void>();
let pushTimer: number | undefined;
let pushing = false;
let lastDay = todayIso();

function emit() {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(snap));
  } catch {
    /* penyimpanan lokal penuh atau ditolak: data tetap aman di server */
  }
  listeners.forEach((fn) => fn());
}

function setStatus(s: SyncStatus, note = '') {
  status = s;
  statusNote = note;
  listeners.forEach((fn) => fn());
}

export const getDoc = () => snap.doc;

// Sinyal kecil untuk kucing: kapan terakhir kali ada yang patut dirayakan di perangkat ini.
let cheerAt = 0;
export const cheer = () => {
  cheerAt = Date.now();
  listeners.forEach((fn) => fn());
};
export const lastCheer = () => cheerAt;

export function mutate(change: (draft: Doc) => void) {
  const draft = { ...snap.doc } as Doc;
  for (const key of COLLECTIONS) (draft as any)[key] = { ...snap.doc[key] };
  change(draft);
  snap = { ...snap, doc: draft, dirty: true };
  emit();
  schedulePush();
}

export function put<K extends CollectionKey>(draft: Doc, key: K, item: Doc[K][string]) {
  (draft[key] as Record<string, Base>)[item.id] = { ...item, updatedAt: Date.now() };
}

export function remove<K extends CollectionKey>(draft: Doc, key: K, id: string) {
  const cur = (draft[key] as Record<string, Base>)[id];
  if (cur) (draft[key] as Record<string, Base>)[id] = { ...cur, deleted: true, updatedAt: Date.now() };
}

function schedulePush() {
  window.clearTimeout(pushTimer);
  pushTimer = window.setTimeout(push, PUSH_DELAY_MS);
}

async function push() {
  if (pushing || !snap.dirty) return;
  pushing = true;
  setStatus('menyimpan');
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      const sending = snap.doc;
      try {
        const r = await api.putState(prune(sending) as unknown as Record<string, unknown>, snap.version);
        snap = { ...snap, version: r.version, dirty: snap.doc !== sending };
        emit();
        if (!snap.dirty) break;
      } catch (x) {
        if (x instanceof ApiError && x.status === 409 && x.body) {
          snap = { doc: merge(normalize(x.body.data), snap.doc), version: x.body.version, dirty: true };
          emit();
          continue;
        }
        throw x;
      }
    }
    setStatus(snap.dirty ? 'galat' : 'tersimpan', snap.dirty ? 'Belum semua perubahan tersimpan.' : '');
  } catch (x) {
    const offline = x instanceof ApiError && x.status === 0;
    setStatus(offline ? 'offline' : 'galat', x instanceof ApiError ? x.message : 'Gagal menyimpan.');
  } finally {
    pushing = false;
    if (snap.dirty && status !== 'offline' && status !== 'galat') schedulePush();
  }
}

export async function pull() {
  try {
    const r = await api.getState();
    if (r.version !== snap.version) {
      snap = { doc: snap.dirty ? merge(normalize(r.data), snap.doc) : normalize(r.data), version: r.version, dirty: snap.dirty };
      emit();
    }
    if (status === 'offline' || status === 'galat') setStatus('tersimpan');
    if (snap.dirty) schedulePush();
    housekeeping();
  } catch (x) {
    if (x instanceof ApiError && x.status === 0) setStatus('offline', x.message);
    else throw x;
  }
}

// Pindahkan tugas yang tertinggal dan buat tugas berulang hari ini. Aman dijalankan berulang kali.
export function housekeeping() {
  const today = todayIso();
  const carried = rollover(snap.doc, today);
  const fresh = recurringFor(snap.doc, today);
  if (!carried.length && !fresh.length) return;
  mutate((d) => {
    carried.concat(fresh).forEach((t) => put(d, 'tasks', t));
  });
}

export function ensureDay(day: string) {
  const fresh = recurringFor(snap.doc, day);
  if (fresh.length) mutate((d) => fresh.forEach((t) => put(d, 'tasks', t)));
}

let started = false;
export function startSync() {
  if (started) return;
  started = true;
  housekeeping();
  pull().catch(() => setStatus('galat', 'Gagal memuat data.'));
  window.setInterval(() => {
    if (document.visibilityState === 'visible') pull().catch(() => undefined);
    const day = todayIso();
    if (day !== lastDay) {
      lastDay = day;
      housekeeping();
    }
  }, PULL_EVERY_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') pull().catch(() => undefined);
  });
  window.addEventListener('online', () => {
    pull().catch(() => undefined);
    schedulePush();
  });
}

export function useDoc(): Doc {
  const [, force] = useState(0);
  useEffect(() => {
    const fn = () => force((n) => n + 1);
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, []);
  return snap.doc;
}

export function useSync(): { status: SyncStatus; note: string } {
  useDoc();
  return { status, note: statusNote };
}

export function clearCache() {
  try {
    localStorage.removeItem(CACHE_KEY);
  } catch {
    /* tidak ada cache */
  }
  snap = { doc: emptyDoc(), version: 0, dirty: false };
}
