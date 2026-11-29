/** @type {import('tailwindcss').Config} */
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: v('bg'), surface: v('surface'), surface2: v('surface-2'), primary: v('primary'),
        'on-primary': v('on-primary'), event: v('event'), reminder: v('reminder'), task: v('task'),
        'event-ink': v('event-ink'), 'reminder-ink': v('reminder-ink'), 'task-ink': v('task-ink'),
        now: v('now'), text: v('text'), muted: v('muted'), line: v('line')
      },
      fontFamily: { sans: ['var(--font)'] },
      borderRadius: { card: 'var(--radius-card)', pill: '999px', sheet: 'var(--radius-sheet)' },
      boxShadow: { card: 'var(--shadow-card)', glow: 'var(--shadow-glow)', sheet: 'var(--shadow-sheet)' }
    }
  },
  plugins: []
};
