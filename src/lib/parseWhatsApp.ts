import type { EventRecord, EventType, Section } from '../types';
import { uid, makeSlots } from './events';

// Parser tuned for Bookfort Zone WhatsApp sign-up posts. It focuses on the
// hard part — turning the numbered participant list into sections with the
// right capacities/prefills — and on timing. Name/location/description are
// also extracted, then stripped from the description so only the
// price/details text remains. Admin always reviews before saving.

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

const EMOJI_GLOBAL = /\p{Extended_Pictographic}(‍\p{Extended_Pictographic})*/gu;

// A numbered list row: "1)" "5）" "3." "7、" — optionally with trailing text.
// `:`/`：` are deliberately NOT delimiters so times like 19:30 never match.
const NUM_LINE = /^\s*(\d{1,2})\s*[)）.．、]\s*(.*)$/;

function firstEmoji(text: string): string {
  const m = text.match(EMOJI_GLOBAL);
  return m ? m[0] : '';
}

function stripNoise(s: string): string {
  return s
    .replace(EMOJI_GLOBAL, '')
    .replace(/^[\s\-–—•·*〉>›▸★☆※#]+/, '')
    .replace(/[\s]+$/, '')
    .trim();
}

function guessType(text: string): EventType {
  for (const h of TYPE_HINTS) if (h.re.test(text)) return h.type;
  return 'other';
}

const DATE_RE = /(\d{1,2})\s*月\s*(\d{1,2})\s*[日號]/;
const TIME_RE = /(\d{1,2})\s*[:：]\s*(\d{2})|\b(\d{3,4})\b/g;

function readTime(
  colonH: string | undefined,
  colonM: string | undefined,
  digits: string | undefined,
): { h: number; m: number } | null {
  let h: number;
  let m: number;
  if (colonH !== undefined && colonM !== undefined) {
    h = parseInt(colonH, 10);
    m = parseInt(colonM, 10);
  } else if (digits) {
    const d = digits.length === 3 ? `0${digits}` : digits;
    h = parseInt(d.slice(0, 2), 10);
    m = parseInt(d.slice(2), 10);
  } else {
    return null;
  }
  if (h > 23 || m > 59) return null;
  return { h, m };
}

// Same-day start/end. Returns line index of the timing line so it can be
// dropped from the description.
function parseTiming(lines: string[]): {
  startAt: string;
  endAt: string;
  lineIdx: number;
} {
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const dm = line.match(DATE_RE);
    const hasKeyword = /(時間|日期)/.test(line);
    if (!dm) continue;
    const rest = line.slice((dm.index || 0) + dm[0].length);
    const times: { h: number; m: number }[] = [];
    for (const t of rest.matchAll(TIME_RE)) {
      const v = readTime(t[1], t[2], t[3]);
      if (v) times.push(v);
    }
    if (!hasKeyword && times.length === 0) continue;

    const month = parseInt(dm[1], 10);
    const day = parseInt(dm[2], 10);
    const start = times[0] || { h: 19, m: 30 };
    const now = new Date();
    let year = now.getFullYear();
    let s = new Date(year, month - 1, day, start.h, start.m, 0, 0);
    if (s.getTime() < now.getTime() - 24 * 60 * 60 * 1000) {
      year += 1;
      s = new Date(year, month - 1, day, start.h, start.m, 0, 0);
    }
    let endIso = '';
    if (times[1]) {
      const e = new Date(year, month - 1, day, times[1].h, times[1].m, 0, 0);
      if (e.getTime() > s.getTime()) endIso = e.toISOString();
    }
    return { startAt: s.toISOString(), endAt: endIso, lineIdx: i };
  }
  return { startAt: '', endAt: '', lineIdx: -1 };
}

function parseLocation(lines: string[]): { value: string; lineIdx: number } {
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const m = l.match(/(?:地點|地址|位置|venue|location)\s*[:：]?\s*(.+)/i);
    if (m && stripNoise(m[1])) return { value: stripNoise(m[1]), lineIdx: i };
  }
  return { value: '', lineIdx: -1 };
}

const META_RE =
  /(地點|地址|位置|時間|日期|參加費|費用|價錢|venue|location|price)/i;

function parseTitle(
  lines: string[],
  clean: string,
): { value: string; lineIdx: number } {
  const q = clean.match(/「([^」]{1,40})」/);
  if (q) {
    const idx = lines.findIndex((l) => l.includes('「'));
    return { value: q[1].trim(), lineIdx: idx };
  }
  for (let i = 0; i < lines.length; i++) {
    const t = stripNoise(lines[i]);
    if (!t) continue;
    if (META_RE.test(t) || NUM_LINE.test(lines[i]) || DATE_RE.test(t)) continue;
    return {
      value: t.replace(/[（(].*$/, '').trim().slice(0, 60),
      lineIdx: i,
    };
  }
  return { value: '', lineIdx: -1 };
}

type BlockEntry = { num: number; name: string };

// Walks the lines, splitting numbered rows into sections. A non-numbered,
// non-empty line seen *after* numbered rows have started acts as a divider:
// it ends the current section and names the next one. Capacity of a section
// is (its last number) − (previous section's last number), positions are
// remapped to be section-relative.
function parseSections(lines: string[]): {
  sections: Section[];
  dropIdx: Set<number>;
} {
  const sections: Section[] = [];
  const dropIdx = new Set<number>();
  const numberedIdx: number[] = [];

  let block: BlockEntry[] = [];
  let pendingName = '';
  let pendingNameIdx = -1;
  let prevLast = 0;
  let started = false;

  const finalize = () => {
    if (block.length === 0) return;
    const lastNum = Math.max(...block.map((b) => b.num));
    const cap = Math.max(1, lastNum - prevLast);
    const slots = makeSlots(cap);
    for (const e of block) {
      const rel = e.num - prevLast;
      if (rel >= 1 && rel <= cap && e.name) {
        slots[rel - 1] = {
          ...slots[rel - 1],
          claimedBy: e.name,
          claimerToken: '__host__',
          claimedAt: new Date().toISOString(),
        };
      }
    }
    const name =
      pendingName ||
      (sections.length === 0 ? '報名表 1' : `報名表 ${sections.length + 1}`);
    sections.push({ id: uid(), name, slots });
    if (pendingName && pendingNameIdx >= 0) dropIdx.add(pendingNameIdx);
    prevLast = lastNum;
    block = [];
    pendingName = '';
    pendingNameIdx = -1;
  };

  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(NUM_LINE);
    if (m) {
      block.push({ num: parseInt(m[1], 10), name: stripNoise(m[2]) });
      numberedIdx.push(i);
      started = true;
      continue;
    }
    const t = lines[i].trim();
    if (!t) continue;
    if (started && block.length > 0) {
      // divider → close current block, this line names the next section
      finalize();
      pendingName = stripNoise(t);
      pendingNameIdx = i;
    }
  }
  finalize();

  // If the trailing pending divider never produced a section, keep its line
  // in the description (only drop dividers actually used as names).
  numberedIdx.forEach((i) => dropIdx.add(i));
  if (sections.length <= 1) {
    // single section: relabel to plain 報名表
    if (sections[0]) sections[0].name = '報名表';
  }
  return { sections, dropIdx };
}

function buildDescription(lines: string[], drop: Set<number>): string {
  const kept = lines.filter((_, i) => !drop.has(i));
  return kept
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function parseWhatsApp(text: string): Partial<EventRecord> {
  const clean = text.replace(/\r/g, '');
  const lines = clean.split('\n');

  const title = parseTitle(lines, clean);
  const loc = parseLocation(lines);
  const timing = parseTiming(lines);
  const { sections, dropIdx } = parseSections(lines);
  const type = guessType(clean);

  if (title.lineIdx >= 0) dropIdx.add(title.lineIdx);
  if (loc.lineIdx >= 0) dropIdx.add(loc.lineIdx);
  if (timing.lineIdx >= 0) dropIdx.add(timing.lineIdx);

  // 盲盒讀書會: the first block is the 分享位 by convention. Only override a
  // generic default name (not an explicit divider-derived name).
  if (
    type === 'bookclub' &&
    sections[0] &&
    /^報名表(\s*\d+)?$/.test(sections[0].name.trim())
  ) {
    sections[0].name = '分享位';
  }

  return {
    type,
    emoji: firstEmoji(clean),
    title: title.value,
    location: loc.value,
    startAt: timing.startAt,
    endAt: timing.endAt,
    description: buildDescription(lines, dropIdx),
    sections:
      sections.length > 0
        ? sections
        : [{ id: uid(), name: '報名表', slots: makeSlots(8) }],
  };
}

function isTimingLine(line: string): boolean {
  const dm = line.match(DATE_RE);
  if (!dm) return false;
  if (/時間|日期/.test(line)) return true;
  const rest = line.slice((dm.index || 0) + dm[0].length);
  return /(\d{1,2})\s*[:：]\s*(\d{2})|\b\d{3,4}\b/.test(rest);
}

// Batch mode: one shared header (title / location / price) followed by
// repeated 🕢時間 blocks. Split on the timing lines and reuse the single
// parser per block so every event shares the header but gets its own
// date + participant list.
export function parseWhatsAppBatch(text: string): Partial<EventRecord>[] {
  const clean = text.replace(/\r/g, '');
  const lines = clean.split('\n');
  const idxs: number[] = [];
  lines.forEach((l, i) => {
    if (isTimingLine(l)) idxs.push(i);
  });

  if (idxs.length <= 1) {
    const one = parseWhatsApp(clean);
    return one.startAt ? [{ ...one, id: uid() }] : [];
  }

  const header = lines.slice(0, idxs[0]).join('\n');
  const out: Partial<EventRecord>[] = [];
  for (let k = 0; k < idxs.length; k++) {
    const end = k + 1 < idxs.length ? idxs[k + 1] : lines.length;
    const block = lines.slice(idxs[k], end).join('\n');
    const parsed = parseWhatsApp(`${header}\n${block}`);
    if (parsed.startAt) out.push({ ...parsed, id: uid() });
  }
  return out;
}
