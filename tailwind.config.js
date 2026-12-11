/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        display: ['Space Grotesk', 'sans-serif'],
      },
      boxShadow: {
        neon: '0 0 24px rgba(139, 92, 246, 0.35)',
        cyan: '0 0 24px rgba(6, 182, 212, 0.3)',
      },
    },
  },
  plugins: [],
};
