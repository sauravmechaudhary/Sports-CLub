import { fileURLToPath, URL } from "node:url";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  resolve: {
    // import { Button } from "@/components/ui/Button" instead of long relative paths.
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  // 5174, because the public website (frontend/) uses Vite's default port 5173. The
  // website's "Log in" button links here, so stop with an error instead of silently
  // moving to another port when 5174 is taken.
  server: { port: 5174, strictPort: true },
  build: {
    // React, the router, Zod and the Temporal polyfill together are a little over the
    // default 500 kB warning limit; FullCalendar is already split into its own file.
    chunkSizeWarningLimit: 600,
  },
});
