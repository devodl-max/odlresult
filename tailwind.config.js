/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        ssu: {
          brand: '#603020',
          'brand-dark': '#4A2518',
          'brand-light': '#783C28',
          primary: '#603020',
          navy: '#603020', // Official SSU Primary Brand Colour #603020 (RGB: 96, 48, 32)
          'navy-dark': '#4A2518',
          'navy-light': '#783C28',
          maroon: '#603020',
          blue: '#1D4ED8',
          'blue-light': '#EFF6FF',
          bg: '#F7F9FC',
          border: '#D9E1EC',
          text: '#172033',
          success: '#16803C',
          warning: '#B7791F',
          error: '#C62828',
          gold: '#D4AF37',
          'gold-light': '#FDF9EE',
        },
      },
      fontFamily: {
        serif: ['Times New Roman', 'Playfair Display', 'Georgia', 'serif'],
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
