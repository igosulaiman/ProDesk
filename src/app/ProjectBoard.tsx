import { useEffect, useMemo, useState } from 'preact/hooks';
import { fmtIso, relativeDayLabel, shiftIso, todayIso } from '../lib/date';
import { carriedDays, Category, FREQ_LABEL, Freq, live, newId, Task } from '../lib/model';
import { cheer, ensureDay, mutate, put, remove, useDoc } from '../lib/store';
import { CategoryManager } from './CategoryManager';

const STUCK_DAYS = 3;
type Repeat = 'sekali' | Freq;

function Chevron({ dir }: { dir: 'left' | 'right' }) {
  return (
    <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12">
      <path d={dir === 'left' ? 'M8 2L4 6l4 4' : 'M4 2l4 4-4 4'} fill="none" stroke="currentColor" stroke-width="2" />
    </svg>
  );
}

function TaskRow({ task, cats, today }: { task: Task; cats: Record<string, Category>; today: string }) {
  const doc = useDoc();
  const [splitting, setSplitting] = useState(false);
  const [splitText, setSplitText] = useState('');
  const [splitError, setSplitError] = useState('');
  const [repeatOpen, setRepeatOpen] = useState(false);

  const n = carriedDays(task, today);
  const stuck = n >= STUCK_DAYS;
  const rule = task.ruleId ? doc.rules[task.ruleId] : undefined;
  const activeRule = rule && !rule.deleted ? rule : undefined;
  const catName = cats[task.categoryId]?.name ?? 'Umum';
  const boxId = `t-${task.id}`;

  const toggle = () => {
    mutate((d) => put(d, 'tasks', { ...task, done: !task.done }));
    if (!task.done) cheer();
  };
  const del = () => mutate((d) => remove(d, 'tasks', task.id));
  const toTomorrow = () => mutate((d) => put(d, 'tasks', { ...task, date: shiftIso(today, 1), from: undefined }));
  const stopRepeat = () => {
    if (!activeRule) return;
    mutate((d) => {
      remove(d, 'rules', activeRule.id);
      live(d.tasks)
        .filter((t) => t.ruleId === activeRule.id && !t.done && t.date > today)
        .forEach((t) => remove(d, 'tasks', t.id));
    });
    setRepeatOpen(false);
  };
  const saveSplit = () => {
    const lines = splitText.split('\n').map((x) => x.trim()).filter(Boolean);
    if (!lines.length) return setSplitError('Tulis minimal satu tugas kecil.');
    mutate((d) => {
      remove(d, 'tasks', task.id);
      lines.forEach((text) => put(d, 'tasks', { id: newId('t'), text, categoryId: task.categoryId, done: false, date: task.date, updatedAt: 0 }));
    });
    setSplitting(false);
  };

  return (
    <li class="task">
      <div class="task-main">
        <input type="checkbox" id={boxId} checked={task.done} onChange={toggle} />
        <label for={boxId} class={task.done ? 'task-text done' : 'task-text'}>{task.text}</label>
        {n > 0 && !stuck && <span class="tag-warn">dari {fmtIso(task.from!, { weekday: 'short', day: 'numeric', month: 'short' })}</span>}
        {stuck && <span class="tag-danger">terbawa {n} hari</span>}
        {activeRule && (
          <button type="button" class="ghost tiny" aria-expanded={repeatOpen} onClick={() => setRepeatOpen(!repeatOpen)} aria-label={`Tugas berulang ${FREQ_LABEL[activeRule.freq]}. Buka pilihan`}>
            <svg aria-hidden="true" width="12" height="12" viewBox="0 0 16 16"><path d="M13 5.5A5.5 5.5 0 0 0 3 4.6M3 1.5v3.2h3.2M3 10.5A5.5 5.5 0 0 0 13 11.4M13 14.5v-3.2H9.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
            {FREQ_LABEL[activeRule.freq]}
          </button>
        )}
        <span class="tag">{catName}</span>
        <button type="button" class="icon-btn" aria-label={`Hapus tugas: ${task.text}`} onClick={del}>
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14"><path d="M2 2l10 10M12 2L2 12" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
        </button>
      </div>
      {stuck && !splitting && (
        <div class="task-sub">
          <span class="muted small">Masih terlalu besar?</span>
          <button type="button" class="btn small-btn" onClick={() => { setSplitting(true); setSplitText(''); setSplitError(''); }}>Pecah jadi kecil</button>
          <button type="button" class="btn small-btn" onClick={toTomorrow}>Jadwalkan besok</button>
          <button type="button" class="btn small-btn danger" onClick={del}>Hapus</button>
        </div>
      )}
      {splitting && (
        <div class="task-sub column">
          <label for={`split-${task.id}`} class="small strong">Satu baris untuk satu tugas kecil</label>
          <textarea id={`split-${task.id}`} class="input" rows={3} value={splitText} placeholder={'Kumpulkan data\nTulis draf\nKirim ke atasan'} onInput={(e) => { setSplitText(e.currentTarget.value); setSplitError(''); }} />
          {splitError && <p class="error small" role="alert">{splitError}</p>}
          <div class="row end">
            <button type="button" class="btn small-btn" onClick={() => setSplitting(false)}>Batal</button>
            <button type="button" class="btn primary small-btn" onClick={saveSplit}>Ganti dengan tugas kecil</button>
          </div>
        </div>
      )}
      {repeatOpen && activeRule && (
        <div class="task-sub">
          <span class="muted small">Berulang {FREQ_LABEL[activeRule.freq]} sejak {fmtIso(activeRule.start, { day: 'numeric', month: 'short', year: 'numeric' })}.</span>
          <button type="button" class="btn small-btn danger" onClick={stopRepeat}>Hentikan pengulangan</button>
        </div>
      )}
    </li>
  );
}

export function ProjectBoard() {
  const doc = useDoc();
  const today = todayIso();
  const [day, setDay] = useState(today);
  const [filter, setFilter] = useState<string>('semua');
  const [managing, setManaging] = useState(false);
  const [draft, setDraft] = useState('');
  const [draftCat, setDraftCat] = useState('');
  const [repeat, setRepeat] = useState<Repeat>('sekali');

  const cats = useMemo(() => live(doc.categories).sort((a, b) => a.order - b.order), [doc.categories]);
  const catId = cats.some((c) => c.id === draftCat) ? draftCat : cats[0]?.id ?? '';
  const activeFilter = filter === 'semua' || cats.some((c) => c.id === filter) ? filter : 'semua';

  useEffect(() => {
    ensureDay(day);
  }, [day, doc.rules]);

  const dayTasks = live(doc.tasks).filter((t) => t.date === day);
  const shown = dayTasks.filter((t) => activeFilter === 'semua' || t.categoryId === activeFilter).sort((a, b) => Number(a.done) - Number(b.done) || a.updatedAt - b.updatedAt);
  const done = dayTasks.filter((t) => t.done).length;
  const past = day < today;

  const addTask = () => {
    const text = draft.trim();
    if (!text || !catId) return;
    const target = past ? today : day;
    mutate((d) => {
      if (repeat === 'sekali') {
        put(d, 'tasks', { id: newId('t'), text, categoryId: catId, done: false, date: target, updatedAt: 0 });
      } else {
        const ruleId = newId('r');
        put(d, 'rules', { id: ruleId, text, categoryId: catId, freq: repeat, start: target, updatedAt: 0 });
        put(d, 'tasks', { id: `${ruleId}@${target}`, text, categoryId: catId, done: false, date: target, ruleId, occ: target, updatedAt: 0 });
      }
    });
    setDraft('');
    setRepeat('sekali');
    setDay(target);
  };

  const catMap = doc.categories;

  return (
    <section class="panel board" aria-labelledby="board-h">
      <div class="panel-head">
        <h2 id="board-h">Papan proyek</h2>
        <div class="row">
          <span class="muted small">{done} dari {dayTasks.length} beres</span>
          <button type="button" class="btn small-btn" aria-expanded={managing} onClick={() => setManaging(!managing)}>{managing ? 'Selesai' : 'Atur kategori'}</button>
        </div>
      </div>

      {managing ? (
        <CategoryManager cats={cats} />
      ) : (
        <>
          <div class="row day-nav">
            <button type="button" class="icon-btn bordered" aria-label="Hari sebelumnya" onClick={() => setDay(shiftIso(day, -1))}><Chevron dir="left" /></button>
            <p class="day-label" aria-live="polite">{relativeDayLabel(day, today)}</p>
            <button type="button" class="icon-btn bordered" aria-label="Hari berikutnya" onClick={() => setDay(shiftIso(day, 1))}><Chevron dir="right" /></button>
            {day !== today && <button type="button" class="btn small-btn" onClick={() => setDay(today)}>Hari ini</button>}
          </div>
          <div class="chips" role="group" aria-label="Saring per kategori">
            {[{ id: 'semua', name: 'Semua' }, ...cats].map((c) => (
              <button type="button" class={activeFilter === c.id ? 'chip on' : 'chip'} aria-pressed={activeFilter === c.id} onClick={() => setFilter(c.id)}>{c.name}</button>
            ))}
          </div>
          <ul class="tasks">
            {shown.map((t) => <TaskRow key={t.id} task={t} cats={catMap} today={today} />)}
          </ul>
          {!shown.length && (
            <p class="muted empty">
              {past ? 'Tidak ada tugas yang selesai di hari ini.' : 'Belum ada tugas untuk hari ini. Tambahkan di bawah.'}
            </p>
          )}
          {past && <p class="muted small">Tugas yang belum selesai di hari ini sudah pindah ke hari berikutnya.</p>}
          <div class="row add-row">
            <label for="task-new" class="sr-only">Tugas baru</label>
            <input id="task-new" class="input grow" value={draft} placeholder="Tugas baru" onInput={(e) => setDraft(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter') addTask(); }} />
            <label for="task-cat" class="sr-only">Kategori tugas</label>
            <select id="task-cat" class="input" value={catId} onChange={(e) => setDraftCat(e.currentTarget.value)}>
              {cats.map((c) => <option value={c.id}>{c.name}</option>)}
            </select>
            <label for="task-repeat" class="sr-only">Ulangi tugas</label>
            <select id="task-repeat" class="input" value={repeat} onChange={(e) => setRepeat(e.currentTarget.value as Repeat)}>
              <option value="sekali">Sekali</option>
              <option value="harian">Tiap hari</option>
              <option value="mingguan">Tiap minggu</option>
              <option value="bulanan">Tiap bulan</option>
            </select>
            <button type="button" class="btn primary" onClick={addTask}>Tambah</button>
          </div>
        </>
      )}
    </section>
  );
}
