import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // Relative URLs so the pages resolve under chrome-extension://<id>/
  base: './',
  plugins: [react()],
  build: {
    target: 'chrome116',
    modulePreload: { polyfill: false },
    rollupOptions: {
      input: {
        popup: 'popup.html',
        arcade: 'arcade.html',
        background: 'src/background/index.ts',
      },
      output: {
        // The manifest points at a fixed service worker name; everything else is hashed.
        entryFileNames: (chunk) =>
          chunk.name === 'background' ? 'background.js' : 'assets/[name]-[hash].js',
      },
    },
  },
});
