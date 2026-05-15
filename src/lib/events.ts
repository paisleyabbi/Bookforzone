import type { EventRecord, Section, Slot } from '../types';

export function makeSlots(capacity: number, existing: Slot[] = []): Slot[] {
  const out: Slot[] = [];
  for (let i = 1; i <= capacity; i++) {
    const ex = existing.find((s) => s.position === i);
    out.push(
      ex || { position: i, claimedBy: null, claimerToken: null, claimedAt: null },
    );
  }
  return out;
}

export const sectionFillCount = (s: Section) =>
  s.slots.filter((x) => x.claimedBy).length;

export const totalFillCount = (e: EventRecord) =>
  e.sections.reduce((a, s) => a + sectionFillCount(s), 0);

export const totalCapacity = (e: EventRecord) =>
  e.sections.reduce((a, s) => a + s.slots.length, 0);

export function uid(): string {
  return (
    Math.random().toString(36).slice(2, 10) +
    Date.now().toString(36).slice(-4)
  );
}
