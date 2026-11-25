/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      // Club colours: navy and gold, the same as the public website (frontend/).
      // Text contrast (WCAG AA needs 4.5:1):
      //   bg-brand-500 (gold) with text-ink ........ 7.4:1  -> buttons and selected toggles
      //   text-brand-700 on white .................. 7.0:1  -> links
      //   text-brand-500 on bg-navy ................ 8.0:1  -> active item in the sidebar
      // White text on gold is too faint (2.3:1), so gold backgrounds always get dark text.
      colors: {
        brand: {
          50: "#faf5ea",
          100: "#f1e6cc",
          500: "#c8a45c",
          600: "#b8924a",
          700: "#6f5522",
          800: "#55411a",
        },
        navy: "#0b1020", // sidebar, login panel
        ink: "#141a2b", // text on gold
        sky: { 900: "#1f3a6b" }, // sessions in the calendar (white text: 11:1)
      },
      fontFamily: {
        sans: ["Barlow", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ['"Barlow Condensed"', '"Arial Narrow"', "sans-serif"],
      },
    },
  },
  plugins: [],
};
