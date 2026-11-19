// Saurav Chaudhary
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // Calls to /api/... go to the Express server, so no CORS problems in development.
    proxy: { '/api': 'http://localhost:3001' },
  },
});