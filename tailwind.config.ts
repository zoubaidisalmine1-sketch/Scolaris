import type { Config } from "tailwindcss";
import defaultTheme from "tailwindcss/defaultTheme";

const c = (name: string) => `hsl(var(--${name}) / <alpha-value>)`;

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-inter)", ...defaultTheme.fontFamily.sans],
        display: ["var(--font-display)", "var(--font-inter)", ...defaultTheme.fontFamily.sans],
      },
      colors: {
        background: c("background"),
        foreground: c("foreground"),
        card: c("card"),
        muted: { DEFAULT: c("muted"), foreground: c("muted-foreground") },
        border: c("border"),
        input: c("input"),
        ring: c("ring"),
        primary: { DEFAULT: c("primary"), foreground: c("primary-foreground") },
        accent: { DEFAULT: c("accent"), foreground: c("accent-foreground") },
        success: { DEFAULT: c("success"), foreground: c("success-foreground") },
        warning: { DEFAULT: c("warning"), foreground: c("warning-foreground") },
        danger: { DEFAULT: c("danger"), foreground: c("danger-foreground") },
        ink: {
          DEFAULT: c("ink"),
          2: c("ink-2"),
          foreground: c("ink-foreground"),
          muted: c("ink-muted"),
          border: c("ink-border"),
        },
      },
      borderRadius: {
        "2xl": "1rem",
        "3xl": "1.375rem",
      },
      boxShadow: {
        card: "0 1px 2px 0 hsl(222 30% 11% / 0.04), 0 0 0 1px hsl(222 30% 11% / 0.035)",
        "card-hover": "0 16px 36px -18px hsl(222 30% 11% / 0.22), 0 0 0 1px hsl(222 30% 11% / 0.05)",
        float: "0 24px 60px -28px hsl(245 58% 30% / 0.45)",
      },
      keyframes: {
        "fade-in-up": {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in": { from: { opacity: "0" }, to: { opacity: "1" } },
        "bar-grow": { from: { transform: "scaleY(0)" }, to: { transform: "scaleY(1)" } },
      },
      animation: {
        "fade-in-up": "fade-in-up 0.4s ease-out both",
        "fade-in": "fade-in 0.3s ease-out both",
      },
    },
  },
  plugins: [],
};
export default config;
