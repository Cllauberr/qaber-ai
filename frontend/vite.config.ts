import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        configure: (proxy) => {
          // sem isso, cancelar no navegador não chega ao backend
          proxy.on('proxyReq', (proxyReq, _req, res) => res.on('close', () => proxyReq.destroy()));
        },
      },
    },
  },
  test: { environment: 'jsdom' },
});
