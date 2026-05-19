import { formatEventTime } from './date';
import type { EventRecord } from '../types';

const DEFAULT_DURATION_MS = 2 * 60 * 60 * 1000;

/** Parse event start/end into a comparable range (defaults 2h if end missing). */
export function eventTimeRange(
  ev: Pick<EventRecord, 'startAt' | 'endAt'>,
): { start: number; end: number } | null {
  const start = new Date(ev.startAt).getTime();
  if (!Number.isFinite(start)) return null;
  let end = ev.endAt ? new Date(ev.endAt).getTime() : NaN;
  if (!Number.isFinite(end) || end <= start) end = start + DEFAULT_DURATION_MS;
  return { start, end };
}

export function rangesOverlap(
  a: { start: number; end: number },
  b: { start: number; end: number },
): boolean {
  return a.start < b.end && b.start < a.end;
}

/** Whether this user already holds any slot on the event. */
export function userClaimsInEvent(
  ev: EventRecord,
  claimerToken: string,
  memberUsername?: string | null,
  displayName?: string | null,
): boolean {
  const member = memberUsername?.trim().toLowerCase() || '';
  const name = displayName?.trim().toLowerCase() || '';
  return (ev.sections || []).some((sec) =>
    sec.slots.some((sl) => {
      if (sl.claimerToken && sl.claimerToken === claimerToken) return true;
      if (member && sl.claimUsername?.trim().toLowerCase() === member)
        return true;
      if (name && sl.claimedBy?.trim().toLowerCase() === name) return true;
      return false;
    }),
  );
}

export function findMyEvents(
  all: EventRecord[],
  opts: {
    claimerToken: string;
    memberUsername?: string;
    name?: string;
  },
): EventRecord[] {
  const { claimerToken, memberUsername, name } = opts;
  return all.filter((ev) =>
    userClaimsInEvent(ev, claimerToken, memberUsername, name),
  );
}

export type ClaimBlockReason =
  | { kind: 'duplicate' }
  | { kind: 'conflict'; title: string; when: string };

export function validateNewClaim(
  target: EventRecord,
  all: EventRecord[],
  claimerToken: string,
  memberUsername?: string | null,
  displayName?: string | null,
): ClaimBlockReason | null {
  if (userClaimsInEvent(target, claimerToken, memberUsername, displayName)) {
    return { kind: 'duplicate' };
  }
  const targetRange = eventTimeRange(target);
  if (!targetRange) return null;

  for (const ev of all) {
    if (ev.id === target.id) continue;
    if (!userClaimsInEvent(ev, claimerToken, memberUsername, displayName))
      continue;
    const r = eventTimeRange(ev);
    if (r && rangesOverlap(targetRange, r)) {
      return {
        kind: 'conflict',
        title: ev.title || '(未命名)',
        when: formatEventTime(ev.startAt, ev.endAt),
      };
    }
  }
  return null;
}

export const CLAIM_ALERT = {
  duplicate: '你已經報名此活動',
  conflict: (title: string, when: string) =>
    `此活動時間與你已報名的「${title}」（${when}）重疊，請先取消原有報名再報名。`,
} as const;
