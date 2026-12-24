import { defineConfig } from 'vite'

const pages = ['pet', 'pointer', 'dashboard']

export default defineConfig({
    root: 'src',
    build: {
        outDir: '../dist/ui',
        emptyOutDir: true,
        chunkSizeWarningLimit: 700,
        rollupOptions: { input: pages.map((name) => `src/${name}/index.html`) }
    }
})
