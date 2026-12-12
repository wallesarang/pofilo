/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: '#1A1916',
        ink2: '#6B6860',
        ink3: '#B0AEA8',
        rule: '#E0DDD7',
        'wa': '#25D366',
        'wa-bg': '#ECFBF3',
        'wa-green': '#0F9B4B',
        'cream': '#F7F5F0'
      },
      fontFamily: {
        serif: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', '"Fira Code"', 'monospace']
      }
    },
  },
  plugins: [],
}
