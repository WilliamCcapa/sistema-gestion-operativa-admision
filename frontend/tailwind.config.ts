import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './context/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        unsa: {
          guinda: '#800020',
          guindaDark: '#5C0017',
          guindaLight: '#9E1B32',
          dorado: '#C59B27',
          doradoLight: '#E5C158',
          crema: '#FAF8F5',
        },
      },
      fontFamily: { sans: ['Inter', 'sans-serif'], serif: ['Merriweather', 'serif'] },
      boxShadow: { '2xs': '0 1px rgb(0 0 0 / 0.05)' },
      backdropBlur: { xs: '2px' },
    },
  },
  plugins: [],
};
export default config;
