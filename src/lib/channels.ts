// The two public WhatsApp-channel landing pages. 會員專頁 is separate
// (token-gated) and shows every event regardless of these.
export const CHANNELS: {
  slug: string;
  name: string;
  defaultTypes: string[];
}[] = [
  {
    slug: 'reading',
    name: '書識圈',
    defaultTypes: ['bookclub', 'coffee', 'english'],
  },
  {
    slug: 'games',
    name: '玩得書識',
    defaultTypes: ['mystery_long', 'mystery_short'],
  },
];

export const channelName = (slug: string) =>
  CHANNELS.find((c) => c.slug === slug)?.name || slug;
