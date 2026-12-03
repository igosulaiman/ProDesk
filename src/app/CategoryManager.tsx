import { useState } from 'preact/hooks';
import { Category, live, newId } from '../lib/model';
import { mutate, put, remove, useDoc } from '../lib/store';

const MAX_NAME = 16;
const FALLBACK_ID = 'cat-umum';

export function CategoryManager({ cats }: { cats: Category[] }) {
  const doc = useDoc();
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  const taken = (name: string, except?: string) => cats.some((c) => c.id !== except && c.name.toLowerCase() === name.toLowerCase());
  const count = (id: string) => live(doc.tasks).filter((t) => t.categoryId === id).length;

  const add = () => {
    const name = draft.trim();
    setNotice('');
    if (!name) return setError('Tulis nama kategori dulu.');
    if (taken(name)) return setError(`Kategori "${name}" sudah ada.`);
    mutate((d) => put(d, 'categories', { id: newId('cat'), name, order: Math.max(0, ...cats.map((c) => c.order)) + 1, updatedAt: 0 }));
    setDraft('');
    setError('');
    setNotice(`"${name}" ditambahkan.`);
  };

  const rename = (c: Category) => {
    const name = editName.trim();
    if (!name) return setError('Nama kategori tidak boleh kosong.');
    if (taken(name, c.id)) return setError(`Kategori "${name}" sudah ada.`);
    mutate((d) => put(d, 'categories', { ...c, name }));
    setEditing(null);
    setError('');
    setNotice(`Nama diganti jadi "${name}".`);
  };

  const del = (c: Category) => {
    setError('');
    if (cats.length === 1) return setError('Minimal harus ada satu kategori.');
    const target = c.id === FALLBACK_ID ? cats.find((x) => x.id !== c.id)! : null;
    const tasks = live(doc.tasks).filter((t) => t.categoryId === c.id);
    const rules = live(doc.rules).filter((r) => r.categoryId === c.id);
    let targetName = target?.name ?? 'Umum';
    mutate((d) => {
      let targetId = target?.id ?? FALLBACK_ID;
      if (!target && (tasks.length || rules.length)) {
        const existing = d.categories[FALLBACK_ID];
        if (!existing || existing.deleted) {
          put(d, 'categories', { id: FALLBACK_ID, name: 'Umum', order: Math.max(0, ...cats.map((x) => x.order)) + 1, updatedAt: 0 });
        } else targetName = existing.name;
      }
      tasks.forEach((t) => put(d, 'tasks', { ...t, categoryId: targetId }));
      rules.forEach((r) => put(d, 'rules', { ...r, categoryId: targetId }));
      remove(d, 'categories', c.id);
    });
    const moved = tasks.length + rules.length;
    setNotice(`"${c.name}" dihapus.` + (moved ? ` ${tasks.length} tugas pindah ke ${targetName}.` : ''));
  };

  return (
    <div class="cat-manager">
      <p class="muted small">Kategori dipakai di papan proyek, dan nanti juga di timer fokus, acara, dan tenggat.</p>
      <ul class="cat-list">
        {cats.map((c) => (
          <li key={c.id}>
            {editing === c.id ? (
              <>
                <label for={`ren-${c.id}`} class="sr-only">Nama baru untuk {c.name}</label>
                <input id={`ren-${c.id}`} class="input grow" maxLength={MAX_NAME} value={editName} onInput={(e) => setEditName(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter') rename(c); if (e.key === 'Escape') setEditing(null); }} />
                <button type="button" class="btn small-btn primary" onClick={() => rename(c)}>Simpan</button>
                <button type="button" class="btn small-btn" onClick={() => setEditing(null)}>Batal</button>
              </>
            ) : (
              <>
                <span class="grow strong">{c.name}</span>
                <span class="muted small">{count(c.id)} tugas</span>
                <button type="button" class="btn small-btn" aria-label={`Ganti nama ${c.name}`} onClick={() => { setEditing(c.id); setEditName(c.name); setError(''); }}>Ganti nama</button>
                <button type="button" class="btn small-btn danger" aria-label={`Hapus kategori ${c.name}`} onClick={() => del(c)}>Hapus</button>
              </>
            )}
          </li>
        ))}
      </ul>
      {notice && <p class="notice small" role="status">{notice}</p>}
      <div class="row add-row">
        <label for="cat-new" class="sr-only">Nama kategori baru</label>
        <input id="cat-new" class="input grow" maxLength={MAX_NAME} value={draft} placeholder="Kategori baru, misalnya Kuliah" onInput={(e) => { setDraft(e.currentTarget.value); setError(''); }} onKeyDown={(e) => { if (e.key === 'Enter') add(); }} />
        <button type="button" class="btn primary" onClick={add}>Tambah</button>
      </div>
      {error && <p class="error small" role="alert">{error}</p>}
    </div>
  );
}
