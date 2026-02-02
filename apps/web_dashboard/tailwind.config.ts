import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Enforce "Slate" as the neutrality
        slate: {
          800: '#1e293b', // Surface Highlight
          900: '#0f172a', // Surface
          950: '#020617', // Background
        },
        // Semantic Roles
        primary: {
          DEFAULT: '#6366f1', // Indigo 500
          hover: '#4f46e5',   // Indigo 600
        },
        success: {
          DEFAULT: '#10b981', // Emerald 500
          bg: 'rgba(16, 185, 129, 0.1)',
        },
        warning: {
          DEFAULT: '#f59e0b', // Amber 500
          bg: 'rgba(245, 158, 11, 0.1)',
        },
        error: {
          DEFAULT: '#f43f5e', // Rose 500
          bg: 'rgba(244, 63, 94, 0.1)',
        },
        surface: {
          DEFAULT: '#0f172a',
          highlight: '#1e293b',
        }
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
      },
      backgroundImage: {
        'gradient-radial': "radial-gradient(var(--tw-gradient-stops))",
        'gradient-conic': "conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))",
      },
    },
  },
  plugins: [],
};
export default config;
