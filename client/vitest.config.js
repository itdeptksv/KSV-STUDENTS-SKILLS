import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    pool: 'forks',
    setupFiles: ['./src/test/setup.js'],
    env: {
      VITE_API_BASE_URL: 'http://localhost:5000/api/v1',
      VITE_LOCAL_MODE: 'true',
    },
  },
});
