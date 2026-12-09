import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#F3F0E9",
        "paper-deep": "#EAE6DC",
        ink: "#131611",
        "ink-soft": "#242A23",
        "ink-muted": "#5C635A",
        "ink-faint": "#8C9288",
        line: "#D6D1C4",
        "line-dark": "#2C332B",
        vermilion: "#C8452A",
        "vermilion-deep": "#A63820",
        moss: "#2F5D46",
        ochre: "#B8862F",
        canvas: "#FBFAF6",
      },
      fontFamily: {
        display: ['"Instrument Serif"', "Georgia", "serif"],
        sans: ['"Instrument Sans"', '"Helvetica Neue"', "Arial", "sans-serif"],
        mono: ['"IBM Plex Mono"', "Consolas", "monospace"],
      },
      borderRadius: {
        DEFAULT: "2px",
        sm: "2px",
        md: "3px",
      },
      boxShadow: {
        none: "none",
        line: "0 0 0 1px #D6D1C4",
      },
      maxWidth: {
        measure: "68ch",
        app: "1600px",
      },
      transitionDuration: {
        120: "120ms",
        180: "180ms",
        240: "240ms",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        caret: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.2" },
        },
      },
      animation: {
        "fade-up": "fade-up 240ms cubic-bezier(0.2, 0.7, 0.2, 1) both",
        caret: "caret 1s steps(2) infinite",
      },
    },
  },
  plugins: [],
};

export default config;
