import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    hookTimeout: 180000,
    testTimeout: 60000,
    fileParallelism: false,
  },
});
