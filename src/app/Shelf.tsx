import { isoOf } from '../lib/date';
import { sessionsOn } from '../lib/focus';
import { live } from '../lib/model';
import { useDoc } from '../lib/store';
import { Bookshelf } from './Bookshelf';
import { Cat } from './Cat';

export function Shelf({ now }: { now: Date }) {
  const doc = useDoc();
  const today = isoOf(now);
  const sessions = sessionsOn(doc, today);
  const minutes = sessions.reduce((a, s) => a + s.minutes, 0);
  const done = live(doc.tasks).filter((t) => t.done && t.date === today).length;

  return (
    <section class="shelf" aria-label="Rak buku dan ringkasan hari ini">
      <Bookshelf />
      <Cat />
      <dl class="summary">
        <div><dt>sesi fokus</dt><dd>{sessions.length}</dd></div>
        <div><dt>menit fokus</dt><dd>{minutes}</dd></div>
        <div><dt>tugas beres</dt><dd>{done}</dd></div>
      </dl>
    </section>
  );
}
