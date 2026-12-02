/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        charcoal: {
          950: '#09090b',
          900: '#101013',
          850: '#141418',
          800: '#18181d',
          700: '#24242b',
        },
      },
    },
  },
  plugins: [],
};

