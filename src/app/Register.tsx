import { useState } from 'preact/hooks';
import { api, ApiError } from '../lib/api';

function guessDeviceName(): string {
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return 'HP Android';
  if (/Windows/i.test(ua)) return 'Laptop Windows';
  return 'Perangkat baru';
}

export function Register({ note, onDone }: { note?: string; onDone: () => void }) {
  const [code, setCode] = useState('');
  const [name, setName] = useState(guessDeviceName());
  const [error, setError] = useState(note ?? '');
  const [busy, setBusy] = useState(false);

  const submit = async (e: Event) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) return setError('Isi kode dan nama perangkat dulu.');
    setBusy(true);
    try {
      await api.register(code.trim(), name.trim());
      onDone();
    } catch (x) {
      setError(x instanceof ApiError ? x.message : 'Gagal mendaftar.');
      setBusy(false);
    }
  };

  return (
    <section class="card narrow center-card" aria-labelledby="reg-h">
      <h1 id="reg-h">ProDesk</h1>
      <p class="muted">Perangkat ini belum terdaftar. Masukkan kode pendaftaran yang kamu simpan di server.</p>
      <form class="stack" onSubmit={submit} noValidate>
        <label for="code">Kode pendaftaran</label>
        <input id="code" class="input" type="password" autoComplete="off" value={code} onInput={(e) => setCode(e.currentTarget.value)} />
        <label for="dev-name">Nama perangkat</label>
        <input id="dev-name" class="input" maxLength={40} value={name} onInput={(e) => setName(e.currentTarget.value)} />
        <p class="error" role="alert">{error}</p>
        <button class="btn primary" type="submit" disabled={busy}>{busy ? 'Mendaftarkan...' : 'Daftarkan perangkat'}</button>
      </form>
    </section>
  );
}
