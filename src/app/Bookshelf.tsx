import { useState } from 'preact/hooks';
import { Book, BookKind, live, newId } from '../lib/model';
import { mutate, put, useDoc } from '../lib/store';
import { BookDialog } from './BookDialog';

const SPINES: [string, string][] = [['#3E5A7A', '#E4E9EF'], ['#7FA7D9', '#0E1A2A'], ['#56718F', '#FFFFFF'], ['#A9B8C9', '#1A2029'], ['#2F3D4E', '#E4E9EF']];
const HEIGHTS = [104, 92, 100, 86, 98, 90, 102, 94];
const PER_SHELF = 8;

export function Bookshelf() {
  const doc = useDoc();
  const [page, setPage] = useState(0);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<BookKind>('harian');
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);

  const books = live(doc.books).sort((a, b) => a.order - b.order);
  const pages = Math.max(1, Math.ceil(books.length / PER_SHELF));
  const shelf = Math.min(page, pages - 1);
  const shown = books.slice(shelf * PER_SHELF, shelf * PER_SHELF + PER_SHELF);
  const open = openId ? doc.books[openId] : undefined;

  const save = () => {
    const t = title.trim();
    if (!t) return setError('Tulis judulnya dulu.');
    const order = Math.max(0, ...books.map((b) => b.order)) + 1;
    const book: Book = { id: newId('b'), title: t, kind, color: order % SPINES.length, order, updatedAt: 0 };
    mutate((d) => put(d, 'books', book));
    setTitle('');
    setError('');
    setAdding(false);
    setPage(Math.floor(books.length / PER_SHELF));
  };

  return (
    <div class="bookshelf">
      <div class="shelf-label">
        <h2 class="shelf-title">Buku catatan</h2>
        <p class="muted small">Rak {shelf + 1} dari {pages}</p>
        <div class="row">
          <button type="button" class="icon-btn bordered" aria-label="Rak sebelumnya" disabled={shelf === 0} onClick={() => setPage(shelf - 1)}>
            <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12"><path d="M8 2L4 6l4 4" fill="none" stroke="currentColor" stroke-width="2" /></svg>
          </button>
          <button type="button" class="icon-btn bordered" aria-label="Rak berikutnya" disabled={shelf >= pages - 1} onClick={() => setPage(shelf + 1)}>
            <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12"><path d="M4 2l4 4-4 4" fill="none" stroke="currentColor" stroke-width="2" /></svg>
          </button>
        </div>
      </div>
      <div class="spines">
        {shown.map((b, i) => {
          const [bg, fg] = SPINES[b.color % SPINES.length];
          return (
            <button type="button" class={b.kind === 'harian' ? 'spine daily' : 'spine'} style={{ height: `${HEIGHTS[i]}px`, background: bg, color: fg }}
              aria-label={`Buka buku ${b.kind === 'harian' ? 'harian ' : ''}${b.title}`} onClick={() => setOpenId(b.id)}>
              <span>{b.title}</span>
            </button>
          );
        })}
      </div>
      <div class="add-book">
        {!adding ? (
          <button type="button" class="btn small-btn dashed" onClick={() => { setAdding(true); setError(''); }}>+ buku</button>
        ) : (
          <div class="stack-tight">
            <label for="book-new" class="sr-only">Judul buku baru</label>
            <input id="book-new" class="input" value={title} placeholder="Judul buku" onInput={(e) => { setTitle(e.currentTarget.value); setError(''); }}
              onKeyDown={(e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') setAdding(false); }} />
            <div class="seg" role="group" aria-label="Jenis buku">
              <button type="button" class={kind === 'harian' ? 'seg-btn on' : 'seg-btn'} aria-pressed={kind === 'harian'} title="Satu halaman per tanggal, seperti jurnal" onClick={() => setKind('harian')}>Harian</button>
              <button type="button" class={kind === 'tunggal' ? 'seg-btn on' : 'seg-btn'} aria-pressed={kind === 'tunggal'} title="Satu catatan besar, seperti wishlist" onClick={() => setKind('tunggal')}>Satu halaman</button>
            </div>
            {error && <p class="error small" role="alert">{error}</p>}
            <div class="row">
              <button type="button" class="btn small-btn" onClick={() => setAdding(false)}>Batal</button>
              <button type="button" class="btn small-btn primary" onClick={save}>Simpan</button>
            </div>
          </div>
        )}
      </div>
      {open && !open.deleted && <BookDialog book={open} onClose={() => setOpenId(null)} />}
    </div>
  );
}
