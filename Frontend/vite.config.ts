import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: process.env.WEDLINK_API_PROXY_TARGET ?? 'https://wedlink-api.onrender.com',
        changeOrigin: true,
        secure: true,
      },
    },
  },
})
