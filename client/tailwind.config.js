/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Newsreader"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        canvas: 'rgb(var(--color-canvas) / <alpha-value>)',
        surface: 'rgb(var(--color-surface) / <alpha-value>)',
        muted: 'rgb(var(--color-muted) / <alpha-value>)',
        hairline: 'rgb(var(--color-hairline) / <alpha-value>)',
        ink: 'rgb(var(--color-ink) / <alpha-value>)',
        'ink-muted': 'rgb(var(--color-ink-muted) / <alpha-value>)',
        brand: {
          50: '#eef7f5',
          100: '#d5ebe6',
          200: '#add7ce',
          400: '#3ba191',
          500: '#217a6e',
          600: '#14534b',
          700: '#0f403a',
          800: '#0b302c',
        },
        ochre: {
          50: '#fdf6ec',
          100: '#f9e7cd',
          500: '#d97706',
          600: '#b45309',
          700: '#92400e',
        },
      },
    },
  },
  plugins: [],
};
