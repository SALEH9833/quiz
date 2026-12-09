import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// En développement, Vite renvoie /api vers Express : le navigateur ne voit qu'une seule origine,
// donc les cookies (session, partie) passent sans CORS, et SameSite=Strict reste possible.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
})
