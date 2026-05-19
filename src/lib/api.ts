import type {
  ChannelConfig,
  CustomEventType,
  EventRecord,
  Member,
  Profile,
} from '../types';

export type GateMap = { members: boolean; reading: boolean; games: boolean };

export type Registration = {
  username: string;
  displayName: string;
  eventId: string;
  eventTitle: string;
  startAt: string;
  sectionId: string;
  position: number;
};

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function req<T>(
  path: string,
  opts: RequestInit & { organizerToken?: string } = {},
): Promise<T> {
  const { organizerToken, ...init } = opts;
  const headers = new Headers(init.headers);
  if (init.body) headers.set('Content-Type', 'application/json');
  if (organizerToken) headers.set('X-Organizer-Token', organizerToken);
  const res = await fetch(path, { ...init, headers });
  const text = await res.text();
  let data: unknown;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // Non-JSON body (proxy 5xx HTML, crash page, etc.) — keep the HTTP
    // status meaningful instead of leaking a SyntaxError to callers.
    if (!res.ok) throw new ApiError(res.status, res.statusText);
    throw new ApiError(res.status, 'invalid server response');
  }
  if (!res.ok) {
    const errMsg =
      (data && typeof data === 'object' && 'error' in data
        ? String((data as { error?: unknown }).error || '')
        : '') || res.statusText;
    throw new ApiError(res.status, errMsg);
  }
  return data as T;
}

export const api = {
  listEvents: () => req<EventRecord[]>('/api/events'),

  getEventTypes: () => req<CustomEventType[]>('/api/event-types'),

  saveEventTypes: (types: CustomEventType[], organizerToken: string) =>
    req<CustomEventType[]>('/api/admin/event-types', {
      method: 'PUT',
      body: JSON.stringify({ types }),
      organizerToken,
    }),

  getEvent: (id: string) => req<EventRecord>(`/api/events/${id}`),

  memberCheck: (token: string) =>
    req<{ ok: boolean }>(`/api/member/${encodeURIComponent(token)}`),

  accessCheck: (username: string, page: string) =>
    req<{ ok: boolean }>(
      `/api/access/${encodeURIComponent(username)}?page=${encodeURIComponent(page)}`,
    ),

  getAccessConfig: () => req<{ enabled: GateMap }>('/api/access-config'),

  linkRegistrations: (username: string, name: string) =>
    req<{ linked: number }>('/api/registrations/link', {
      method: 'POST',
      body: JSON.stringify({ username, name }),
    }),

  getIgEmbed: () => req<{ url: string }>('/api/ig-embed'),

  setIgEmbed: (url: string, organizerToken: string) =>
    req<{ url: string }>('/api/admin/ig-embed', {
      method: 'PUT',
      body: JSON.stringify({ url }),
      organizerToken,
    }),

  getAccessGate: (organizerToken: string) =>
    req<{ enabled: GateMap }>('/api/admin/access-gate', { organizerToken }),

  setAccessGate: (enabled: GateMap, organizerToken: string) =>
    req<{ enabled: GateMap }>('/api/admin/access-gate', {
      method: 'PUT',
      body: JSON.stringify({ enabled }),
      organizerToken,
    }),

  getRegistrations: (organizerToken: string) =>
    req<Registration[]>('/api/admin/registrations', { organizerToken }),

  getMembers: (organizerToken: string) =>
    req<Member[]>('/api/admin/members', { organizerToken }),

  saveMembers: (members: Member[], organizerToken: string) =>
    req<Member[]>('/api/admin/members', {
      method: 'PUT',
      body: JSON.stringify({ members }),
      organizerToken,
    }),

  getMemberToken: (organizerToken: string) =>
    req<{ token: string }>('/api/admin/member-token', { organizerToken }),

  setMemberToken: (token: string, organizerToken: string) =>
    req<{ token: string }>('/api/admin/member-token', {
      method: 'PUT',
      body: JSON.stringify({ token }),
      organizerToken,
    }),

  getChannelConfig: (organizerToken: string) =>
    req<ChannelConfig>('/api/admin/channel-config', { organizerToken }),

  saveChannelConfig: (config: ChannelConfig, organizerToken: string) =>
    req<ChannelConfig>('/api/admin/channel-config', {
      method: 'PUT',
      body: JSON.stringify({ config }),
      organizerToken,
    }),

  setEventChannels: (id: string, channels: string[], organizerToken: string) =>
    req<EventRecord>(`/api/admin/events/${id}/channels`, {
      method: 'POST',
      body: JSON.stringify({ channels }),
      organizerToken,
    }),

  claim: (
    id: string,
    body: {
      sectionId: string;
      position: number;
      claimerToken: string;
      name: string;
      memberUsername?: string;
    },
  ) =>
    req<EventRecord>(`/api/events/${id}/claim`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  unclaim: (
    id: string,
    body: { sectionId: string; position: number; claimerToken: string },
  ) =>
    req<EventRecord>(`/api/events/${id}/unclaim`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  subscribe: (id: string, body: { contact: string }) =>
    req<EventRecord>(`/api/events/${id}/subscribe`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  addNote: (id: string, body: { claimerToken: string; text: string }) =>
    req<EventRecord>(`/api/events/${id}/notes`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  removeNote: (id: string, noteId: string, body: { claimerToken: string }) =>
    req<EventRecord>(`/api/events/${id}/notes/${noteId}`, {
      method: 'DELETE',
      body: JSON.stringify(body),
    }),

  // ----- admin -----
  verifyAdmin: (organizerToken: string) =>
    req<{ ok: true }>('/api/admin/verify', { organizerToken }),

  seedDemo: (organizerToken: string) =>
    req<EventRecord[]>('/api/admin/seed', {
      method: 'POST',
      organizerToken,
    }),

  getSettings: (organizerToken: string) =>
    req<{ webhookUrl: string }>('/api/admin/settings', { organizerToken }),

  setSettings: (webhookUrl: string, organizerToken: string) =>
    req<{ webhookUrl: string }>('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({ webhookUrl }),
      organizerToken,
    }),

  getProfiles: (organizerToken: string) =>
    req<Profile[]>('/api/admin/profiles', { organizerToken }),

  saveProfiles: (profiles: Profile[], organizerToken: string) =>
    req<Profile[]>('/api/admin/profiles', {
      method: 'PUT',
      body: JSON.stringify({ profiles }),
      organizerToken,
    }),

  createEvent: (ev: EventRecord, organizerToken: string) =>
    req<EventRecord>('/api/admin/events', {
      method: 'POST',
      body: JSON.stringify(ev),
      organizerToken,
    }),

  createEventsBatch: (
    events: Partial<EventRecord>[],
    organizerToken: string,
  ) =>
    req<{ created: number }>('/api/admin/events/batch', {
      method: 'POST',
      body: JSON.stringify({ events }),
      organizerToken,
    }),

  updateEvent: (ev: EventRecord, organizerToken: string) =>
    req<EventRecord>(`/api/admin/events/${ev.id}`, {
      method: 'PATCH',
      body: JSON.stringify(ev),
      organizerToken,
    }),

  deleteEvent: (id: string, organizerToken: string) =>
    req<{ ok: true }>(`/api/admin/events/${id}`, {
      method: 'DELETE',
      organizerToken,
    }),

  adminClearSlot: (
    id: string,
    body: { sectionId: string; position: number },
    organizerToken: string,
  ) =>
    req<EventRecord>(`/api/admin/events/${id}/clear-slot`, {
      method: 'POST',
      body: JSON.stringify(body),
      organizerToken,
    }),

  adminRemoveNote: (id: string, noteId: string, organizerToken: string) =>
    req<EventRecord>(`/api/admin/events/${id}/notes/${noteId}`, {
      method: 'DELETE',
      organizerToken,
    }),
};
