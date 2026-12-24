import { defineConfig } from 'vite';

export default defineConfig({
  ssr: { noExternal: ['@racket/shared'] },
  build: { target: 'node22' },
});
