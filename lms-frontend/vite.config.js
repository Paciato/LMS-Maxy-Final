import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
    plugins: [react()],
    server: {
        host: "0.0.0.0",
        port: 5000,
        allowedHosts: true,
        proxy: {
            "/generate-pdf": {
                target: "http://localhost:3001",
                changeOrigin: true,
            },
            "/api": {
                target: "http://localhost:8000",
                changeOrigin: true,
            },
            "/storage": {
                target: "http://localhost:8000",
                changeOrigin: true,
            },
            "/uploads": {
                target: "http://localhost:8000",
                changeOrigin: true,
            },
            "/socket.io": {
                target: "http://localhost:3002",
                ws: true,
            },
        },
    },
});
