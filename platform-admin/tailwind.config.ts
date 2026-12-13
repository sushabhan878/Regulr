import type { Config } from 'tailwindcss';

export default {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#14161c',
        muted: '#5f6573',
        line: '#e3e5ea',
        canvas: '#f5f6f8',
        accent: { DEFAULT: '#2346d8', soft: '#e8edff' },
        good: '#16804a',
        warn: '#b26b00',
        bad: '#b93026',
      },
      borderRadius: { card: '14px', control: '10px' },
      boxShadow: { card: '0 1px 2px rgba(20,22,28,.05), 0 1px 1px rgba(20,22,28,.03)', float: '0 18px 50px rgba(20,22,28,.18)' },
    },
  },
  plugins: [],
} satisfies Config;
