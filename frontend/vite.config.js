<<<<<<< HEAD


// Saurav Chaudhary
=======
>>>>>>> 80f5f868a8f4936a9534e0abdacbd764cdb2da7f
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // Calls to /api/... go to the Express server, so no CORS problems in development.
    proxy: { '/api': 'http://localhost:3001' },
  },
});
