import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  // Empty prefix: also picks up plain shell env vars such as API_URL.
  const env = loadEnv(mode, '.', '');
  const apiUrl = env.API_URL || 'http://localhost:3000';
  return {
    plugins: [react()],
    server: {
      port: 5173,
      proxy: { '/api': { target: apiUrl, changeOrigin: true } },
    },
    preview: {
      proxy: { '/api': { target: apiUrl, changeOrigin: true } },
    },
  };
});
