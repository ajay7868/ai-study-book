import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const API_PROXY_TARGET = process.env.VITE_API_PROXY_TARGET || 'http://localhost:5001'

// Only list packages that are not imported by the entry chunk, except vendor-react which
// the entry always needs; otherwise the entry would statically pull in the lazy vendor chunk.
const VENDOR_CHUNKS = {
  'vendor-react': /\/node_modules\/(react|react-dom|scheduler|react-router|react-router-dom|cookie|set-cookie-parser)\//,
  'vendor-firebase': /\/node_modules\/(firebase|@firebase\/[^/]+|idb)\//,
  'vendor-charts':
    /\/node_modules\/(recharts|d3-[^/]+|victory-vendor|internmap|@reduxjs\/toolkit|redux|redux-thunk|react-redux|reselect|immer|decimal\.js-light|es-toolkit|eventemitter3|tiny-invariant|use-sync-external-store|clsx|react-is)\//,
}

function manualChunks(id) {
  for (const [name, pattern] of Object.entries(VENDOR_CHUNKS)) {
    if (pattern.test(id)) return name
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: { manualChunks },
    },
  },
  server: {
    // Listen on IPv4+IPv6 loopback so both http://127.0.0.1:5173 and http://localhost:5173 work
    host: true,
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: API_PROXY_TARGET,
        changeOrigin: true,
      },
    },
  },
})
