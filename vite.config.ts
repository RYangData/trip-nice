import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // Loopback only. To test on a phone, opt in for that run: npm run dev -- --host
  server: { host: '127.0.0.1', port: 5173 },
  preview: { host: '127.0.0.1' },
  base: './'
})
