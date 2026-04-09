import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './lib/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        bosta: {
          DEFAULT: '#C0050F',
          hover: '#96040C',
          light: '#FEE7E8',
          focus: '#E30613',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      typography: {
        DEFAULT: {
          css: {
            maxWidth: 'none',
            color: '#404040',
            a: { color: '#C0050F', textDecoration: 'none' },
            code: {
              color: '#C0050F',
              backgroundColor: '#FEE7E8',
              borderRadius: '4px',
              padding: '0.1em 0.4em',
            },
            'code::before': { content: '""' },
            'code::after': { content: '""' },
          },
        },
      },
    },
  },
  plugins: [
    // @tailwindcss/typography — install with: npm i -D @tailwindcss/typography
    // Uncomment after installing:
    // require('@tailwindcss/typography'),
  ],
}

export default config
