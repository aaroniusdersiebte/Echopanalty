/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'apple-dark': '#1c1c1e',
        'apple-gray': '#2c2c2e',
        'apple-light': '#3a3a3c',
        'sf-blue': '#0a84ff',
        'fail-red': '#ff453a',
        'success-green': '#30d158',
        'warning-yellow': '#ffd60a'
      },
      fontFamily: {
        'sf': ['-apple-system', 'BlinkMacSystemFont', 'SF Pro Display', 'Segoe UI', 'Roboto', 'sans-serif']
      },
      backdropBlur: {
        'glass': '20px'
      }
    },
  },
  plugins: [],
}
