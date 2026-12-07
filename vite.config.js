import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    host: "0.0.0.0",
    proxy: {
      "/api": "ai-medision-manahgement.onrender.com:8000",
    },
    allowedHosts: [
      'ai-medision-manahgement.onrender.com'
    ]
  },
});
