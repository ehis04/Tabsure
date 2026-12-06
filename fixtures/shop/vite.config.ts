import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The defect flavour is chosen at build time via VITE_DEFECTS
// (all | none | comma-separated ids); see scripts in package.json.
export default defineConfig({
  plugins: [react()],
  appType: 'spa',
  server: { port: 4173 },
})
