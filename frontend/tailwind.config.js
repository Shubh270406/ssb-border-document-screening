/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: '#F4F6F8',
        surface: { DEFAULT: '#FFFFFF', alt: '#F9FAFB' },
        canvas: '#0B1220',
        border: { DEFAULT: '#E4E7EC', strong: '#D0D5DD' },
        ink: { DEFAULT: '#111827', secondary: '#667085', tertiary: '#98A2B3' },
        accent: { DEFAULT: '#173B63', hover: '#12304F', subtle: '#EAF0F6' },
        success: { DEFAULT: '#18794E', subtle: '#E6F4EC' },
        warning: { DEFAULT: '#A15C00', subtle: '#FBF0E1' },
        danger:  { DEFAULT: '#B42318', subtle: '#FBEAE9' },
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          '"Helvetica Neue"',
          'Arial',
          'sans-serif'
        ],
        mono: [
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Monaco',
          'Consolas',
          '"Liberation Mono"',
          '"Courier New"',
          'monospace'
        ],
      },
      borderRadius: {
        sm: '4px',
        DEFAULT: '6px',
        lg: '8px',
      },
    },
  },
  plugins: [],
}
