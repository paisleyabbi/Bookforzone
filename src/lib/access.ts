import { channelName } from './channels';
import type { Member } from '../types';

export type AccessPage = 'members' | 'reading' | 'games';

export const ACCESS_PAGES: { key: AccessPage; label: string }[] = [
  { key: 'members', label: '會員專頁' },
  { key: 'reading', label: channelName('reading') },
  { key: 'games', label: channelName('games') },
];

const VALID = new Set<AccessPage>(['members', 'reading', 'games']);

// Missing `access` (legacy / not yet set) ⇒ full access (會員專頁), which by
// rule implies the two channel pages too. An explicit empty array means "no
// pages" (admin unticked everything).
export function effectiveAccess(m: { access?: string[] }): AccessPage[] {
  if (m.access === undefined) return ['members'];
  return m.access.filter((p): p is AccessPage => VALID.has(p as AccessPage));
}

export function canAccess(
  m: { access?: string[] },
  page: AccessPage,
): boolean {
  const eff = effectiveAccess(m);
  return eff.includes('members') || eff.includes(page);
}

// The display label for a member in admin lists / registration views.
export const memberLabel = (m: Member): string =>
  (m.displayName && m.displayName.trim()) || m.username;

// ---- stored logged-in member (the access-gate username) ----
export const MEMBER_KEY = 'bfz_member';

export function getStoredMember(): string {
  try {
    return localStorage.getItem(MEMBER_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredMember(username: string): void {
  try {
    localStorage.setItem(MEMBER_KEY, username);
  } catch {
    /* ignore (private mode) */
  }
}

export function clearStoredMember(): void {
  try {
    localStorage.removeItem(MEMBER_KEY);
  } catch {
    /* ignore */
  }
}
