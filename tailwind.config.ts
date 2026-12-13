import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        forest: {
          50: "#EEF7F2",
          100: "#D8F3E5",
          200: "#B3E5CB",
          300: "#7FD1A8",
          400: "#47B581",
          500: "#246A4B",
          600: "#1F5E43",
          700: "#194C36",
          800: "#133B2A",
          900: "#0E2B1F",
        },
        cream: {
          50: "#FDFCF9",
          100: "#FAF8F3",
          200: "#F3EFE6",
          300: "#EAE3D5",
        },
        amber: {
          soft: "#F59E0B",
          warm: "#D9822B",
          light: "#FEF3C7",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "-apple-system", "sans-serif"],
        display: ["var(--font-jakarta)", "var(--font-inter)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 3px rgba(17, 24, 39, 0.04), 0 6px 16px rgba(17, 24, 39, 0.04)",
        "card-hover": "0 4px 12px rgba(31, 94, 67, 0.08), 0 12px 24px rgba(17, 24, 39, 0.06)",
      },
    },
  },
  plugins: [],
};

export default config;
