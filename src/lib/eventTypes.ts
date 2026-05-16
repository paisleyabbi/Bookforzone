import {
  Gift,
  Coffee,
  Search,
  Dices,
  BookOpen,
  Sparkles,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { CustomEventType } from '../types';

export type TypeCfg = {
  label: string;
  color: string;
  icon?: LucideIcon;
  emoji?: string;
  builtin: boolean;
};

export const BUILTIN_TYPES: Record<string, TypeCfg> = {
  bookclub: { label: '盲盒讀書會', icon: Gift, color: '#1E3A8C', builtin: true },
  coffee: {
    label: '靜靜品啡讀書會',
    icon: Coffee,
    color: '#A16207',
    builtin: true,
  },
  mystery_short: {
    label: '短推理劇本殺',
    icon: Search,
    color: '#7C3AED',
    builtin: true,
  },
  mystery_long: { label: '劇本殺', icon: Search, color: '#DC2626', builtin: true },
  broadgame: {
    label: '盲盒 BROAD-GAME',
    icon: Dices,
    color: '#16306F',
    builtin: true,
  },
  boardgame: { label: '特色桌遊', icon: Dices, color: '#16A34A', builtin: true },
  gathering: { label: '書友聚會', icon: Users, color: '#EA580C', builtin: true },
  english: {
    label: 'English Book Club',
    icon: BookOpen,
    color: '#DC2626',
    builtin: true,
  },
  other: { label: '其他活動', icon: Sparkles, color: '#3B5BBE', builtin: true },
};

export const BUILTIN_KEYS = Object.keys(BUILTIN_TYPES);

// Builtin (minus 其他活動) → custom → 其他活動 last.
export function mergeTypes(custom: CustomEventType[]): {
  map: Record<string, TypeCfg>;
  keys: string[];
} {
  const map: Record<string, TypeCfg> = { ...BUILTIN_TYPES };
  const customKeys: string[] = [];
  for (const c of custom) {
    if (!c.key || BUILTIN_TYPES[c.key]) continue;
    map[c.key] = {
      label: c.label || c.key,
      color: c.color || '#3B5BBE',
      emoji: c.emoji || '',
      builtin: false,
    };
    customKeys.push(c.key);
  }
  const builtinNoOther = BUILTIN_KEYS.filter((k) => k !== 'other');
  return { map, keys: [...builtinNoOther, ...customKeys, 'other'] };
}

export function cfgOf(
  map: Record<string, TypeCfg>,
  key: string,
): TypeCfg {
  return map[key] || map.other;
}
