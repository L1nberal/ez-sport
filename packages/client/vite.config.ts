import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [tailwindcss()],
  server: {
    port: 5180,
    strictPort: true,
    // The game server of `npm run dev`.
    proxy: { '/health': 'http://127.0.0.1:2567', '/ws': { target: 'ws://127.0.0.1:2567', ws: true } },
  },
  // The built page alone. Without this it would use the proxy above.
  preview: { port: 4173, strictPort: true, proxy: {} },
});
