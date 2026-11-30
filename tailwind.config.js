/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        paper: '#F4F1EA',
        ink: '#17211E',
        muted: '#56625D',
        line: '#DDD7CA',
        brand: {
          DEFAULT: '#0F7A5A',
          dark: '#0B5F46',
          soft: '#E3F2EC',
        },
      },
      fontFamily: {
        sans: ['"Be Vietnam Pro"', 'system-ui', '-apple-system', '"Segoe UI"', 'Arial', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
