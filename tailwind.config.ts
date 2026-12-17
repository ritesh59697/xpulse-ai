import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        page: "var(--page)", surface: "var(--surface)", raised: "var(--raised)", line: "var(--line)",
        ink: "var(--ink)", body: "var(--body)", quiet: "var(--quiet)",
        buy: "var(--buy)", "buy-wash": "var(--buy-wash)", sell: "var(--sell)", "sell-wash": "var(--sell-wash)",
      },
      fontFamily: { sans: ["var(--font-sans)", "sans-serif"], mono: ["var(--font-mono)", "monospace"] },
      borderRadius: { sm: "4px", DEFAULT: "8px", lg: "12px" },
      transitionTimingFunction: { out: "cubic-bezier(0.22, 1, 0.36, 1)" },
    },
  },
};
export default config;
