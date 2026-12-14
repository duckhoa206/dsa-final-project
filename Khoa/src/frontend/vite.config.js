import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: {
    fs: {
      allow: [
        fileURLToPath(new URL('.', import.meta.url)),
        fileURLToPath(new URL('../../../tests/direct_hold_fixture.json', import.meta.url)),
      ],
    },
    proxy: {
      '/api': process.env.BACKEND_URL || 'http://127.0.0.1:8080',
    },
  },
})
