import type { EventRecord, EventType, Section } from '../types';
import { uid, makeSlots } from './events';

// Best-effort parser for pasted WhatsApp event posts. It only PREFILLS the
// editor — the organizer always reviews before saving — so heuristic misses
// are cheap. The raw message is always kept in `description`.

const TYPE_HINTS: { re: RegExp; type: EventType }[] = [
  { re: /english\s*book/i, type: 'english' },
  { re: /盲盒.*讀書|讀書會/, type: 'bookclub' },
  { re: /品啡|咖啡|coffee/i, type: 'coffee' },
  { re: /短.*推理|短.*劇本/, type: 'mystery_short' },
  { re: /劇本殺|推理/, type: 'mystery_long' },
  { re: /盲盒.*(broad|桌遊)/i, type: 'broadgame' },
  { re: /桌遊|board\s*game/i, type: 'boardgame' },
  { re: /聚會|book\s*friend|書友/, type: 'gathering' },
];

const EMOJI_RE = /\p{Extended_Pictographic}/u;
const EMOJI_GLOBAL = /\p{Extended_Pictographic}(‍\p{Extended_Pictographic})*/gu;

function firstEmoji(text: string): string {
  const m = text.match(EMOJI_GLOBAL);
  return m ? m[0] : '';
}

function stripLeadingNoise(s: string): string {
  return s
    .replace(EMOJI_GLOBAL, '')
    .replace(/^[\s\-–—•·*〉>›▸★☆※#]+/, '')
    .trim();
}

function guessType(text: string): EventType {
  for (const h of TYPE_HINTS) if (h.re.test(text)) return h.type;
  return 'other';
}

// Returns ISO strings for start/end if a date + time(s) can be found.
function parseDateTime(text: string): { startAt: string; endAt: string } {
  let month = 0;
  let day = 0;
  const md = text.match(/(\d{1,2})\s*月\s*(\d{1,2})\s*[日號]/);
  if (md) {
    month = parseInt(md[1], 10);
    day = parseInt(md[2], 10);
  } else {
    const slash = text.match(/\b(\d{1,2})\s*[/.\-]\s*(\d{1,2})\b/);
    if (slash) {
      month = parseInt(slash[1], 10);
      day = parseInt(slash[2], 10);
    }
  }
  if (!month || !day) return { startAt: '', endAt: '' };

  const times = [...text.matchAll(/(\d{1,2})\s*[:：]\s*(\d{2})/g)].map((m) => ({
    h: parseInt(m[1], 10),
    m: parseInt(m[2], 10),
  }));
  const start = times[0] || { h: 19, m: 30 };
  const end = times[1];

  const now = new Date();
  let year = now.getFullYear();
  let s = new Date(year, month - 1, day, start.h, start.m, 0, 0);
  // If clearly in the past, assume next year.
  if (s.getTime() < now.getTime() - 24 * 60 * 60 * 1000) {
    year += 1;
    s = new Date(year, month - 1, day, start.h, start.m, 0, 0);
  }
  let endIso = '';
  if (end) {
    const e = new Date(year, month - 1, day, end.h, end.m, 0, 0);
    if (e.getTime() > s.getTime()) endIso = e.toISOString();
  }
  return { startAt: s.toISOString(), endAt: endIso };
}

function parseLocation(lines: string[]): string {
  for (const ln of lines) {
    const m = ln.match(/(?:地點|地址|位置|venue|location)\s*[:：]?\s*(.+)/i);
    if (m && m[1].trim()) return stripLeadingNoise(m[1]);
    if (/^📍/.test(ln.trim())) return stripLeadingNoise(ln);
  }
  return '';
}

const NUM_LINE = /^\s*(\d{1,2})\s*[.)、）:：]\s*(.*)$/;

function parseSections(lines: string[]): Section[] {
  const sections: Section[] = [];
  let pendingName = '';
  let run: { pos: number; name: string }[] = [];

  const flush = () => {
    if (run.length === 0) return;
    const cap = Math.max(...run.map((r) => r.pos), run.length);
    const slots = makeSlots(cap).map((sl) => {
      const hit = run.find((r) => r.pos === sl.position);
      if (hit && hit.name)
        return {
          ...sl,
          claimedBy: hit.name,
          claimerToken: '__host__',
          claimedAt: new Date().toISOString(),
        };
      return sl;
    });
    sections.push({
      id: uid(),
      name: pendingName || `報名表${sections.length ? ` ${sections.length + 1}` : ''}`,
      slots,
    });
    run = [];
    pendingName = '';
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    const m = line.match(NUM_LINE);
    if (m) {
      run.push({ pos: parseInt(m[1], 10), name: stripLeadingNoise(m[2]) });
      continue;
    }
    // Non-numbered line ends the current run.
    if (run.length) flush();
    const t = line.trim();
    if (!t) continue;
    // A short line that looks like a section header (位/表/組/隊/報名).
    if (t.length <= 18 && /(位|表|組|隊|報名|名單|grp|group)/i.test(t)) {
      pendingName = stripLeadingNoise(t).replace(/[:：（(].*$/, '').trim();
    }
  }
  flush();
  return sections;
}

export function parseWhatsApp(text: string): Partial<EventRecord> {
  const clean = text.replace(/\r/g, '');
  const lines = clean.split('\n');
  const nonEmpty = lines.map((l) => l.trim()).filter(Boolean);

  let title = '';
  for (const ln of nonEmpty) {
    const t = stripLeadingNoise(ln);
    if (
      t &&
      !NUM_LINE.test(ln) &&
      !/(日期|時間|地點|地址|費用|參加費|積分|date|time|venue|location|\d{1,2}\s*[:：]\s*\d{2})/i.test(
        t,
      )
    ) {
      title = t.replace(/[（(].*$/, '').trim().slice(0, 60);
      break;
    }
  }

  const { startAt, endAt } = parseDateTime(clean);
  const sections = parseSections(lines);

  return {
    type: guessType(clean),
    title,
    startAt,
    endAt,
    location: parseLocation(nonEmpty),
    description: clean.trim(),
    emoji: firstEmoji(clean),
    sections:
      sections.length > 0
        ? sections
        : [{ id: uid(), name: '報名表', slots: makeSlots(8) }],
  };
}

export const hasEmoji = (s: string) => EMOJI_RE.test(s);
