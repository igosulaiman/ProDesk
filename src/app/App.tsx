import { useEffect, useState } from 'preact/hooks';
import { api, ApiError, forget, savedDeviceName, savedToken } from '../lib/api';
import { clearCache, startSync } from '../lib/store';
import { Register } from './Register';
import { Dashboard } from './Dashboard';

type Phase = { kind: 'register'; note?: string } | { kind: 'checking' } | { kind: 'ready'; device: string } | { kind: 'error'; note: string };

export function App() {
  const [phase, setPhase] = useState<Phase>(savedToken() ? { kind: 'checking' } : { kind: 'register' });

  const check = async () => {
    if (!savedToken()) return setPhase({ kind: 'register' });
    setPhase({ kind: 'checking' });
    try {
      const me = await api.me();
      setPhase({ kind: 'ready', device: me.device.name });
    } catch (x) {
      if (x instanceof ApiError && x.status === 401) {
        forget();
        clearCache();
        return setPhase({ kind: 'register', note: 'Perangkat ini sudah tidak terdaftar. Daftarkan ulang.' });
      }
      // Offline: tetap buka dashboard dari data tersimpan di perangkat.
      if (x instanceof ApiError && x.status === 0) return setPhase({ kind: 'ready', device: savedDeviceName() || 'Perangkat ini' });
      setPhase({ kind: 'error', note: x instanceof ApiError ? x.message : 'Gagal memuat.' });
    }
  };

  useEffect(() => {
    check();
  }, []);

  useEffect(() => {
    if (phase.kind === 'ready') startSync();
  }, [phase.kind]);

  if (phase.kind === 'register') return <Register note={phase.note} onDone={check} />;
  if (phase.kind === 'checking') return <p class="center muted">Menghubungkan ke ProDesk...</p>;
  if (phase.kind === 'error')
    return (
      <section class="card narrow center-card">
        <h1>ProDesk</h1>
        <p class="error" role="alert">{phase.note}</p>
        <button class="btn primary" type="button" onClick={check}>Coba lagi</button>
      </section>
    );
  return (
    <Dashboard
      device={phase.device}
      onLogout={() => {
        forget();
        clearCache();
        setPhase({ kind: 'register' });
      }}
    />
  );
}
