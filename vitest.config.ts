import { defineConfig } from 'vitest/config';

export default defineConfig({
  define: { __DEV__: 'true', __BUILD__: '"test"' },
  test: {
    environment: 'happy-dom',
    include: ['tests/**/*.test.ts'],
  },
});
