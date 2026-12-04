import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// While coding (npm run dev), calls to /api are forwarded to XAMPP.
// CHANGE the folder name below if your project folder in htdocs is different.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost',
        changeOrigin: true,
        rewrite: (path) => '/it304-3b-remotigue-kian' + path,
      },
    },
  },
});