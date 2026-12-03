import { phaseOf, useMotion, useWeather } from '../lib/ambient';

const DROPS = Array.from({ length: 40 }, (_, i) => ({
  left: (i * 37) % 100,
  delay: ((i * 0.31) % 1.4).toFixed(2),
  dur: (1.1 + (i % 5) * 0.12).toFixed(2)
}));

// Lapisan latar: warna mengikuti waktu, rintik muncul kalau di luar sedang hujan.
export function Ambient({ now }: { now: Date }) {
  const weather = useWeather();
  const motion = useMotion();
  const phase = phaseOf(now);
  const tone = weather?.cloudy ? 'mendung' : phase;
  return (
    <div class={`ambient ambient-${phase} tone-${tone}`} aria-hidden="true">
      {weather?.rain && motion.on && DROPS.map((d) => <span class="drop" style={{ left: `${d.left}%`, animationDelay: `-${d.delay}s`, animationDuration: `${d.dur}s` }}></span>)}
    </div>
  );
}
