import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#0b0c0f",
          900: "#12141a",
          800: "#1a1d25",
          700: "#252a35",
          600: "#343a48",
          500: "#4a5163",
        },
        brass: {
          300: "#ecc97f",
          400: "#e0b45c",
          500: "#c8963e",
          600: "#a87a2c",
        },
      },
    },
  },
  plugins: [],
};

export default config;
