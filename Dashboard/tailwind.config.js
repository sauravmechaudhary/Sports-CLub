/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      // Brand colours (deep red). bg-brand-700 with white text has a contrast ratio of
      // about 8:1, well above the WCAG AA minimum of 4.5:1.
      colors: {
        brand: {
          50: "#fff1f2",
          100: "#ffe4e6",
          600: "#be123c",
          700: "#9f1239",
          800: "#881337",
        },
      },
      fontFamily: {
        sans: ["Geist", "ui-sans-serif", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
