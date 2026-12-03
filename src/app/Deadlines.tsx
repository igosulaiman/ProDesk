import { useState } from 'preact/hooks';
import { daysBetween, fmtIso, shiftIso, todayIso } from '../lib/date';
import { live, newId, openDeadlines } from '../lib/model';
import { cheer, mutate, put, useDoc } from '../lib/store';

const SOON_DAYS = 7;

export function Deadlines() {
  const doc = useDoc();
  const today = todayIso();
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [due, setDue] = useState('');
  const [catDraft, setCatDraft] = useState('');
  const [error, setError] = useState('');

  const cats = live(doc.categories).sort((a, b) => a.order - b.order);
  const catId = cats.some((c) => c.id === catDraft) ? catDraft : cats[0]?.id ?? '';
  const list = openDeadlines(doc);

  const save = () => {
    const t = title.trim();
    if (!t) return setError('Tulis judul tenggatnya.');
    if (!due) return setError('Pilih tanggalnya.');
    mutate((d) => put(d, 'deadlines', { id: newId('d'), title: t, due, categoryId: catId, done: false, updatedAt: 0 }));
    setTitle('');
    setDue('');
    setError('');
    setAdding(false);
  };

  return (
    <section class="panel deadlines" aria-labelledby="dl-h">
      <div class="panel-head">
        <h2 id="dl-h">Tenggat</h2>
        {!adding && <button type="button" class="btn small-btn" onClick={() => { setAdding(true); setDue(shiftIso(today, 7)); setError(''); }}>+ tenggat</button>}
      </div>
      {adding ? (
        <div class="stack-tight">
          <label for="dl-title" class="sr-only">Judul tenggat</label>
          <input id="dl-title" class="input" value={title} placeholder="Judul, misalnya Laporan periodik Desember" onInput={(e) => { setTitle(e.currentTarget.value); setError(''); }} onKeyDown={(e) => { if (e.key === 'Enter') save(); }} />
          <div class="row">
            <label for="dl-date" class="sr-only">Tanggal tenggat</label>
            <input id="dl-date" class="input grow" type="date" value={due} onInput={(e) => { setDue(e.currentTarget.value); setError(''); }} />
            <label for="dl-cat" class="sr-only">Kategori tenggat</label>
            <select id="dl-cat" class="input" value={catId} onChange={(e) => setCatDraft(e.currentTarget.value)}>
              {cats.map((c) => <option value={c.id}>{c.name}</option>)}
            </select>
          </div>
          {error && <p class="error small" role="alert">{error}</p>}
          <div class="row end">
            <button type="button" class="btn small-btn" onClick={() => setAdding(false)}>Batal</button>
            <button type="button" class="btn primary small-btn" onClick={save}>Simpan tenggat</button>
          </div>
        </div>
      ) : list.length ? (
        <ul class="dl-list">
          {list.map((d) => {
            const n = daysBetween(today, d.due);
            const tone = n < 0 ? 'late' : n <= SOON_DAYS ? 'soon' : 'later';
            const left = n < 0 ? `Lewat ${-n} hr` : n === 0 ? 'Hari ini' : `H-${n}`;
            return (
              <li>
                <span class={`dl-left ${tone}`}>{left}</span>
                <div class="grow">
                  <p class="dl-title">{d.title}</p>
                  <p class="muted small">{doc.categories[d.categoryId]?.name ?? 'Umum'} · {fmtIso(d.due, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</p>
                </div>
                <button type="button" class="icon-btn" aria-label={`Tandai selesai: ${d.title}`} onClick={() => { mutate((x) => put(x, 'deadlines', { ...d, done: true })); cheer(); }}>
                  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16"><path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p class="muted small empty">Tidak ada tenggat. Tambahkan lewat + tenggat.</p>
      )}
    </section>
  );
}
