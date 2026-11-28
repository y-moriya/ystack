import { resolve } from 'node:path';
import { defineConfig } from 'vite-plus';
import { ystackDocsPlugin } from './src/vite-plugin-docs.ts';

const repoRoot = resolve(import.meta.dirname, '..', '..');

export default defineConfig({
  base: process.env['REVIEW_SITE_BASE'] ?? './',
  plugins: [ystackDocsPlugin(repoRoot)],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
  },
  test: {
    include: ['tests/**/*.test.ts'],
  },
  fmt: {
    singleQuote: true,
  },
  lint: {
    options: {
      typeAware: true,
      typeCheck: true,
    },
  },
});
