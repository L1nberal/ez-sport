import tailwindcss from '@tailwindcss/vite';
import { defineConfig, type Plugin } from 'vite';

/** Tells open pages which version is the newest. */
const versionFile = (build: string): Plugin => ({
  name: 'version-file',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build }) });
  },
});

export default defineConfig(({ command }) => {
  const build = command === 'build' ? Date.now().toString(36) : 'dev';
  return {
    plugins: [tailwindcss(), ...(command === 'build' ? [versionFile(build)] : [])],
    define: { 'import.meta.env.VITE_BUILD': JSON.stringify(build) },
    server: {
      port: 5180,
      strictPort: true,
      // The game server of `npm run dev`.
      proxy: { '/health': 'http://127.0.0.1:2567', '/ws': { target: 'ws://127.0.0.1:2567', ws: true } },
    },
    // The built page alone. Without this it would use the proxy above.
    preview: { port: 4173, strictPort: true, proxy: {} },
  };
});
