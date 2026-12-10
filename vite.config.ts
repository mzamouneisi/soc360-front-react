/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Fuseau horaire déterministe pour les tests, y compris avec le pool `threads`
// (les workers héritent de process.env au démarrage).
process.env.TZ = 'UTC'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), tailwindcss()],
    base: env.VITE_BASE_PATH || '/',
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: 'http://localhost:8080',
          changeOrigin: true,
        },
      },
    },
    test: {
      // Pool `threads` : évite l'erreur Windows `kill EPERM` que provoque la
      // terminaison des workers `forks` (cf. déploiement GitHub Pages).
      pool: 'threads',
      environment: 'happy-dom',
      setupFiles: ['./src/test/setup.ts'],
      globals: false,
      css: false,
      env: { TZ: 'UTC' },
    },
  }
})
