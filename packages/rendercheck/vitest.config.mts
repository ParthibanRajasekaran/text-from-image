import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.{test,spec}.ts', '__tests__/**/*.{test,spec}.ts'],
    environment: 'node',
    // Several tests start OCR or spawn the CLI. The 5 s default fails on a busy machine, not on a bug.
    testTimeout: 20_000,
  },
});
