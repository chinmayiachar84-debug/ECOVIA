/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        midnight: {
          950: '#030712',
          900: '#050A14',
          800: '#0B1324',
          700: '#111C34',
        },
        electric: {
          400: '#38BDF8',
          500: '#00D4FF',
          600: '#0284C7',
        },
        crimson: {
          400: '#FB7185',
          500: '#FF3B5C',
          600: '#E11D48',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      boxShadow: {
        'glow-blue': '0 0 24px rgba(0, 212, 255, 0.22)',
        'glow-crimson': '0 0 24px rgba(255, 59, 92, 0.22)',
      },
      animation: {
        'pulse-slow': 'pulse 3.5s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'scan-line': 'scanLine 6s linear infinite',
      },
      keyframes: {
        scanLine: {
          '0%': { transform: 'translateY(-100%)' },
          '100%': { transform: 'translateY(1000%)' },
        },
      },
    },
  },
  plugins: [],
};
