import { useState } from 'preact/hooks';
import { live, newId } from '../lib/model';
import { mutate, put, remove, useDoc } from '../lib/store';

const mark = (name: string) => (name.replace(/[^A-Za-z0-9]/g, '').slice(0, 2) || '?').replace(/^./, (c) => c.toUpperCase());

export function QuickLinks() {
  const doc = useDoc();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const links = live(doc.links).sort((a, b) => a.order - b.order);

  const add = () => {
    const n = name.trim();
    const raw = url.trim();
    if (!n) return setError('Isi nama tautannya.');
    if (!raw) return setError('Isi alamat web-nya.');
    if (/^(file|javascript|data):/i.test(raw) || /^[a-z]:\\/i.test(raw)) {
      return setError('Untuk sekarang hanya alamat web. Folder di laptop butuh aplikasi pendamping di Windows.');
    }
    const full = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    if (!/^https?:\/\/[^\s.]+\.[^\s]+$/i.test(full)) return setError('Alamatnya kurang lengkap, contoh: krised.com');
    mutate((d) => put(d, 'links', { id: newId('l'), name: n, url: full, order: Math.max(0, ...links.map((l) => l.order)) + 1, updatedAt: 0 }));
    setName('');
    setUrl('');
    setError('');
  };

  return (
    <section class="panel links" aria-labelledby="ln-h">
      <div class="panel-head">
        <h2 id="ln-h">Buka cepat</h2>
        <button type="button" class="btn small-btn" aria-expanded={editing} onClick={() => { setEditing(!editing); setError(''); }}>{editing ? 'Selesai' : 'Atur'}</button>
      </div>
      {!editing ? (
        links.length ? (
          <div class="link-grid">
            {links.map((l) => (
              <a class="link-tile" href={l.url} target="_blank" rel="noopener">
                <span class="link-mark" aria-hidden="true">{mark(l.name)}</span>
                <span class="link-name">{l.name}</span>
              </a>
            ))}
          </div>
        ) : (
          <p class="muted small empty">Belum ada tautan. Klik Atur untuk menambah.</p>
        )
      ) : (
        <>
          <ul class="link-edit">
            {links.map((l) => (
              <li>
                <span class="strong link-edit-name">{l.name}</span>
                <span class="muted small grow link-edit-url">{l.url}</span>
                <button type="button" class="btn small-btn danger" aria-label={`Hapus tautan ${l.name}`} onClick={() => mutate((d) => remove(d, 'links', l.id))}>Hapus</button>
              </li>
            ))}
          </ul>
          <div class="row add-row">
            <label for="ln-name" class="sr-only">Nama tautan</label>
            <input id="ln-name" class="input link-name-input" maxLength={18} value={name} placeholder="Nama" onInput={(e) => { setName(e.currentTarget.value); setError(''); }} />
            <label for="ln-url" class="sr-only">Alamat web</label>
            <input id="ln-url" class="input grow" value={url} placeholder="alamat web, misalnya krised.com" onInput={(e) => { setUrl(e.currentTarget.value); setError(''); }} onKeyDown={(e) => { if (e.key === 'Enter') add(); }} />
            <button type="button" class="btn primary small-btn" onClick={add}>Tambah</button>
          </div>
          {error && <p class="error small" role="alert">{error}</p>}
        </>
      )}
    </section>
  );
}
