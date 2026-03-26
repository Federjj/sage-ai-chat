/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        sage: {
          50: '#C0DED6',   // Más claro
          100: '#96C8B9',
          200: '#6FB5A3',
          300: '#53A390',
          400: '#3D8F78',  // Más oscuro
          500: '#2E7A63',  // Extra oscuro para hover
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
