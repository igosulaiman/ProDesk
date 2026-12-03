import { useEffect, useRef, useState } from 'preact/hooks';
import { useMotion } from '../lib/ambient';
import { focusOf } from '../lib/focus';
import { hasLateDeadline, live } from '../lib/model';
import { lastCheer, useDoc } from '../lib/store';

type Mood = 'walk' | 'happy' | 'stretch' | 'sleep' | 'sad' | 'idle';

const HOME = 72;
const NAP_SPOT = 18;
const SPEED_PX = 90;
const LABEL: Record<Mood, string> = {
  walk: 'Kucing sedang jalan-jalan',
  happy: 'Kucing senang. Klik untuk mengelus lagi',
  stretch: 'Kucing menguap, sesi fokus selesai',
  sleep: 'Kucing tidur selama kamu fokus',
  sad: 'Kucing lesu, ada tenggat yang lewat',
  idle: 'Kucing. Klik untuk mengelus'
};

export function Cat() {
  const doc = useDoc();
  const motion = useMotion();
  const track = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const [now, setNow] = useState(Date.now());
  const [x, setX] = useState(HOME);
  const [walk, setWalk] = useState<{ until: number; dur: number; facing: 1 | -1 } | null>(null);
  const [petAt, setPetAt] = useState(0);
  const [gaze, setGaze] = useState({ x: 0, y: 0 });
  const [blink, setBlink] = useState(false);
  const nextStroll = useRef(Date.now() + 20_000);

  const f = focusOf(doc);
  const sleeping = f.running && f.mode === 'fokus';
  const lastEnd = Math.max(0, ...live(doc.sessions).map((s) => s.end));
  const happy = now - Math.max(petAt, lastCheer()) < 2500;
  const stretching = now - lastEnd < 5000;
  const walking = !!walk && now < walk.until;
  const sad = hasLateDeadline(doc);
  const mood: Mood = walking ? 'walk' : happy ? 'happy' : stretching ? 'stretch' : sleeping ? 'sleep' : sad ? 'sad' : 'idle';

  const walkTo = (target: number) => {
    const width = track.current?.clientWidth ?? 600;
    const dist = (Math.abs(target - x) / 100) * width;
    if (!motion.on || dist < 4) {
      setX(target);
      setWalk(null);
      return;
    }
    const dur = Math.max(0.8, dist / SPEED_PX);
    setWalk({ until: Date.now() + dur * 1000, dur, facing: target > x ? 1 : -1 });
    setX(target);
  };

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    if (walking) return;
    if (sleeping && x !== NAP_SPOT) return walkTo(NAP_SPOT);
    if (!sleeping && x === NAP_SPOT && !stretching) return walkTo(HOME);
    if (!sleeping && motion.on && now > nextStroll.current && !happy) {
      nextStroll.current = now + 60_000 + Math.random() * 60_000;
      walkTo(Math.round(30 + Math.random() * 60));
    }
  }, [now, sleeping, walking, stretching, happy, motion.on]);

  useEffect(() => {
    if (!motion.on) return;
    const blinkT = window.setInterval(() => {
      if (Math.random() < 0.35) {
        setBlink(true);
        window.setTimeout(() => setBlink(false), 180);
      }
    }, 2500);
    const onMove = (e: PointerEvent) => {
      const r = btn.current?.getBoundingClientRect();
      if (!r) return;
      const cl = (v: number) => Math.max(-1, Math.min(1, v));
      const gx = Math.round(cl((e.clientX - (r.left + r.width / 2)) / 300) * 4) / 2;
      const gy = Math.round(cl((e.clientY - (r.top + r.height * 0.4)) / 300) * 3) / 2;
      setGaze((g) => (g.x === gx && g.y === gy ? g : { x: gx, y: gy }));
    };
    window.addEventListener('pointermove', onMove);
    return () => {
      window.clearInterval(blinkT);
      window.removeEventListener('pointermove', onMove);
    };
  }, [motion.on]);

  const eyesOpen = (mood === 'idle' || mood === 'sad') && !blink;
  const gy = mood === 'sad' ? 1.5 : gaze.y;
  const flip = walk?.facing === -1 ? 'translate(120 0) scale(-1 1)' : undefined;

  return (
    <div class="cat-track" ref={track}>
      <div class="cat" style={{ left: `${x}%`, transition: walking ? `left ${walk!.dur}s linear` : 'none' }}>
        {mood === 'happy' && (
          <svg class="cat-heart" aria-hidden="true" width="20" height="18" viewBox="0 0 20 18"><path d="M10 17S1 11 1 5.5A4.5 4.5 0 0 1 10 3.6 4.5 4.5 0 0 1 19 5.5C19 11 10 17 10 17z" fill="var(--accent)" /></svg>
        )}
        {mood === 'sleep' && <span class="cat-z" aria-hidden="true">z z</span>}
        <button ref={btn} type="button" class="cat-btn" aria-label={LABEL[mood]} title={LABEL[mood]} onClick={() => setPetAt(Date.now())}>
          <svg aria-hidden="true" width="120" height="100" viewBox="0 0 120 100" fill="var(--panel)" stroke="var(--soft)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            {mood === 'walk' && (
              <g transform={flip} class={motion.on ? 'walking' : undefined}>
                <path d="M24 60C10 54 10 38 18 32" fill="none" />
                <line class="leg" x1="34" y1="72" x2="34" y2="94" /><line class="leg leg2" x1="42" y1="72" x2="42" y2="94" />
                <line class="leg leg2" x1="70" y1="72" x2="70" y2="94" /><line class="leg" x1="78" y1="72" x2="78" y2="94" />
                <ellipse cx="56" cy="64" rx="32" ry="14" />
                <path d="M79 37L80 22L89 31M91 31L99 22L100 37" />
                <circle cx="89" cy="46" r="15" />
                <circle cx="94" cy="44" r="2.2" fill="var(--text)" stroke="none" />
                <path d="M99 51L101 53L103 51" fill="none" />
              </g>
            )}
            {mood === 'sleep' && (
              <g>
                <path d="M98 84C98 99 42 99 30 90" fill="none" />
                <ellipse cx="64" cy="82" rx="36" ry="15" />
                <path d="M24 70L22 58L32 64M40 64L46 56L46 68" />
                <circle cx="36" cy="78" r="15" />
                <path d="M27 79Q31 82 35 79M39 79Q43 82 47 79" fill="none" />
              </g>
            )}
            {(mood === 'idle' || mood === 'sad' || mood === 'happy' || mood === 'stretch') && (
              <g>
                <path d="M86 86C106 88 110 68 98 60" fill="none" />
                <ellipse cx="58" cy="74" rx="29" ry="22" />
                <ellipse cx="47" cy="94" rx="7" ry="4" /><ellipse cx="69" cy="94" rx="7" ry="4" />
                <g transform={mood === 'happy' ? 'rotate(-10 58 40)' : undefined}>
                  {mood === 'sad' ? <path d="M42 31L33 22L49 25M67 25L83 22L74 31" /> : <path d="M42 28L44 11L54 22M62 22L72 11L74 28" />}
                  <circle cx="58" cy="40" r="20" />
                  {eyesOpen && (
                    <>
                      <circle cx="51" cy="39" r="4.2" fill="var(--text)" stroke="none" /><circle cx="65" cy="39" r="4.2" fill="var(--text)" stroke="none" />
                      <circle cx={51 + gaze.x} cy={39 + gy} r="2.1" fill="var(--ground)" stroke="none" /><circle cx={65 + gaze.x} cy={39 + gy} r="2.1" fill="var(--ground)" stroke="none" />
                    </>
                  )}
                  {mood === 'happy' && <path d="M47 41Q51 36 55 41M61 41Q65 36 69 41" fill="none" />}
                  {(mood === 'stretch' || ((mood === 'idle' || mood === 'sad') && blink)) && <path d="M47 40Q51 43 55 40M61 40Q65 43 69 40" fill="none" />}
                  {mood === 'stretch' ? <ellipse cx="58" cy="50" rx="3.2" ry="4" fill="var(--ground)" /> : <path d="M55 47L58 49.5L61 47" fill="none" />}
                </g>
              </g>
            )}
          </svg>
        </button>
      </div>
    </div>
  );
}
