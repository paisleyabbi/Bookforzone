const TOKEN_KEY = 'bookfort_claimer_token_v1';

function rand(): string {
  return (
    Math.random().toString(36).slice(2) +
    Math.random().toString(36).slice(2) +
    Date.now().toString(36)
  );
}

// Anonymous per-browser identity. Lets a user un-claim their own slots and
// remove their own notes without any login (handover §6 auth model).
export function getClaimerToken(): string {
  let t = '';
  try {
    t = localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    /* private mode */
  }
  if (!t) {
    t = rand() + rand();
    try {
      localStorage.setItem(TOKEN_KEY, t);
    } catch {
      /* ignore */
    }
  }
  // Mirror into a cookie so it survives localStorage clears on iOS.
  try {
    document.cookie = `${TOKEN_KEY}=${t}; path=/; max-age=31536000; SameSite=Lax`;
  } catch {
    /* ignore */
  }
  return t;
}

const ADMIN_KEY = 'bookfort_organizer_token_v1';

export function getStoredOrganizerToken(): string {
  try {
    return localStorage.getItem(ADMIN_KEY) || '';
  } catch {
    return '';
  }
}

export function storeOrganizerToken(token: string): void {
  try {
    localStorage.setItem(ADMIN_KEY, token);
  } catch {
    /* ignore */
  }
}
