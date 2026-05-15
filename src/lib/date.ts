export const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];
export const WEEKDAYS_EN = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

const valid = (d: Date) => !isNaN(d.getTime());

export function formatEventTime(isoStart: string, isoEnd: string): string {
  if (!isoStart) return '';
  const s = new Date(isoStart);
  if (!valid(s)) return '';
  const m = s.getMonth() + 1;
  const d = s.getDate();
  const w = WEEKDAYS[s.getDay()];
  const sh = String(s.getHours()).padStart(2, '0');
  const sm = String(s.getMinutes()).padStart(2, '0');
  let end = '';
  if (isoEnd) {
    const e = new Date(isoEnd);
    if (valid(e)) {
      end = `–${String(e.getHours()).padStart(2, '0')}:${String(
        e.getMinutes(),
      ).padStart(2, '0')}`;
    }
  }
  return `${m}月${d}日 (${w}) ${sh}:${sm}${end}`;
}

export function formatTimeOnly(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (!valid(d)) return '';
  return `${String(d.getHours()).padStart(2, '0')}:${String(
    d.getMinutes(),
  ).padStart(2, '0')}`;
}

export function formatShortDate(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (!valid(d)) return '';
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export function toLocalInputValue(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (!valid(d)) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(
    d.getDate(),
  )}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromLocalInputValue(v: string): string {
  if (!v) return '';
  const d = new Date(v);
  return valid(d) ? d.toISOString() : '';
}

export function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}
