import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    allowedHosts: [".trycloudflare.com"],
    port: 5173,
    proxy: {
      "/api": {
        target: "http://localhost:3000",
        changeOrigin: true,
        // Teruskan alamat yang dibuka pengguna (mis. https://xxx.trycloudflare.com) ke backend,
        // supaya tautan di email (reset password) memakai alamat itu, bukan localhost:3000.
        // setHeader menimpa header bernama sama yang mungkin dikirim klien.
        configure: (proxy) => {
          proxy.on("proxyReq", (proxyReq, req) => {
            proxyReq.setHeader("x-app-host", req.headers.host || "");
            const proto = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim();
            proxyReq.setHeader("x-app-proto", proto === "https" ? "https" : "http");
          });
        },
      },
    },
  },
});
