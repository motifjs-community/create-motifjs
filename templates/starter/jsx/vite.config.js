/// <reference types="vitest/config" />
import compiler from '@motifx/compiler';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [compiler()],
  resolve: { extensions: ['.tsx', '.ts', '.jsx', '.js'] },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.{js,jsx}'],
  },
});
