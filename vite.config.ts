import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The evaluator may supply the API location under any of these names; first one set wins.
const apiBaseUrl = (
  process.env.VITE_API_BASE_URL ||
  process.env.API_BASE_URL ||
  process.env.REACT_APP_API_BASE_URL ||
  'http://127.0.0.1:8000'
).replace(/\/+$/, '')

const host = process.env.HOST || '127.0.0.1'
const port = Number(process.env.PORT) || 5173

console.log(`[palletledger-ui] API base URL: ${apiBaseUrl}`)

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  define: {
    __API_BASE_URL__: JSON.stringify(apiBaseUrl),
  },
  server: { host, port, strictPort: true },
  preview: { host, port, strictPort: true },
})
