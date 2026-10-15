/// <reference types="vitest/config" />
import compiler from '@motifx/compiler';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [compiler()],
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.ts'],
  },
});
