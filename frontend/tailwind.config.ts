import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#080B14",
        sidebar: "#0E1220",
        card: "#12192A",
        elevated: "#182136",
        primary: "#7788FF",
        secondary: "#9B72F2",
        accent: "#54D6E8",
        success: "#48D6A0",
        warning: "#F4B860",
        danger: "#FF647C",
        text: "#F4F6FF",
        muted: "#929BB3",
        line: "#243049",
      },
      fontFamily: {
        display: ["Sora", "system-ui", "sans-serif"],
        sans: ["Manrope", "system-ui", "sans-serif"],
      },
      borderRadius: {
        xl: "1rem",
        "2xl": "1.25rem",
        "3xl": "1.75rem",
      },
      boxShadow: {
        glow: "0 0 40px rgba(119, 136, 255, 0.18)",
        card: "0 20px 45px -30px rgba(0, 0, 0, 0.9)",
        soft: "0 12px 28px -18px rgba(0, 0, 0, 0.7)",
      },
      backgroundImage: {
        "hero-glow":
          "radial-gradient(ellipse at top left, rgba(119,136,255,0.18), transparent 55%), radial-gradient(ellipse at bottom right, rgba(155,114,242,0.12), transparent 55%)",
        "card-sheen":
          "linear-gradient(135deg, rgba(255,255,255,0.055), rgba(255,255,255,0.01) 45%, transparent 70%)",
      },
      keyframes: {
        shimmer: {
          "0%": { backgroundPosition: "-800px 0" },
          "100%": { backgroundPosition: "800px 0" },
        },
        floaty: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-6px)" },
        },
        pulseSoft: {
          "0%, 100%": { opacity: "0.5" },
          "50%": { opacity: "1" },
        },
      },
      animation: {
        shimmer: "shimmer 1.8s linear infinite",
        floaty: "floaty 6s ease-in-out infinite",
        "pulse-soft": "pulseSoft 2.4s ease-in-out infinite",
      },
    },
  },
  plugins: [],
} satisfies Config;
