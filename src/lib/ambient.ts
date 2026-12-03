import { useEffect, useState } from 'preact/hooks';

// Lokasi cuaca: Tasikmalaya. Nanti bisa dipindah ke pengaturan.
const LAT = -7.33;
const LON = 108.22;
const WEATHER_KEY = 'prodesk.weather.v1';
const MOTION_KEY = 'prodesk.motion';
const REFRESH_MS = 30 * 60_000;

export type Phase = 'pagi' | 'siang' | 'senja' | 'malam';
export interface Weather {
  label: string;
  rain: boolean;
  cloudy: boolean;
  temp: number;
  at: number;
}

export function phaseOf(d: Date): Phase {
  const h = d.getHours() + d.getMinutes() / 60;
  if (h >= 5 && h < 10) return 'pagi';
  if (h >= 10 && h < 15) return 'siang';
  if (h >= 15 && h < 18.5) return 'senja';
  return 'malam';
}

export const PHASE_LABEL: Record<Phase, string> = { pagi: 'Pagi', siang: 'Siang', senja: 'Senja', malam: 'Malam' };

function describe(code: number): Pick<Weather, 'label' | 'rain' | 'cloudy'> {
  if (code === 0) return { label: 'cerah', rain: false, cloudy: false };
  if (code <= 2) return { label: 'cerah berawan', rain: false, cloudy: false };
  if (code === 3) return { label: 'berawan', rain: false, cloudy: true };
  if (code === 45 || code === 48) return { label: 'berkabut', rain: false, cloudy: true };
  if (code >= 51 && code <= 57) return { label: 'gerimis', rain: true, cloudy: true };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return { label: 'hujan', rain: true, cloudy: true };
  if (code >= 95) return { label: 'hujan petir', rain: true, cloudy: true };
  return { label: 'berawan', rain: false, cloudy: true };
}

function cached(): Weather | null {
  try {
    const w = JSON.parse(localStorage.getItem(WEATHER_KEY) ?? 'null') as Weather | null;
    return w && typeof w.at === 'number' ? w : null;
  } catch {
    return null;
  }
}

async function fetchWeather(): Promise<Weather | null> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}&current=temperature_2m,weather_code&timezone=auto`;
  try {
    const r = await fetch(url);
    if (!r.ok) return null;
    const j = await r.json();
    const w: Weather = { ...describe(Number(j.current?.weather_code ?? 3)), temp: Math.round(Number(j.current?.temperature_2m ?? 0)), at: Date.now() };
    try {
      localStorage.setItem(WEATHER_KEY, JSON.stringify(w));
    } catch {
      /* cache cuaca tidak wajib */
    }
    return w;
  } catch {
    return null;
  }
}

export function useWeather(): Weather | null {
  const [w, setW] = useState<Weather | null>(cached());
  useEffect(() => {
    let alive = true;
    const load = async () => {
      const c = cached();
      if (c && Date.now() - c.at < REFRESH_MS) return setW(c);
      const fresh = await fetchWeather();
      if (alive && fresh) setW(fresh);
    };
    load();
    const t = window.setInterval(load, REFRESH_MS);
    return () => {
      alive = false;
      window.clearInterval(t);
    };
  }, []);
  return w;
}

// Animasi bisa dijeda per perangkat, dan otomatis mati kalau sistem minta animasi dikurangi.
let motionPaused = (() => {
  try {
    return localStorage.getItem(MOTION_KEY) === 'off';
  } catch {
    return false;
  }
})();
const reducedMq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
const motionListeners = new Set<() => void>();
reducedMq?.addEventListener('change', () => motionListeners.forEach((fn) => fn()));

function toggleMotion() {
  motionPaused = !motionPaused;
  try {
    localStorage.setItem(MOTION_KEY, motionPaused ? 'off' : 'on');
  } catch {
    /* pilihan hanya berlaku sampai halaman ditutup */
  }
  motionListeners.forEach((fn) => fn());
}

export function useMotion(): { on: boolean; paused: boolean; reduced: boolean; toggle: () => void } {
  const [, force] = useState(0);
  useEffect(() => {
    const fn = () => force((n) => n + 1);
    motionListeners.add(fn);
    return () => motionListeners.delete(fn);
  }, []);
  const reduced = reducedMq?.matches ?? false;
  return { on: !motionPaused && !reduced, paused: motionPaused, reduced, toggle: toggleMotion };
}
