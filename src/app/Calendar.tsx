import { useState } from 'preact/hooks';
import { fmtIso, relativeDayLabel, todayIso } from '../lib/date';
import { live, newId, openDeadlines } from '../lib/model';
import { mutate, put, remove, useDoc } from '../lib/store';

const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const pad = (n: number) => String(n).padStart(2, '0');
const dotTime = (hm: string) => hm.replace(':', '.');

function Chevron({ dir }: { dir: 'left' | 'right' }) {
  return (
    <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12">
      <path d={dir === 'left' ? 'M8 2L4 6l4 4' : 'M4 2l4 4-4 4'} fill="none" stroke="currentColor" stroke-width="2" />
    </svg>
  );
}

export function Calendar() {
  const doc = useDoc();
  const today = todayIso();
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const [sel, setSel] = useState(today);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [startT, setStartT] = useState('09:00');
  const [endT, setEndT] = useState('10:00');
  const [catDraft, setCatDraft] = useState('');
  const [error, setError] = useState('');

  const cats = live(doc.categories).sort((a, b) => a.order - b.order);
  const catId = cats.some((c) => c.id === catDraft) ? catDraft : cats[0]?.id ?? '';
  const events = live(doc.events);
  const deadlines = openDeadlines(doc);
  const evDates = new Set(events.map((e) => e.date));
  const dlDates = new Set(deadlines.map((d) => d.due));

  const lead = (new Date(month.y, month.m, 1).getDay() + 6) % 7;
  const total = new Date(month.y, month.m + 1, 0).getDate();
  const cells = Array.from({ length: total }, (_, i) => `${month.y}-${pad(month.m + 1)}-${pad(i + 1)}`);

  const agenda = [
    ...events.filter((e) => e.date === sel).sort((a, b) => a.start.localeCompare(b.start)).map((e) => ({ kind: 'event' as const, e })),
    ...deadlines.filter((d) => d.due === sel).map((d) => ({ kind: 'deadline' as const, d }))
  ];

  const shiftMonth = (n: number) => {
    const d = new Date(month.y, month.m + n, 1);
    setMonth({ y: d.getFullYear(), m: d.getMonth() });
  };

  const save = () => {
    const t = title.trim();
    if (!t) return setError('Tulis nama acaranya.');
    if (!startT) return setError('Isi jam mulai.');
    if (endT && endT <= startT) return setError('Jam selesai harus setelah jam mulai.');
    mutate((d) => put(d, 'events', { id: newId('e'), date: sel, title: t, start: startT, end: endT, categoryId: catId, updatedAt: 0 }));
    setTitle('');
    setError('');
    setAdding(false);
  };

  return (
    <section class="panel calendar" aria-labelledby="cal-h">
      <div class="panel-head">
        <h2 id="cal-h">{new Date(month.y, month.m, 1).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}</h2>
        <div class="row">
          <button type="button" class="icon-btn bordered" aria-label="Bulan sebelumnya" onClick={() => shiftMonth(-1)}><Chevron dir="left" /></button>
          <button type="button" class="icon-btn bordered" aria-label="Bulan berikutnya" onClick={() => shiftMonth(1)}><Chevron dir="right" /></button>
        </div>
      </div>
      <div class="month">
        {WEEKDAYS.map((w) => <div class="wd" aria-hidden="true">{w}</div>)}
        {Array.from({ length: lead }, () => <div></div>)}
        {cells.map((iso) => {
          const isToday = iso === today;
          const isSel = iso === sel;
          const label = fmtIso(iso, { weekday: 'long', day: 'numeric', month: 'long' }) + (evDates.has(iso) ? ', ada acara' : '') + (dlDates.has(iso) ? ', ada tenggat' : '');
          return (
            <button type="button" class={`cal-day${isToday ? ' today' : ''}${isSel ? ' sel' : ''}`} aria-label={label} aria-pressed={isSel} onClick={() => { setSel(iso); setAdding(false); }}>
              {Number(iso.slice(8))}
              <span class="dots" aria-hidden="true">
                {evDates.has(iso) && <span class="dot-ev"></span>}
                {dlDates.has(iso) && <span class="dot-dl"></span>}
              </span>
            </button>
          );
        })}
      </div>

      <div class="panel-head agenda-head">
        <h3>Agenda {relativeDayLabel(sel, today)}</h3>
        {!adding && <button type="button" class="btn small-btn" onClick={() => { setAdding(true); setError(''); }}>+ acara</button>}
      </div>

      {adding ? (
        <div class="stack-tight">
          <label for="ev-title" class="sr-only">Nama acara</label>
          <input id="ev-title" class="input" value={title} placeholder="Nama acara, misalnya Rapat KKN" onInput={(e) => { setTitle(e.currentTarget.value); setError(''); }} onKeyDown={(e) => { if (e.key === 'Enter') save(); }} />
          <div class="row">
            <label for="ev-start" class="small muted">Mulai</label>
            <input id="ev-start" class="input" type="time" value={startT} onInput={(e) => { setStartT(e.currentTarget.value); setError(''); }} />
            <label for="ev-end" class="small muted">Selesai</label>
            <input id="ev-end" class="input" type="time" value={endT} onInput={(e) => { setEndT(e.currentTarget.value); setError(''); }} />
            <label for="ev-cat" class="sr-only">Kategori acara</label>
            <select id="ev-cat" class="input grow" value={catId} onChange={(e) => setCatDraft(e.currentTarget.value)}>
              {cats.map((c) => <option value={c.id}>{c.name}</option>)}
            </select>
          </div>
          {error && <p class="error small" role="alert">{error}</p>}
          <div class="row end">
            <button type="button" class="btn small-btn" onClick={() => setAdding(false)}>Batal</button>
            <button type="button" class="btn primary small-btn" onClick={save}>Simpan acara</button>
          </div>
        </div>
      ) : (
        <>
          <ul class="agenda">
            {agenda.map((a) =>
              a.kind === 'event' ? (
                <li>
                  <span class="agenda-time">{dotTime(a.e.start)}{a.e.end ? `–${dotTime(a.e.end)}` : ''}</span>
                  <span class="grow agenda-title">{a.e.title}</span>
                  <span class="tag">{doc.categories[a.e.categoryId]?.name ?? 'Umum'}</span>
                  <button type="button" class="icon-btn" aria-label={`Hapus acara: ${a.e.title}`} onClick={() => mutate((d) => remove(d, 'events', a.e.id))}>
                    <svg aria-hidden="true" width="12" height="12" viewBox="0 0 14 14"><path d="M2 2l10 10M12 2L2 12" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
                  </button>
                </li>
              ) : (
                <li>
                  <span class="agenda-time warn">Tenggat</span>
                  <span class="grow agenda-title">{a.d.title}</span>
                  <span class="tag">{doc.categories[a.d.categoryId]?.name ?? 'Umum'}</span>
                </li>
              )
            )}
          </ul>
          {!agenda.length && <p class="muted small empty">Tidak ada acara. Tambahkan lewat + acara.</p>}
        </>
      )}
    </section>
  );
}
