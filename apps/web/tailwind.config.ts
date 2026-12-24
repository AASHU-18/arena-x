import type { Config } from "tailwindcss";

// One accent colour for the whole site: electric violet.
// Interview note: keeping the palette tiny makes the design consistent.
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#0A0A12", // page background
        surface: "#12121E", // cards
        surface2: "#1A1A2A", // raised cards / inputs
        accent: "#8B5CF6", // electric violet — the single neon accent
        accentDark: "#7C3AED",
      },
      boxShadow: {
        glow: "0 0 24px rgba(139, 92, 246, 0.35)",
      },
    },
  },
  plugins: [],
};

export default config;
