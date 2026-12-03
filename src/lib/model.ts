import { daysBetween, isoToDate, todayIso } from './date';

// Setiap item punya updatedAt. Saat dua perangkat mengubah data bersamaan,
// versi item yang paling baru yang dipakai. Item yang dihapus ditandai deleted,
// supaya penghapusan juga ikut tersinkron ke perangkat lain.
export interface Base {
  id: string;
  updatedAt: number;
  deleted?: boolean;
}

export interface Category extends Base {
  name: string;
  order: number;
}

export type Freq = 'harian' | 'mingguan' | 'bulanan';

export interface Task extends Base {
  text: string;
  categoryId: string;
  done: boolean;
  date: string;
  from?: string;
  ruleId?: string;
  occ?: string;
}

export interface Rule extends Base {
  text: string;
  categoryId: string;
  freq: Freq;
  start: string;
}

export type FocusMode = 'fokus' | 'rehat' | 'panjang';

// Satu-satunya item di koleksi focus, id 'current'. Waktu selesai disimpan sebagai jam
// (bukan sisa detik), jadi semua perangkat menampilkan hitung mundur yang sama.
export interface FocusState extends Base {
  mode: FocusMode;
  categoryId: string;
  running: boolean;
  endsAt: number;
  leftMs: number;
  segmentStart: number;
  cycle: number;
}

export interface Session extends Base {
  categoryId: string;
  start: number;
  end: number;
  minutes: number;
  date: string;
}

export interface CalEvent extends Base {
  date: string;
  title: string;
  start: string;
  end: string;
  categoryId: string;
}

export interface Deadline extends Base {
  title: string;
  due: string;
  categoryId: string;
  done: boolean;
}

export type BookKind = 'harian' | 'tunggal';

export interface Book extends Base {
  title: string;
  kind: BookKind;
  color: number;
  order: number;
  mood?: boolean;
}

// Satu halaman buku. Buku harian: id = bookId@tanggal. Buku satu halaman: id = bookId@isi.
export interface Page extends Base {
  bookId: string;
  date: string;
  text: string;
  mood?: string;
}

export const pageId = (book: Book, date: string) => `${book.id}@${book.kind === 'harian' ? date : 'isi'}`;

// Posisi sticky disimpan sebagai pecahan lebar dan tinggi area kerja (0 sampai 1),
// supaya tetap di tempat yang sama di layar laptop dan PC yang ukurannya berbeda.
export interface Note extends Base {
  text: string;
  color: number;
  x: number;
  y: number;
  z: number;
}

export interface QuickLink extends Base {
  name: string;
  url: string;
  order: number;
}

export interface Doc {
  schema: 1;
  notes: Record<string, Note>;
  links: Record<string, QuickLink>;
  books: Record<string, Book>;
  pages: Record<string, Page>;
  categories: Record<string, Category>;
  tasks: Record<string, Task>;
  rules: Record<string, Rule>;
  focus: Record<string, FocusState>;
  sessions: Record<string, Session>;
  events: Record<string, CalEvent>;
  deadlines: Record<string, Deadline>;
}

export type CollectionKey = 'categories' | 'tasks' | 'rules' | 'focus' | 'sessions' | 'events' | 'deadlines' | 'books' | 'pages' | 'notes' | 'links';
export const COLLECTIONS: CollectionKey[] = ['categories', 'tasks', 'rules', 'focus', 'sessions', 'events', 'deadlines', 'books', 'pages', 'notes', 'links'];

const DEFAULT_LINKS: [string, string][] = [
  ['inspire', 'https://inspire.unsil.ac.id'],
  ['increase', 'https://increase.unsil.ac.id'],
  ['silaris', 'https://silaris.unsil.ac.id'],
  ['Krised', 'https://krised.com'],
  ['Web LPPM', 'https://lppm.unsil.ac.id'],
  ['Typing Race', 'https://typing-race.kriselinsv.workers.dev']
];
export const JOURNAL_ID = 'book-jurnal';

// Koleksi yang itemnya punya kategori, untuk dipindah saat kategori dihapus.
export const CATEGORIZED: ('tasks' | 'rules' | 'events' | 'deadlines')[] = ['tasks', 'rules', 'events', 'deadlines'];

export const FREQ_LABEL: Record<Freq, string> = { harian: 'tiap hari', mingguan: 'tiap minggu', bulanan: 'tiap bulan' };

export const newId = (prefix: string) => `${prefix}-${crypto.randomUUID().slice(0, 8)}`;

// Kategori awal memakai id tetap, jadi dua perangkat yang baru dibuka tidak membuat kategori ganda.
export function emptyDoc(): Doc {
  const at = 1;
  const cats: [string, string][] = [['cat-lppm', 'LPPM'], ['cat-paud', 'PAUD'], ['cat-kriselin', 'Kriselin'], ['cat-konten', 'Konten']];
  return {
    schema: 1,
    categories: Object.fromEntries(cats.map(([id, name], i) => [id, { id, name, order: i, updatedAt: at }])),
    tasks: {},
    rules: {},
    focus: {},
    sessions: {},
    events: {},
    deadlines: {},
    books: { [JOURNAL_ID]: { id: JOURNAL_ID, title: 'Jurnal', kind: 'harian', color: 0, order: 0, mood: true, updatedAt: at } },
    pages: {},
    notes: {},
    links: Object.fromEntries(DEFAULT_LINKS.map(([name, url], i) => [`link-${i}`, { id: `link-${i}`, name, url, order: i, updatedAt: at }]))
  };
}

export function normalize(raw: unknown): Doc {
  const base = emptyDoc();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<Doc>;
  return {
    schema: 1,
    categories: { ...base.categories, ...(r.categories ?? {}) },
    tasks: r.tasks ?? {},
    rules: r.rules ?? {},
    focus: r.focus ?? {},
    sessions: r.sessions ?? {},
    events: r.events ?? {},
    deadlines: r.deadlines ?? {},
    books: { ...base.books, ...(r.books ?? {}) },
    pages: r.pages ?? {},
    notes: r.notes ?? {},
    links: { ...base.links, ...(r.links ?? {}) }
  };
}

export function merge(a: Doc, b: Doc): Doc {
  const out = emptyDoc() as Doc;
  for (const key of COLLECTIONS) {
    const left = a[key] as Record<string, Base>;
    const right = b[key] as Record<string, Base>;
    const merged: Record<string, Base> = {};
    for (const id of new Set([...Object.keys(left), ...Object.keys(right)])) {
      const x = left[id];
      const y = right[id];
      merged[id] = !x ? y : !y ? x : x.updatedAt > y.updatedAt ? x : y;
    }
    (out as any)[key] = merged;
  }
  return out;
}

const TOMBSTONE_DAYS = 45;
export function prune(doc: Doc): Doc {
  const limit = Date.now() - TOMBSTONE_DAYS * 86_400_000;
  const out = { ...doc } as Doc;
  for (const key of COLLECTIONS) {
    const src = doc[key] as Record<string, Base>;
    (out as any)[key] = Object.fromEntries(Object.entries(src).filter(([, v]) => !(v.deleted && v.updatedAt < limit)));
  }
  return out;
}

export const live = <T extends Base>(rec: Record<string, T>) => Object.values(rec).filter((x) => !x.deleted);

export function ruleHits(r: Rule, day: string): boolean {
  if (day < r.start) return false;
  if (r.freq === 'harian') return true;
  const a = isoToDate(r.start);
  const b = isoToDate(day);
  if (r.freq === 'mingguan') return a.getDay() === b.getDay();
  const last = new Date(b.getFullYear(), b.getMonth() + 1, 0).getDate();
  return b.getDate() === Math.min(a.getDate(), last);
}

// Tugas yang belum selesai dari hari-hari lalu pindah ke hari ini.
// Tugas berulang harian tidak dibawa, supaya tidak menumpuk.
export function rollover(doc: Doc, today = todayIso()): Task[] {
  const daily = new Set(live(doc.rules).filter((r) => r.freq === 'harian').map((r) => r.id));
  const now = Date.now();
  return live(doc.tasks)
    .filter((t) => !t.done && t.date < today && !(t.ruleId && daily.has(t.ruleId)))
    .map((t) => ({ ...t, date: today, from: t.from ?? t.date, updatedAt: now }));
}

// Id tugas berulang dibuat dari id aturan dan tanggalnya, jadi aman dibuat di dua perangkat sekaligus.
export function recurringFor(doc: Doc, day: string): Task[] {
  if (day < todayIso()) return [];
  const now = Date.now();
  return live(doc.rules)
    .filter((r) => ruleHits(r, day) && !doc.tasks[`${r.id}@${day}`])
    .map((r) => ({ id: `${r.id}@${day}`, text: r.text, categoryId: r.categoryId, done: false, date: day, ruleId: r.id, occ: day, updatedAt: now }));
}

export const openDeadlines = (doc: Doc) => live(doc.deadlines).filter((d) => !d.done).sort((a, b) => a.due.localeCompare(b.due));
export const hasLateDeadline = (doc: Doc, today = todayIso()) => openDeadlines(doc).some((d) => d.due < today);

export const carriedDays =(t: Task, today = todayIso()) => (t.from && !t.done ? daysBetween(t.from, today) : 0);
