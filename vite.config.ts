import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // relative asset paths, so the build works at <user>.github.io/<any-repo-name>/
  base: './',
  plugins: [react()],
  server: { port: 5199 },
})
