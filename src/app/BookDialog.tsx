import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { fmtIso, shiftIso, todayIso } from '../lib/date';
import { Book, JOURNAL_ID, live, pageId } from '../lib/model';
import { mutate, put, remove, useDoc } from '../lib/store';

const MOODS = ['Semangat', 'Biasa', 'Capek', 'Puas'];
const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const pad = (n: number) => String(n).padStart(2, '0');
const words = (t: string) => (t.trim() ? t.trim().split(/\s+/).length : 0);

function Chevron({ dir }: { dir: 'left' | 'right' }) {
  return (
    <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12">
      <path d={dir === 'left' ? 'M8 2L4 6l4 4' : 'M4 2l4 4-4 4'} fill="none" stroke="currentColor" stroke-width="2" />
    </svg>
  );
}

export function BookDialog({ book, onClose }: { book: Book; onClose: () => void }) {
  const doc = useDoc();
  const ref = useRef<HTMLDialogElement>(null);
  const today = todayIso();
  const [date, setDate] = useState(today);
  const [query, setQuery] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const daily = book.kind === 'harian';

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    return () => d?.close();
  }, []);

  const pages = useMemo(() => live(doc.pages).filter((p) => p.bookId === book.id && p.text.trim()), [doc.pages, book.id]);
  const filled = new Set(pages.map((p) => p.date));
  const current = doc.pages[pageId(book, date)];
  const text = current && !current.deleted ? current.text : '';
  const mood = current && !current.deleted ? current.mood : undefined;

  const write = (patch: { text?: string; mood?: string | undefined }) => {
    const id = pageId(book, date);
    const prev = doc.pages[id];
    mutate((d) => put(d, 'pages', { id, bookId: book.id, date: daily ? date : '', text: prev && !prev.deleted ? prev.text : '', mood: prev?.mood, ...patch, updatedAt: 0 }));
  };

  const [y, m] = date.split('-').map(Number);
  const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const total = new Date(y, m, 0).getDate();

  const q = query.trim().toLowerCase();
  const list = pages
    .filter((p) => !q || p.text.toLowerCase().includes(q))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, q ? 8 : 5);

  let streak = 0;
  let cursor = filled.has(today) ? today : shiftIso(today, -1);
  while (filled.has(cursor)) {
    streak++;
    cursor = shiftIso(cursor, -1);
  }

  const deleteBook = () => {
    mutate((d) => {
      remove(d, 'books', book.id);
      live(d.pages).filter((p) => p.bookId === book.id).forEach((p) => remove(d, 'pages', p.id));
    });
    onClose();
  };

  return (
    <dialog ref={ref} class="book-dialog" aria-labelledby="book-h" onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <div class="panel-head">
        <div>
          <h2 id="book-h">{book.title}</h2>
          <p class="muted small">{daily ? 'Buku harian: satu halaman per tanggal' : 'Buku satu halaman'}</p>
        </div>
        <div class="row">
          {book.id !== JOURNAL_ID && !confirmDelete && <button type="button" class="btn small-btn danger" onClick={() => setConfirmDelete(true)}>Hapus buku</button>}
          {confirmDelete && (
            <>
              <span class="small danger-text">Hapus "{book.title}" beserta isinya?</span>
              <button type="button" class="btn small-btn danger" onClick={deleteBook}>Ya, hapus</button>
              <button type="button" class="btn small-btn" onClick={() => setConfirmDelete(false)}>Batal</button>
            </>
          )}
          <button type="button" class="btn primary" onClick={onClose}>Tutup</button>
        </div>
      </div>

      {!daily ? (
        <div class="book-single">
          <label for="book-text" class="sr-only">Isi buku</label>
          <textarea id="book-text" class="input page" value={text} placeholder="Tulis apa saja di sini. Halaman ini satu untuk seterusnya." onInput={(e) => write({ text: e.currentTarget.value })} />
          <p class="muted small">{words(text)} kata · tersimpan otomatis</p>
        </div>
      ) : (
        <div class="book-daily">
          <div class="book-side">
            <div class="row between">
              <button type="button" class="icon-btn bordered" aria-label="Hari sebelumnya" onClick={() => setDate(shiftIso(date, -1))}><Chevron dir="left" /></button>
              <p class="strong" aria-live="polite">{date === today ? 'Hari ini' : fmtIso(date, { weekday: 'short', day: 'numeric', month: 'short' })}</p>
              <button type="button" class="icon-btn bordered" aria-label="Hari berikutnya" disabled={date >= today} onClick={() => setDate(shiftIso(date, 1))}><Chevron dir="right" /></button>
            </div>
            <div class="mini-month">
              <p class="small strong center-text">{fmtIso(date, { month: 'long', year: 'numeric' })}</p>
              <div class="month">
                {WEEKDAYS.map((w) => <div class="wd" aria-hidden="true">{w}</div>)}
                {Array.from({ length: lead }, () => <div></div>)}
                {Array.from({ length: total }, (_, i) => {
                  const iso = `${y}-${pad(m)}-${pad(i + 1)}`;
                  const has = filled.has(iso);
                  return (
                    <button type="button" class={`cal-day small-day${iso === date ? ' today' : ''}`} disabled={iso > today} aria-pressed={iso === date}
                      aria-label={fmtIso(iso, { weekday: 'long', day: 'numeric', month: 'long' }) + (has ? ', ada catatan' : '')} onClick={() => setDate(iso)}>
                      {i + 1}
                      <span class="dots" aria-hidden="true">{has && <span class="dot-ev"></span>}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <label for="book-search" class="small strong">Cari di catatan lama</label>
              <input id="book-search" class="input full" value={query} placeholder="kata yang dicari" onInput={(e) => setQuery(e.currentTarget.value)} />
            </div>
            <div>
              <p class="small strong">{q ? 'Hasil pencarian' : 'Catatan terakhir'}</p>
              {!list.length && <p class="muted small">{q ? 'Tidak ada catatan yang memuat kata itu.' : 'Belum ada catatan. Mulai dari hari ini.'}</p>}
              <div class="recent">
                {list.map((p) => {
                  let snip = p.text;
                  if (q) {
                    const at = p.text.toLowerCase().indexOf(q);
                    snip = (at > 20 ? '...' : '') + p.text.slice(Math.max(0, at - 20), at + 60);
                  }
                  return (
                    <button type="button" class="recent-item" onClick={() => { setDate(p.date); setQuery(''); }}>
                      <span class="recent-date">{fmtIso(p.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}{p.mood ? ` · ${p.mood}` : ''}</span>
                      <span class="recent-snip">{snip}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          <div class="book-main">
            <div class="row between">
              <p class="page-date">{fmtIso(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
              {streak > 1 && <p class="small strong warn-text">{streak} hari menulis berturut-turut</p>}
            </div>
            {book.mood && (
              <div class="chips" role="group" aria-label="Mood">
                {MOODS.map((md) => (
                  <button type="button" class={mood === md ? 'chip on' : 'chip'} aria-pressed={mood === md} onClick={() => write({ mood: mood === md ? undefined : md })}>{md}</button>
                ))}
              </div>
            )}
            <label for="book-text" class="sr-only">Catatan untuk tanggal ini</label>
            <textarea id="book-text" class="input page" value={text} placeholder="Mulai menulis untuk tanggal ini..." onInput={(e) => write({ text: e.currentTarget.value })} />
            <p class="muted small">{words(text)} kata · tersimpan otomatis</p>
          </div>
        </div>
      )}
    </dialog>
  );
}
