import { useEffect, useState } from 'preact/hooks';
import { clock } from '../lib/date';
import { useSync } from '../lib/store';
import { ProjectBoard } from './ProjectBoard';

const STATUS_TEXT = {
  tersimpan: 'Tersimpan',
  menyimpan: 'Menyimpan...',
  offline: 'Offline, perubahan menunggu internet',
  galat: 'Gagal tersimpan'
} as const;

function useNow(stepMs = 1000) {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), stepMs);
    return () => window.clearInterval(t);
  }, [stepMs]);
  return now;
}

function SyncChip() {
  const { status, note } = useSync();
  return (
    <p class={`sync sync-${status}`} role="status" title={note || undefined}>
      <span class="dot" aria-hidden="true"></span>
      {STATUS_TEXT[status]}
    </p>
  );
}

function Upcoming({ title, text }: { title: string; text: string }) {
  return (
    <section class="panel upcoming" aria-label={title}>
      <h2>{title}</h2>
      <p class="muted">{text}</p>
    </section>
  );
}

export function Dashboard({ device, onLogout }: { device: string; onLogout: () => void }) {
  const now = useNow();
  const dayLabel = now.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <div class="shell">
      <aside class="icon-zone" aria-label="Zona ikon Desktop">
        <p>ikon Desktop</p>
      </aside>
      <div class="main">
        <header class="topbar">
          <div>
            <p class="day">{dayLabel}</p>
            <p class="time">{clock(now)}</p>
          </div>
          <div class="topbar-right">
            <SyncChip />
            <details class="device">
              <summary>{device}</summary>
              <div class="device-menu">
                <p class="muted small">Perangkat ini terdaftar di ProDesk.</p>
                <button class="btn danger small-btn" type="button" onClick={onLogout}>Keluarkan perangkat ini</button>
              </div>
            </details>
          </div>
        </header>
        <div class="grid">
          <ProjectBoard />
          <Upcoming title="Fokus" text="Timer fokus, garis waktu, dan kucing menyusul di modul berikutnya." />
          <Upcoming title="Kalender" text="Kalender, acara, dan tenggat menyusul setelah modul fokus." />
        </div>
      </div>
    </div>
  );
}
