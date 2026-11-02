/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      // Club colors. Change them here and the whole site follows.
      // "pitch" is the accent: brass, taken from the sword's hilt in the login photo.
      colors: {
        pitch: { 50: '#faf5ea', 100: '#f1e6cc', 500: '#c8a45c', 600: '#8a6a2c', 700: '#6f5522' },
        navy: '#0b1020', // login page background, matches the sword photo
        brand: '#1f3a6b', // navy-blue buttons on the public pages (Home, About us, Contact us)
        ink: '#141a2b', // text and top bar
        field: '#f3f4f7',
        line: '#dcdfe6',
        signal: { 100: '#fbe8da', 600: '#b9561a' },
      },
      fontFamily: {
        sans: ['Barlow', 'system-ui', 'sans-serif'],
        display: ['"Barlow Condensed"', '"Arial Narrow"', 'sans-serif'],
        serif: ['Lora', 'Georgia', 'serif'], // headings on the public pages
      },
    },
  },
  plugins: [],
};
