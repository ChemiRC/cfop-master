/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        canvas: 'var(--bg-canvas)',
        surface: 'var(--bg-surface)',
        elevated: 'var(--bg-elevated)',
        hover: 'var(--bg-hover)',
        viewport: 'var(--bg-viewport)',
        'ink-primary': 'var(--ink-primary)',
        'ink-secondary': 'var(--ink-secondary)',
        'ink-muted': 'var(--ink-muted)',
        'ink-disabled': 'var(--ink-disabled)',
        cta: 'var(--cta-bg)',
        'cta-hover': 'var(--cta-hover)',
        'cta-ink': 'var(--cta-ink)',
        'accent-principiante': 'var(--accent-principiante)',
        'accent-reducido': 'var(--accent-reducido)',
        'accent-cross': 'var(--accent-cross)',
        'accent-f2l': 'var(--accent-f2l)',
        'accent-oll': 'var(--accent-oll)',
        'accent-pll': 'var(--accent-pll)',
        'status-mastered': 'var(--status-mastered)',
        'status-practicing': 'var(--status-practicing)',
        'status-danger': 'var(--status-danger)',
        'alg-prime': 'var(--alg-prime)',
        'alg-double': 'var(--alg-double)',
      },
      borderColor: {
        subtle: 'var(--border-subtle)',
        default: 'var(--border-default)',
        strong: 'var(--border-strong)',
      },
      boxShadow: {
        rim: 'var(--rim-highlight)',
      },
      transitionTimingFunction: {
        'expo-out': 'cubic-bezier(0.16, 1, 0.3, 1)',
      },
    },
  },
  plugins: [],
};
