/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F8FAFC',
        card: '#FFFFFF',
        line: '#E2E8F0',
        linehover: '#CBD5E1',
        ink: '#1E293B',
        ink2: '#475569',
        ink3: '#94A3B8',
        primary: '#0D9488',
        primarysoft: '#CCFBF1',
        accent: '#EA580C',
        accentsoft: '#FFF7ED',
        accentborder: '#FDBA74',
        danger: '#DC2626',
        dangersoft: '#FEF2F2',
      },
      fontFamily: {
        sans: ['Inter', 'Segoe UI', 'system-ui', 'PingFang SC', 'Microsoft YaHei', 'sans-serif'],
      },
      borderRadius: {
        card: '10px',
      },
    },
  },
  plugins: [],
};
