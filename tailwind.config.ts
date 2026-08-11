import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        added: { bg: "#dcfce7", text: "#166534" },
        removed: { bg: "#fee2e2", text: "#991b1b" },
      },
    },
  },
  plugins: [],
};

export default config;
