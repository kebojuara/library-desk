import tailwind from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const api = process.env.LMS_API_TARGET ?? 'http://127.0.0.1:8086';

export default defineConfig({
  plugins: [tailwind(), react()],
  server: {
    proxy: {
      '/api/': api,
      '/auth/': api,
      '/user/': api,
      '/health': api,
    },
  },
});
