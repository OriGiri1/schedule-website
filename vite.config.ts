import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: './', // relative paths so the build works under https://<user>.github.io/<repo>/
  // Playwright writes locked .xlsx downloads here; watching them crashes the dev server on Windows.
  server: { watch: { ignored: ['**/.playwright-mcp/**'] } },
})
