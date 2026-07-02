/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Dark charcoal/slate base palette
        charcoal: {
          950: '#0b0f14',
          900: '#11161d',
          850: '#161d26',
          800: '#1c242f',
          700: '#28323f',
          600: '#3a4756',
        },
        // Deep navy primary actions
        navy: {
          500: '#2f4f8f',
          600: '#27427a',
          700: '#1e3564',
          800: '#172a52',
        },
        // Success-green status markers
        mint: {
          400: '#34d399',
          500: '#10b981',
          600: '#059669',
        },
      },
    },
  },
  plugins: [],
}
