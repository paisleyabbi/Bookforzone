import { useState } from 'react';
import type { EventRecord } from '../types';

export type Cat = 'reading' | 'boardgame' | 'mystery';

export const CATS: { key: Cat; label: string; types: string[] }[] = [
  { key: 'reading', label: '讀書會', types: ['bookclub', 'coffee', 'english'] },
  { key: 'boardgame', label: '桌遊', types: ['broadgame', 'boardgame'] },
  {
    key: 'mystery',
    label: '劇本殺',
    types: ['mystery_long', 'mystery_short'],
  },
];

export const monthStart = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), 1);

// Single source of truth for the list/calendar browsing engine shared by the
// admin dashboard (Home) and the participant pages (via EventBrowser). Only
// state + derivation lives here; each caller keeps its own JSX/extras.
export function useEventBrowsing(
  events: EventRecord[],
  opts: { showCategoryFilter?: boolean } = {},
) {
  const showCategoryFilter = opts.showCategoryFilter ?? true;

  const [listMode, setListMode] = useState<'list' | 'calendar'>('list');
  const [calMonth, setCalMonth] = useState(() => monthStart(new Date()));
  const [cats, setCats] = useState<Set<Cat>>(new Set());
  const [listMonth, setListMonth] = useState<Date | null>(null);

  const toggleCat = (c: Cat) =>
    setCats((prev) => {
      const n = new Set(prev);
      if (n.has(c)) n.delete(c);
      else n.add(c);
      return n;
    });
  const clearCats = () => setCats(new Set());

  const now = new Date();
  const isCurMonth =
    !!listMonth &&
    listMonth.getFullYear() === now.getFullYear() &&
    listMonth.getMonth() === now.getMonth();
  const stepMonth = (delta: number) =>
    setListMonth((m) => {
      const base = m || monthStart(now);
      return new Date(base.getFullYear(), base.getMonth() + delta, 1);
    });
  const jumpThisMonth = () => setListMonth(monthStart(now));
  const clearMonth = () => setListMonth(null);

  const selectedTypes = new Set<string>();
  cats.forEach((c) =>
    CATS.find((x) => x.key === c)?.types.forEach((t) => selectedTypes.add(t)),
  );
  // 書友聚會 (gathering) is always shown regardless of the type filter.
  const typeOK = (ev: EventRecord) =>
    !showCategoryFilter ||
    cats.size === 0 ||
    ev.type === 'gathering' ||
    selectedTypes.has(ev.type);
  const monthOK = (ev: EventRecord) => {
    if (!listMonth) return true;
    const d = new Date(ev.startAt);
    return (
      !isNaN(d.getTime()) &&
      d.getFullYear() === listMonth.getFullYear() &&
      d.getMonth() === listMonth.getMonth()
    );
  };

  const sorted = [...events].sort(
    (a, b) =>
      (new Date(a.startAt).getTime() || 0) -
      (new Date(b.startAt).getTime() || 0),
  );
  const calEvents = sorted.filter(typeOK);
  const visible = sorted.filter((e) => typeOK(e) && monthOK(e));
  const [dayAgo] = useState(() => Date.now() - 24 * 60 * 60 * 1000);
  const isPast = (e: EventRecord) =>
    (new Date(e.startAt).getTime() || 0) < dayAgo;
  const upcoming = visible.filter((e) => !isPast(e));
  const past = visible.filter((e) => isPast(e));
  const pastShown = listMonth
    ? [...past].reverse()
    : past.slice(-3).reverse();
  const filterActive = cats.size > 0 || !!listMonth;

  return {
    listMode,
    setListMode,
    calMonth,
    setCalMonth,
    cats,
    toggleCat,
    clearCats,
    listMonth,
    isCurMonth,
    stepMonth,
    jumpThisMonth,
    clearMonth,
    now,
    calEvents,
    visible,
    upcoming,
    past,
    pastShown,
    filterActive,
  };
}
