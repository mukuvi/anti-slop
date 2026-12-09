import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#D9D9D9",
        "paper-deep": "#CFCFCF",
        ink: "#000000",
        "ink-soft": "#1A1A1A",
        "ink-muted": "#4A4A4A",
        "ink-faint": "#6B6B6B",
        line: "#9A9A9A",
        "line-dark": "#4A4A4A",
        vermilion: "#316AC5",
        "vermilion-deep": "#24508F",
        moss: "#2E7D32",
        ochre: "#A05A00",
        canvas: "#EFEFEF",
      },
      fontFamily: {
        display: ['"DejaVu Sans"', '"Segoe UI"', "Tahoma", "sans-serif"],
        sans: ['"DejaVu Sans"', '"Segoe UI"', "Tahoma", "sans-serif"],
        mono: ['"DejaVu Sans Mono"', "Consolas", "monospace"],
      },
      borderRadius: {
        DEFAULT: "0px",
        sm: "0px",
        md: "0px",
      },
      boxShadow: {
        none: "none",
      },
      maxWidth: {
        measure: "70ch",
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
