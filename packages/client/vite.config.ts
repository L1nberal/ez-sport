import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { headersFile, securityHeaders } from './headers.ts';

/** Tells open pages which version is the newest, and the host what to send along. */
const hostFiles = (build: string, server: string | null): Plugin => ({
  name: 'host-files',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build }) });
    this.emitFile({ type: 'asset', fileName: '_headers', source: headersFile(server) });
  },
});

/** The game server for the page on the internet, from `.env.public`. */
function publicServer(): string {
  const { VITE_SERVER = '' } = loadEnv('public', import.meta.dirname);
  if (!/^https:\/\/[a-z0-9.-]+$/.test(VITE_SERVER)) throw new Error('Write the address of the game server into packages/client/.env.public: VITE_SERVER=https://... See docs/deploy.md');
  return VITE_SERVER;
}

export default defineConfig(({ command, mode }) => {
  const building = command === 'build';
  const build = building ? Date.now().toString(36) : 'dev';
  const server = building && mode === 'public' ? publicServer() : null;
  return {
    plugins: [tailwindcss(), ...(building ? [hostFiles(build, server)] : [])],
    define: { 'import.meta.env.VITE_BUILD': JSON.stringify(build) },
    // Apart, so that tests never talk to the real server.
    build: { outDir: server ? 'dist-public' : 'dist' },
    server: {
      port: 5180,
      strictPort: true,
      // The game server of `npm run dev`.
      proxy: { '/health': 'http://127.0.0.1:2567', '/ws': { target: 'ws://127.0.0.1:2567', ws: true } },
    },
    // The built page alone, as strict as in public. Without `proxy` it would use the one above.
    preview: { port: 4173, strictPort: true, proxy: {}, headers: securityHeaders(null) },
  };
});
