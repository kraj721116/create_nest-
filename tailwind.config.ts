import type { Config } from 'tailwindcss';
const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        nest: { 50:'#fdf6f0',100:'#fbeadd',500:'#e85d3d',600:'#d94f2e',700:'#b93e22',900:'#2b211d' },
        cream: '#fffaf5', ink: '#22201e', sage: '#5b7a5e',
      },
      fontFamily: { sans: ['ui-sans-serif','system-ui','-apple-system','Segoe UI','Roboto','sans-serif'], display: ['Georgia','serif'] },
      maxWidth: { mobile: '430px' },
    },
  },
  plugins: [],
};
export default config;
