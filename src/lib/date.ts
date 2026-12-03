const pad = (n: number) => String(n).padStart(2, '0');

export const isoOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayIso = () => isoOf(new Date());
export const isoToDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const shiftIso = (iso: string, days: number) => {
  const d = isoToDate(iso);
  return isoOf(new Date(d.getFullYear(), d.getMonth(), d.getDate() + days));
};
export const daysBetween = (from: string, to: string) => Math.round((+isoToDate(to) - +isoToDate(from)) / 86_400_000);
export const fmtIso = (iso: string, opt: Intl.DateTimeFormatOptions) => isoToDate(iso).toLocaleDateString('id-ID', opt);
export const clock = (d: Date) => `${pad(d.getHours())}.${pad(d.getMinutes())}`;

export function relativeDayLabel(iso: string, today = todayIso()): string {
  const rel = iso === today ? 'Hari ini' : iso === shiftIso(today, -1) ? 'Kemarin' : iso === shiftIso(today, 1) ? 'Besok' : '';
  const date = fmtIso(iso, { weekday: rel ? 'short' : 'long', day: 'numeric', month: 'short' });
  return rel ? `${rel}, ${date}` : date;
}
