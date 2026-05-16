import type { EventRecord } from '../types';
import { formatEventTime } from './date';

// Renders an event back into a WhatsApp-style post so organizers can fall
// back to the old copy-paste workflow if they ever want to.
export function eventToWhatsApp(ev: EventRecord): string {
  const lines: string[] = [];
  const emoji = ev.emoji ? ` ${ev.emoji}` : '';
  lines.push(`「${ev.title || '活動'}」${emoji}`.trimEnd());
  lines.push('');

  if (ev.location) lines.push(`📍 地點: ${ev.location}`);
  const when = formatEventTime(ev.startAt, ev.endAt);
  if (when) lines.push(`🕢 時間: ${when}`);

  if (ev.description && ev.description.trim()) {
    lines.push('');
    lines.push(ev.description.trim());
  }

  let n = 1;
  const isDefaultName = (s: string) => /^報名表(\s*\d+)?$/.test(s.trim());
  for (const sec of ev.sections) {
    lines.push('');
    if (!isDefaultName(sec.name)) lines.push(sec.name);
    for (const slot of sec.slots) {
      lines.push(`${n}) ${slot.claimedBy || ''}`.trimEnd());
      n += 1;
    }
  }

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
