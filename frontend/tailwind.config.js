/** @type {import('tailwindcss').Config} */
// Age-friendly palette: dark navy text on warm off-white, with colours that keep at least 4.5:1 contrast.
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  // Hover looks only on devices with a real mouse: on a phone a tapped answer must not stay "lit up" into the next question.
  future: { hoverOnlyWhenSupported: true },
  theme: {
    extend: {
      // a short, wide screen such as a 720p projector: the host screen tightens up so nothing needs scrolling
      screens: { short: { raw: "(max-height: 800px) and (min-width: 1024px)" } },
      fontFamily: {
        sans: ['"Atkinson Hyperlegible"', "system-ui", "-apple-system", "Segoe UI", "Arial", "sans-serif"],
      },
      colors: {
        paper: "#FBF8F3",
        ink: { DEFAULT: "#13203B", soft: "#3A4660" },
        line: { DEFAULT: "#7C8494", soft: "#DDD6C9" },
        brand: { DEFAULT: "#1E4FD8", dark: "#173FAE", tint: "#E8EEFC" },
        sun: { DEFAULT: "#F5B400", tint: "#FFF4D6" },
        good: { DEFAULT: "#15803D", tint: "#E5F5EA" },
        bad: { DEFAULT: "#B42318", tint: "#FDECEA" },
        warn: { DEFAULT: "#8A4B00", tint: "#FFF1D9" },
        optA: "#C62828",
        optB: "#1E4FD8",
        optC: "#B45309",
        optD: "#15803D",
      },
      boxShadow: {
        card: "0 1px 2px rgba(19,32,59,0.06), 0 6px 20px rgba(19,32,59,0.06)",
        lift: "0 2px 4px rgba(19,32,59,0.08), 0 12px 32px rgba(19,32,59,0.10)",
      },
    },
  },
  plugins: [],
};
