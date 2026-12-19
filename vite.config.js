import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Project repo: served from https://moh23rd.github.io/portfolio/
export default defineConfig({
  base: '/portfolio/',
  plugins: [react()],
});
