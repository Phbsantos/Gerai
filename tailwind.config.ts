import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        "equitar-teal": "#00A693",
        "equitar-navy": "#1D1746",
      },
    },
  },
  plugins: [],
};

export default config;
