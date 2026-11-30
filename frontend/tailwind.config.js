/** @type {import('tailwindcss').Config} */

// Все цвета берутся из CSS-переменных (см. src/index.css),
// поэтому светлая и тёмная темы переключаются одним атрибутом data-theme на <html>.
const v = (name) => `rgb(var(--c-${name}) / <alpha-value>)`

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        // нейтральная шкала → токены темы
        slate: {
          50: v('text'),
          100: v('text'),
          200: v('text'),
          300: v('text'),
          400: v('text2'),
          500: v('text3'),
          600: v('text3'),
          700: v('line2'),
          800: v('line'),
          900: v('surface'),
          950: v('bg'),
        },
        // бренд: тёмно-зелёный (заливки) и зелёный/салатовый (текст-акцент)
        brand: {
          50: v('muted'),
          100: v('muted'),
          300: v('brand-text'),
          400: v('brand-text'),
          500: v('brand-solid'),
          600: v('brand-solid'),
          700: v('brand-solid'),
          900: v('brand-solid'),
        },
        accent: { DEFAULT: v('accent'), hover: v('accent-hover'), ink: v('accent-ink') },
        // смысловые цвета: зелёный — получилось, красный — ошибка (красная ручка)
        success: v('success'),
        danger: v('danger'),
        // фирменные цвета курсов (см. комментарий у переменных в index.css)
        python: v('python-solid'),
        java: v('java-solid'),
        cpp: v('cpp-solid'),
        surface: { DEFAULT: v('surface'), 2: v('surface2') },
        muted: v('muted'),
        line: v('line'),
        ink: v('text'),
        // «белый» — текст на тёмных/цветных заливках, в обеих темах кремовый
        white: v('on-solid'),
      },
      fontFamily: {
        sans: ['"Golos Text"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'Consolas', 'monospace'],
        // display оставлен как алиас: заголовки набираются тем же Golos, иерархия — размером, не жирностью
        display: ['"Golos Text"', 'system-ui', 'sans-serif'],
      },
      // Страховка: жирнее 600 в интерфейсе не бывает — bold/extrabold/black сводятся к 600
      fontWeight: {
        bold: '600',
        extrabold: '600',
        black: '600',
      },
      transitionTimingFunction: {
        'out-soft': 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
      borderRadius: {
        xl: '10px',
        '2xl': '14px',
        '3xl': '18px',
      },
    },
  },
  plugins: [],
}
