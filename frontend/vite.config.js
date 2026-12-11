import process from 'node:process'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react()],
    server: {
      // En développement, /api est relayé vers le backend FastAPI.
      proxy: {
        '/api': env.VITE_API_PROXY || 'http://localhost:8000',
      },
    },
  }
})
