import './style.css';
import { api, ApiError, forget, savedToken } from './api';

const app = document.getElementById('app')!;

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const timeFmt = (ms: number) =>
  ms ? new Date(ms).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : 'belum pernah';

function guessDeviceName(): string {
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return 'HP Android';
  if (/Windows/i.test(ua)) return 'Laptop Windows';
  return 'Perangkat baru';
}

function renderLoading(text: string) {
  app.innerHTML = `<section class="card"><p class="muted">${esc(text)}</p></section>`;
}

function renderRegister(message = '') {
  app.innerHTML = `
    <section class="card" aria-labelledby="reg-h">
      <h1 id="reg-h">ProDesk</h1>
      <p class="muted">Perangkat ini belum terdaftar. Masukkan kode pendaftaran yang kamu simpan di server.</p>
      <form id="reg" novalidate>
        <label for="code">Kode pendaftaran</label>
        <input id="code" type="password" autocomplete="off" required>
        <label for="name">Nama perangkat</label>
        <input id="name" value="${esc(guessDeviceName())}" maxlength="40" required>
        <p id="reg-err" class="error" role="alert">${esc(message)}</p>
        <button class="primary" type="submit">Daftarkan perangkat</button>
      </form>
    </section>`;
  const form = document.getElementById('reg') as HTMLFormElement;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = (document.getElementById('code') as HTMLInputElement).value.trim();
    const name = (document.getElementById('name') as HTMLInputElement).value.trim();
    const err = document.getElementById('reg-err')!;
    if (!code || !name) {
      err.textContent = 'Isi kode dan nama perangkat dulu.';
      return;
    }
    const btn = form.querySelector('button')!;
    btn.disabled = true;
    btn.textContent = 'Mendaftarkan...';
    try {
      await api.register(code, name);
      start();
    } catch (x) {
      err.textContent = x instanceof ApiError ? x.message : 'Gagal mendaftar.';
      btn.disabled = false;
      btn.textContent = 'Daftarkan perangkat';
    }
  });
}

async function renderHome(deviceName: string) {
  const [health, state] = await Promise.all([api.health(), api.getState()]);
  let version = state.version;
  let tests = Number((state.data as { syncTests?: number }).syncTests ?? 0);
  app.innerHTML = `
    <section class="card" aria-labelledby="home-h">
      <h1 id="home-h">ProDesk tersambung</h1>
      <dl class="facts">
        <div><dt>Perangkat ini</dt><dd>${esc(deviceName)}</dd></div>
        <div><dt>Server</dt><dd>${health.db ? 'Aktif, database tersambung' : 'Aktif, database belum tersambung'}</dd></div>
        <div><dt>Terakhir disimpan</dt><dd id="saved-at">${esc(timeFmt(state.updatedAt))}</dd></div>
        <div><dt>Tes sinkron</dt><dd id="tests">${tests} kali</dd></div>
      </dl>
      <p class="muted">Klik tombol di bawah, lalu buka ProDesk di perangkat lain. Angka tes sinkron harus sama.</p>
      <p id="home-err" class="error" role="alert"></p>
      <div class="row">
        <button id="test" class="primary" type="button">Tambah tes sinkron</button>
        <button id="reload" type="button">Muat ulang</button>
      </div>
      <button id="logout" class="link" type="button">Keluarkan perangkat ini</button>
    </section>`;
  const err = document.getElementById('home-err')!;
  document.getElementById('test')!.addEventListener('click', async () => {
    err.textContent = '';
    try {
      const next = { ...state.data, syncTests: tests + 1 };
      const r = await api.putState(next, version);
      version = r.version;
      tests += 1;
      state.data = next;
      document.getElementById('tests')!.textContent = tests + ' kali';
      document.getElementById('saved-at')!.textContent = timeFmt(r.updatedAt);
    } catch (x) {
      if (x instanceof ApiError && x.status === 409) {
        err.textContent = 'Data sudah diubah dari perangkat lain. Klik Muat ulang dulu.';
      } else {
        err.textContent = x instanceof ApiError ? x.message : 'Gagal menyimpan.';
      }
    }
  });
  document.getElementById('reload')!.addEventListener('click', () => start());
  document.getElementById('logout')!.addEventListener('click', () => {
    forget();
    renderRegister();
  });
}

async function start() {
  if (!savedToken()) return renderRegister();
  renderLoading('Menghubungkan ke server...');
  try {
    const me = await api.me();
    await renderHome(me.device.name);
  } catch (x) {
    if (x instanceof ApiError && x.status === 401) {
      forget();
      return renderRegister('Perangkat ini sudah tidak terdaftar. Daftarkan ulang.');
    }
    app.innerHTML = `<section class="card"><h1>ProDesk</h1><p class="error" role="alert">${esc(
      x instanceof ApiError ? x.message : 'Gagal memuat.'
    )}</p><button id="retry" class="primary" type="button">Coba lagi</button></section>`;
    document.getElementById('retry')!.addEventListener('click', () => start());
  }
}

start();
