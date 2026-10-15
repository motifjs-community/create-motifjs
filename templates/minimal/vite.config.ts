/// <reference types="vitest/config" />
import compiler from '@motifx/compiler';
import { defineConfig } from 'vite';

// No esbuild jsx option here: Vite 8's ESBuildOptions dropped it. The
// @motifx/compiler plugin runs first (enforce: 'pre') and lowers the JSX
// before Vite's own transform sees it. On Vite 7 and older
// you would add `esbuild: { jsx: 'preserve' }` — esbuild must never touch JSX.
export default defineConfig({
  plugins: [compiler()],
  resolve: { extensions: ['.tsx', '.ts', '.jsx', '.js'] },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.{ts,tsx}'],
  },
});
