/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        slate: {
            800: '#1e293b',
            900: '#0f172a', // Main Dark Bg
        },
        indigo: {
            500: '#6366f1',
            600: '#4f46e5',
        }
      },
    },
  },
  plugins: [],
};
