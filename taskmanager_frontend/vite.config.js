import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    include: ['@hepter/react-pro-sidebar'],
    force: true, // Force re-optimization
  },
  server: {
    port: 5173,
    proxy: {
      // Proxy API requests to backend during development
      // Note: The actual API URL is configured in src/services/api.js using import.meta.env
      // This proxy is just for development convenience (CORS handling)
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        secure: false,
      },
    },
  },
})
