import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// En développement, Vite renvoie /api vers Express : le navigateur ne voit qu'une seule origine,
// donc les cookies (session, partie) passent sans CORS, et SameSite=Strict reste possible.
export default defineConfig({
  plugins: [react()],
  // ADSENSE_CLIENT et ADSENSE_EMPLACEMENT (facultatifs) : les annonces des pages publiques
  envPrefix: ['VITE_', 'ADSENSE_'],
  server: {
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
})
