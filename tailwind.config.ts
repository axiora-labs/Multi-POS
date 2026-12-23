import type { Config } from 'tailwindcss';
const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#1D1D1F',
        ink2: '#424245',
        paper: '#FFFFFF',
        soft: '#F5F5F7',
        blue: '#0071E3',
        teal: '#34C759',
        amber: '#FF9F0A',
        rose: '#FF3B30',
        line: '#E5E5EA',
        muted: '#6E6E73',
      },
      fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'] },
      boxShadow: {
        soft: '0 1px 2px rgba(0,0,0,.04), 0 12px 36px rgba(0,0,0,.06)',
        lift: '0 2px 8px rgba(0,0,0,.04), 0 24px 60px rgba(0,0,0,.10)',
      },
      borderRadius: { '4xl': '2rem' },
    },
  },
  plugins: [],
};
export default config;
