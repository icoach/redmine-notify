import path from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(rootDir, '../..');

export default defineConfig({
  root: rootDir,
  plugins: [tailwindcss()],
  esbuild: {
    jsx: 'automatic',
  },
  resolve: {
    alias: [
      {
        find: '@/src/shared/messaging/protocol',
        replacement: path.resolve(rootDir, 'mocks/protocol.ts'),
      },
      {
        find: '@',
        replacement: projectRoot,
      },
    ],
  },
  server: {
    port: 5180,
    strictPort: true,
  },
});
