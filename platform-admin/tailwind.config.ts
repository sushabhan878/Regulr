import type { Config } from 'tailwindcss';

export default {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Regulr's own look: near-black with an ember-orange accent, the same
        // palette as the landing page and the restaurant dashboards.
        ink: '#f7f0e6',
        muted: '#b0a497',
        line: '#342b24',
        canvas: '#0c0a08',
        surface: '#16120f',
        accent: { DEFAULT: '#ff6224', soft: '#3a1d0e', ink: '#1a0b02' },
        good: '#4ac97e',
        warn: '#ffb830',
        bad: '#f05656',
      },
      borderRadius: { card: '14px', control: '10px' },
      boxShadow: { card: 'inset 0 1px 0 rgba(255,255,255,.04)', float: '0 30px 80px -30px rgba(0,0,0,.9)' },
    },
  },
  plugins: [],
} satisfies Config;
