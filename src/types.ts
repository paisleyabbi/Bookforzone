// Built-in keys plus any admin-defined custom type key.
export type EventType = string;

export type CustomEventType = {
  key: string;
  label: string;
  color: string;
  emoji: string;
};

export type Slot = {
  position: number;
  claimedBy: string | null;
  claimerToken: string | null;
  claimedAt: string | null;
  claimUsername?: string | null;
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
  channels?: string[];
  claimHint?: string;
  subscriberCount?: number;
  createdAt: string;
};

export type ChannelConfig = { reading: string[]; games: string[] };

export type Member = {
  username: string;
  displayName?: string;
  phone?: string;
  ig?: string;
  note?: string;
  access?: ('members' | 'reading' | 'games')[];
};
