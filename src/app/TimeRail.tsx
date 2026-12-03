import { isoOf } from '../lib/date';
import { focusOf, sessionsOn } from '../lib/focus';
import { PHASE_LABEL, phaseOf, useMotion, useWeather } from '../lib/ambient';
import { useDoc } from '../lib/store';

const START_H = 7;
const SPAN_H = 15;
const HOURS = ['07', '10', '13', '16', '19', '22'];

export function TimeRail({ now }: { now: Date }) {
  const doc = useDoc();
  const weather = useWeather();
  const motion = useMotion();
  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), START_H).getTime();
  const pct = (t: number) => Math.max(0, Math.min(100, ((t - dayStart) / (SPAN_H * 3_600_000)) * 100));
  const sessions = sessionsOn(doc, isoOf(now));
  const f = focusOf(doc);
  const live = f.running && f.mode === 'fokus' && f.segmentStart ? f.segmentStart : 0;
  const ambient = PHASE_LABEL[phaseOf(now)] + (weather ? `, ${weather.label} ${weather.temp}°C` : '');

  return (
    <section class="rail-card" aria-labelledby="rail-h">
      <div class="rail-head">
        <h2 id="rail-h">Hari ini, 07.00 sampai 22.00</h2>
        <div class="row">
          <span class="rail-ambient">{ambient}</span>
          <span class="muted small">{sessions.length} sesi fokus</span>
          <button type="button" class="btn small-btn" aria-pressed={motion.paused} onClick={motion.toggle} disabled={motion.reduced} title={motion.reduced ? 'Animasi dimatikan oleh pengaturan sistem' : undefined}>
            {motion.paused || motion.reduced ? 'Putar animasi' : 'Jeda animasi'}
          </button>
        </div>
      </div>
      <div class="rail" role="img" aria-label={`${sessions.length} sesi fokus hari ini`}>
        {sessions.map((s) => (
          <div class="rail-focus" title={`Fokus ${doc.categories[s.categoryId]?.name ?? ''}, ${s.minutes} menit`} style={{ left: `${pct(s.start)}%`, width: `${Math.max(0.6, pct(s.end) - pct(s.start))}%` }}></div>
        ))}
        {live > 0 && <div class="rail-focus running" style={{ left: `${pct(live)}%`, width: `${Math.max(0.6, pct(now.getTime()) - pct(live))}%` }}></div>}
        <div class="rail-now" style={{ left: `${pct(now.getTime())}%` }}></div>
      </div>
      <div class="rail-hours" aria-hidden="true">{HOURS.map((h) => <span>{h}</span>)}</div>
    </section>
  );
}
