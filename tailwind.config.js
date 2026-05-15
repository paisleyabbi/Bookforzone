/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#F2E8D0',
        bgSoft: '#F8F1DD',
        card: '#FFFFFF',
        cardSoft: '#FDFBF5',
        ink: '#0F1729',
        inkSoft: '#3D4659',
        muted: '#8A8170',
        navy: '#1E3A8C',
        navyDark: '#16306F',
        navyLight: '#3B5BBE',
        yellow: '#F5C418',
        yellowDeep: '#E3B100',
        yellowSoft: '#FCEC9F',
        yellowBg: '#FDF6D0',
        evtred: '#DC2626',
        evtgreen: '#16A34A',
        evtviolet: '#7C3AED',
        evtorange: '#EA580C',
        evtamber: '#A16207',
        bdr: '#E5DBC0',
        bdrSoft: '#EFE6CC',
        mine: '#FDF6D0',
        mineBorder: '#F5C418',
      },
      fontFamily: {
        display: ["'Noto Serif TC'", "'Source Han Serif TC'", "'PingFang TC'", 'serif'],
        body: ["'Noto Sans TC'", "'PingFang TC'", 'system-ui', 'sans-serif'],
        number: ["'Archivo Black'", "'Noto Sans TC'", 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
