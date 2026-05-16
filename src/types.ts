export type EventType =
  | 'bookclub'
  | 'coffee'
  | 'mystery_short'
  | 'mystery_long'
  | 'broadgame'
  | 'boardgame'
  | 'gathering'
  | 'english'
  | 'other';

export type Slot = {
  position: number;
  claimedBy: string | null;
  claimerToken: string | null;
  claimedAt: string | null;
};

export type Section = {
  id: string;
  name: string;
  slots: Slot[];
};

export type Profile = {
  id: string;
  label: string;
  title: string;
  location: string;
  description: string;
  type: EventType;
  emoji: string;
  sections: Section[];
};

export type Note = {
  id: string;
  text: string;
  claimerToken: string;
  claimedAt: string;
};

export type EventRecord = {
  id: string;
  type: EventType;
  emoji?: string;
  title: string;
  startAt: string;
  endAt: string;
  location: string;
  description: string;
  sections: Section[];
  notes: Note[];
  subscriberCount?: number;
  createdAt: string;
};
