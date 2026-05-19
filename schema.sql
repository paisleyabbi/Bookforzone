-- Bookfort Zone — D1 / SQLite schema (handover §7)
DROP TABLE IF EXISTS subscriptions;
DROP TABLE IF EXISTS notes;
DROP TABLE IF EXISTS slots;
DROP TABLE IF EXISTS sections;
DROP TABLE IF EXISTS events;
DROP TABLE IF EXISTS settings;

CREATE TABLE events (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  emoji TEXT,
  title TEXT NOT NULL,
  start_at TEXT NOT NULL,
  end_at TEXT,
  location TEXT,
  description TEXT,
  channels TEXT,
  claim_hint TEXT,
  organizer_token TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE sections (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL
);

CREATE TABLE slots (
  id TEXT PRIMARY KEY,
  section_id TEXT NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  claimed_by TEXT,
  claimer_token TEXT,
  claimed_at TEXT,
  claim_username TEXT,
  UNIQUE(section_id, position)
);

CREATE TABLE notes (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  claimer_token TEXT NOT NULL,
  claimed_at TEXT NOT NULL
);

-- Waitlist: participants opt in to be told when a spot opens in a full event.
CREATE TABLE subscriptions (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  contact TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- Single-row-per-key config (e.g. the notification webhook URL).
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT
);

CREATE INDEX idx_sections_event ON sections(event_id);
CREATE INDEX idx_slots_section ON slots(section_id);
CREATE INDEX idx_notes_event ON notes(event_id);
CREATE INDEX idx_events_start ON events(start_at);
CREATE INDEX idx_subs_event ON subscriptions(event_id);
