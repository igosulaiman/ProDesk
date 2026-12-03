import { useEffect, useRef } from 'preact/hooks';
import { clock } from '../lib/date';
import { finishIfDue } from '../lib/focus';
import { getDoc, useSync } from '../lib/store';
import { useNow } from '../lib/useNow';
import { Ambient } from './Ambient';
import { Calendar } from './Calendar';
import { Deadlines } from './Deadlines';
import { FocusPanel } from './FocusPanel';
import { NotesLayer, NotesPanel } from './Notes';
import { QuickLinks } from './QuickLinks';
import { ProjectBoard } from './ProjectBoard';
import { Shelf } from './Shelf';
import { TimeRail } from './TimeRail';

const STATUS_TEXT = {
  tersimpan: 'Tersimpan',
  menyimpan: 'Menyimpan...',
  offline: 'Offline, perubahan menunggu internet',
  galat: 'Gagal tersimpan'
} as const;

function SyncChip() {
  const { status, note } = useSync();
  return (
    <p class={`sync sync-${status}`} role="status" title={note || undefined}>
      <span class="dot" aria-hidden="true"></span>
      {STATUS_TEXT[status]}
    </p>
  );
}

export function Dashboard({ device, onLogout }: { device: string; onLogout: () => void }) {
  const now = useNow();
  const mainRef = useRef<HTMLDivElement>(null);
  const layer = () => mainRef.current;
  const dayLabel = now.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  useEffect(() => {
    finishIfDue(getDoc());
  }, [now]);

  return (
    <div class="shell">
      <Ambient now={now} />
      <aside class="icon-zone" aria-label="Zona ikon Desktop">
        <p>ikon Desktop</p>
      </aside>
      <div class="main" ref={mainRef}>
        <header class="topbar">
          <div class="clock-block">
            <p class="day">{dayLabel}</p>
            <p class="time">{clock(now)}</p>
          </div>
          <TimeRail now={now} />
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
          <div class="col col-work">
            <ProjectBoard />
            <Deadlines />
          </div>
          <div class="col col-focus">
            <FocusPanel />
            <NotesPanel layer={layer} />
          </div>
          <div class="col col-plan">
            <Calendar />
            <QuickLinks />
          </div>
        </div>
        <Shelf now={now} />
        <NotesLayer layer={layer} />
      </div>
    </div>
  );
}
