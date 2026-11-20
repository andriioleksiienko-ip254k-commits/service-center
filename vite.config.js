import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Л 4: запити /api пересилаються на сервер Express (npm run server).
// Для Docker адресу сервера задає змінна API_PROXY_TARGET (compose.yaml).
const apiTarget = process.env.API_PROXY_TARGET || 'http://localhost:3001'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': apiTarget,
    },
  },
  preview: {
    proxy: {
      '/api': apiTarget,
    },
  },
  // Л 8: автоматичні тести (npm test). jsdom імітує браузер для компонентів React.
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.js'],
    include: ['src/**/*.test.{js,jsx}', 'server/**/*.test.js'],
    restoreMocks: true,
  },
})
