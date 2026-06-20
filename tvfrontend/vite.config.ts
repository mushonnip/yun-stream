import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

function webosClassicScript() {
  return {
    name: 'webos-classic-script',
    apply: 'build',
    enforce: 'post',
    transformIndexHtml: {
      order: 'post',
      handler(html: string) {
        return html
          .replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/, '<script defer src="$1"></script>')
          .replace(/<link rel="stylesheet" crossorigin href=/g, '<link rel="stylesheet" href=')
      },
    },
  } as const
}

export default defineConfig({
  base: './',
  publicDir: 'public',
  plugins: [react(), webosClassicScript()],
  build: {
    outDir: 'dist',
    target: 'es2015',
    modulePreload: false,
    // Keep the webOS build as a single classic script; hls.js pushes it past Vite's 500 kB default.
    chunkSizeWarningLimit: 800,
  },
})
