import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  esbuild: { jsx: 'automatic' },
  server: {
    // Send every /api request to the FastAPI back end. The browser then sees one address
    // (localhost:5173), so the httpOnly login cookie works without cross-site cookie problems.
    proxy: {
      '/api': 'http://127.0.0.1:8000',
    },
  },
  // Front-end tests (npm test): Vitest runs them in a fake browser (jsdom)
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
  },
})
