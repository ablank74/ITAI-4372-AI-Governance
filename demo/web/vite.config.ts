import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In Docker the build output is served by nginx, which also proxies /api to the FastAPI container.
// The proxy below is only for running `vite dev` by hand.
export default defineConfig({
  plugins: [react()],
  server: { proxy: { "/api": "http://localhost:8000" } },
});
