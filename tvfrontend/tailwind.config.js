/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#0f0f1a',
        panel: '#17172a',
        rail: '#23233d',
        glow: '#8b5cf6',
        cyan: '#67e8f9',
      },
      boxShadow: {
        focus: '0 0 0 4px rgba(139, 92, 246, 0.45), 0 0 34px rgba(103, 232, 249, 0.22)',
      },
    },
  },
  plugins: [],
}
