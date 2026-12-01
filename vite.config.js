import { auctionApi } from './server/auction-api.js';
import { defineConfig } from 'vite';
import { resolve } from 'path';
import { readFileSync } from 'node:fs';

export default defineConfig({
  root: '.',
  plugins: [{
    name: 'inline-theme-preference',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace('<script src="/theme.js"></script>', () =>
        '<script>' + readFileSync(resolve(__dirname, 'public/theme.js'), 'utf8') + '</script>');
    }
  }, {
    name: 'auction-api',
    configureServer(server) { server.middlewares.use(auctionApi()); },
    configurePreviewServer(server) { server.middlewares.use(auctionApi()); }
  }],
  publicDir: 'public',
  server: {
    fs: { deny: ['**/.auction-data/**', '**/.git/**', '.env', '.env.*', '*.{crt,pem}'] },
    watch: { ignored: ['**/.auction-data/**'] },
    strictPort: true,
    port: 3000,
    open: true
  },
  preview: {
    allowedHosts: true
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    minify: 'esbuild',
    rollupOptions: {
      input: {
        index: resolve(__dirname, 'index.html'),
        liveRoom: resolve(__dirname, 'live-room.html'),
        dashboard: resolve(__dirname, 'dashboard.html'),
        auctions: resolve(__dirname, 'auctions.html'),
        sellerStudio: resolve(__dirname, 'seller-studio.html'),
        admin: resolve(__dirname, 'admin.html'),
        login: resolve(__dirname, 'login.html'),
        welcome: resolve(__dirname, 'welcome.html'),
        guideAbout: resolve(__dirname, 'guide-about.html')
      }
    }
  }
});
