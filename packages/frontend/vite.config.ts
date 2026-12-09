import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5319,
    strictPort: true,
    proxy: {
      "/api": {
        target: process.env.ANTISLOP_API_URL ?? "http://127.0.0.1:4319",
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: "dist",
    sourcemap: true,
  },
});
