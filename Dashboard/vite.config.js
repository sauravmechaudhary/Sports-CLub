import { fileURLToPath, URL } from "node:url";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  resolve: {
    // import { Button } from "@/components/ui/Button" instead of long relative paths.
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: { port: 5173 },
  build: {
    // React, the router, Zod and the Temporal polyfill together are a little over the
    // default 500 kB warning limit; FullCalendar is already split into its own file.
    chunkSizeWarningLimit: 600,
  },
});
