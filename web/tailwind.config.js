/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // 柔和学生向：主色绿 + 米白底
        brand: {
          50: '#f3f7f2',
          100: '#e3ede0',
          200: '#c7dac2',
          300: '#9fbE97',
          400: '#74a06b',
          500: '#56854d',
          600: '#436a3c',
          700: '#375531',
          800: '#2e452a',
          900: '#273a24',
        },
        cream: {
          50: '#fdfcf8',
          100: '#f9f6ec',
          200: '#f1ebd8',
        },
        ink: '#2f3a33',
        muted: '#6b7a70',
      },
      fontFamily: {
        sans: ['"PingFang SC"', '"Microsoft YaHei"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 4px 20px -8px rgba(54, 74, 49, 0.15)',
      },
    },
  },
  plugins: [],
}
