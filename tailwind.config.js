/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: { DEFAULT: '#f8f5ef', deep: '#efe9de' },
        card: '#fffdf9',
        ink: { DEFAULT: '#1c2733', soft: '#3e4954' },
        line: '#e3dccf',
        accent: { DEFAULT: '#b3204f', deep: '#8f1940', tint: '#f8e6ec' }
      },
      fontFamily: {
        display: ['"Gilda Display"', 'Georgia', 'serif'],
        sans: ['"Nunito Sans Variable"', 'system-ui', 'sans-serif']
      }
    }
  },
  plugins: []
}
