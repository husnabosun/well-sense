/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['"DM Sans"', 'system-ui', 'sans-serif'], mono: ['"JetBrains Mono"', 'monospace'] },
      colors: {
        bg: '#F3F4F6', line: '#ECEEF1', ink: '#1E2228', muted: '#6B7280',
        brand: '#2563EB', warn: '#F59E0B', danger: '#E5484D',
      },
      borderRadius: { card: '20px' },
      boxShadow: { card: '0 1px 3px rgba(16,24,40,.05)' },
    },
  },
  plugins: [],
};
