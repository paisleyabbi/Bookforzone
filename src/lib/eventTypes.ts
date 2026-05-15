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
import type { EventType } from '../types';

export const EVENT_TYPES: Record<
  EventType,
  { label: string; icon: LucideIcon; color: string }
> = {
  bookclub: { label: '盲盒讀書會', icon: Gift, color: '#1E3A8C' },
  coffee: { label: '靜靜品啡讀書會', icon: Coffee, color: '#A16207' },
  mystery_short: { label: '短推理劇本殺', icon: Search, color: '#7C3AED' },
  mystery_long: { label: '劇本殺', icon: Search, color: '#DC2626' },
  broadgame: { label: '盲盒 BROAD-GAME', icon: Dices, color: '#16306F' },
  boardgame: { label: '特色桌遊', icon: Dices, color: '#16A34A' },
  gathering: { label: '書友聚會', icon: Users, color: '#EA580C' },
  english: { label: 'English Book Club', icon: BookOpen, color: '#DC2626' },
  other: { label: '其他活動', icon: Sparkles, color: '#3B5BBE' },
};

export const EVENT_TYPE_KEYS = Object.keys(EVENT_TYPES) as EventType[];

export function typeCfg(t: string) {
  return EVENT_TYPES[(t as EventType)] || EVENT_TYPES.other;
}
