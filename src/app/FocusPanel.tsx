import { isoOf } from '../lib/date';
import { focusOf, finishIfDue, LENGTH_MS, mmss, MODE_LABEL, pause, remainingMs, reset, sessionsOn, setCategory, setMode, start } from '../lib/focus';
import { FocusMode, live } from '../lib/model';
import { getDoc, useDoc } from '../lib/store';
import { useNow } from '../lib/useNow';

const MODES: FocusMode[] = ['fokus', 'rehat', 'panjang'];

export function FocusPanel() {
  const doc = useDoc();
  const now = useNow();
  const f = focusOf(doc);
  const cats = live(doc.categories).sort((a, b) => a.order - b.order);
  const catName = doc.categories[f.categoryId]?.deleted ? 'Umum' : doc.categories[f.categoryId]?.name ?? 'Umum';
  const left = remainingMs(f, now.getTime());
  const fresh = !f.running && f.leftMs >= LENGTH_MS[f.mode];
  const mainLabel = f.running ? 'Jeda' : fresh ? (f.mode === 'fokus' ? 'Mulai fokus' : 'Mulai rehat') : 'Lanjutkan';

  const today = sessionsOn(doc, isoOf(now));
  const minutesBy = new Map<string, number>();
  today.forEach((s) => minutesBy.set(s.categoryId, (minutesBy.get(s.categoryId) ?? 0) + s.minutes));
  const max = Math.max(1, ...minutesBy.values());

  return (
    <section class="panel focus" aria-labelledby="focus-h">
      <div class="panel-head">
        <h2 id="focus-h">Fokus</h2>
        <div class="seg" role="group" aria-label="Mode timer">
          {MODES.map((m) => (
            <button type="button" class={f.mode === m ? 'seg-btn on' : 'seg-btn'} aria-pressed={f.mode === m} onClick={() => setMode(getDoc(), m)}>{MODE_LABEL[m]}</button>
          ))}
        </div>
      </div>
      <div class="focus-body">
        <p class="muted">{f.mode === 'fokus' ? `Fokus untuk ${catName}` : f.mode === 'rehat' ? 'Rehat sebentar' : 'Rehat panjang'}</p>
        <p class="timer" role="timer" aria-label={`Sisa waktu ${mmss(left)}`}>{mmss(left)}</p>
        <div class="chips center-chips" role="group" aria-label="Kategori sesi ini">
          {cats.map((c) => (
            <button type="button" class={f.categoryId === c.id ? 'chip on-soft' : 'chip'} aria-pressed={f.categoryId === c.id} onClick={() => setCategory(getDoc(), c.id)}>{c.name}</button>
          ))}
        </div>
      </div>
      <div class="row focus-actions">
        <button type="button" class="btn primary big" onClick={() => (f.running ? pause(getDoc()) : start(getDoc()))}>{mainLabel}</button>
        <button type="button" class="btn big-soft" onClick={() => reset(getDoc())}>Ulang</button>
        <button type="button" class="btn big-soft" onClick={() => finishIfDue(getDoc(), true)}>Lewati</button>
      </div>
      <div class="focus-stats">
        <h3>Waktu fokus hari ini per kategori</h3>
        {minutesBy.size === 0 ? (
          <p class="muted small">Belum ada sesi. Pilih kategori, lalu mulai fokus.</p>
        ) : (
          [...minutesBy.entries()].map(([id, min]) => (
            <div class="bar-row">
              <span class="muted">{doc.categories[id]?.name ?? 'Umum'}</span>
              <div class="bar"><div style={{ width: `${Math.round((min / max) * 100)}%` }}></div></div>
              <span>{min} mnt</span>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
