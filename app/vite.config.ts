import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

const api = process.env.OPENCLASS_API ?? "http://localhost:3360"

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": resolve(import.meta.dirname, "./src") } },
  server: { proxy: Object.fromEntries(["/api", "/files", "/fonts", "/canvaskit"].map((p) => [p, { target: api, changeOrigin: true }])) },
  build: { outDir: "dist", emptyOutDir: true },
})
