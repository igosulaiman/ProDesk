import { isoOf } from '../lib/date';
import { focusOf, sessionsOn } from '../lib/focus';
import { PHASE_LABEL, phaseOf, useMotion, useWeather } from '../lib/ambient';
import { live as liveItems } from '../lib/model';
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
  const at = (hm: string) => {
    const [h, m] = hm.split(':').map(Number);
    return new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m).getTime();
  };
  const events = liveItems(doc.events).filter((e) => e.date === isoOf(now)).sort((a, b) => a.start.localeCompare(b.start));
  const f = focusOf(doc);
  const live = f.running && f.mode === 'fokus' && f.segmentStart ? f.segmentStart : 0;
  const ambient = PHASE_LABEL[phaseOf(now)] + (weather ? `, ${weather.label} ${weather.temp}°C` : '');

  return (
    <section class="rail-card" aria-labelledby="rail-h">
      <div class="rail-head">
        <h2 id="rail-h">Hari ini, 07.00 sampai 22.00</h2>
        <div class="row">
          <span class="rail-ambient">{ambient}</span>
          <span class="muted small">{events.length} acara · {sessions.length} sesi fokus</span>
          <button type="button" class="btn small-btn" aria-pressed={motion.paused} onClick={motion.toggle} disabled={motion.reduced} title={motion.reduced ? 'Animasi dimatikan oleh pengaturan sistem' : undefined}>
            {motion.paused || motion.reduced ? 'Putar animasi' : 'Jeda animasi'}
          </button>
        </div>
      </div>
      <div class="rail" role="img" aria-label={`${events.length} acara dan ${sessions.length} sesi fokus hari ini`}>
        {events.map((e) => {
          const s = at(e.start);
          const en = e.end ? at(e.end) : s + 3_600_000;
          return (
            <div class="rail-event" title={`${e.start.replace(':', '.')} ${e.title}`} style={{ left: `${pct(s)}%`, width: `${Math.max(0.8, pct(en) - pct(s))}%` }}>{e.title}</div>
          );
        })}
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
