import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ command, mode }) => {
  const config = {
    plugins: [react()],
  };

  if (command === "serve") {
    const env = loadEnv(mode, process.cwd(), "VITE_");
    const requiredEnv = (name) => {
      const value = env[name]?.trim();
      if (!value) {
        throw new Error(`Missing ${name} in the Vite environment.`);
      }
      return value;
    };

    config.server = {
      host: requiredEnv("VITE_DEV_HOST"),
      proxy: {
        "/api": requiredEnv("VITE_API_PROXY_TARGET"),
      },
      allowedHosts: requiredEnv("VITE_ALLOWED_HOSTS")
        .split(",")
        .map((host) => host.trim())
        .filter(Boolean),
    };
  }

  return config;
});
