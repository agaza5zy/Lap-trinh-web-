import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
export default {
  plugins: [react(), tailwind()],
  server: {
    host: 'localhost',
    port: 5173,
    strictPort: true,
    proxy: { '/api': 'http://127.0.0.1:4000' },
  },
}
