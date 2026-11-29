import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  const rootDir = import.meta.dirname;
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      // Serve index.template.html in Vite dev mode so root /index.html can hold the compiled main/(root) bundle
      {
        name: 'serve-template-html-in-dev',
        apply: 'serve',
        configureServer(server) {
          server.middlewares.use(async (req, res, next) => {
            const url = req.url?.split('?')[0] || '/';
            const acceptsHtml = req.headers.accept?.includes('text/html');
            if (
              req.method === 'GET' &&
              (url === '/' || url === '/index.html' || (acceptsHtml && !url.startsWith('/api/') && !path.extname(url)))
            ) {
              try {
                const tplPath = path.resolve(rootDir, 'index.template.html');
                const rawHtml = fs.readFileSync(tplPath, 'utf-8');
                const transformed = await server.transformIndexHtml(req.originalUrl || '/', rawHtml);
                res.statusCode = 200;
                res.setHeader('Content-Type', 'text/html');
                res.end(transformed);
                return;
              } catch (err) {
                next(err);
                return;
              }
            }
            next();
          });
        },
      },
      // Copies src/assets into dist/ and publishes compiled static files to repo root
      // so GitHub Pages "Deploy from a branch -> main -> /(root)" works directly.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(rootDir, 'dist');
          const builtTpl = path.join(distDir, 'index.template.html');
          const distIndex = path.join(distDir, 'index.html');
          if (fs.existsSync(builtTpl)) {
            fs.renameSync(builtTpl, distIndex);
          }

          const srcAssets = path.resolve(rootDir, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }

          // Publish compiled index.html, 404.html, .nojekyll, and assets/ to repo root
          // so GitHub Pages "Deploy from a branch -> main -> /(root)" works with zero build step.
          const rootAssets = path.resolve(rootDir, 'assets');
          const distBuiltAssets = path.join(distDir, 'assets');
          if (fs.existsSync(distIndex)) {
            fs.copyFileSync(distIndex, path.resolve(rootDir, 'index.html'));
            fs.copyFileSync(distIndex, path.resolve(rootDir, '404.html'));
            fs.writeFileSync(path.resolve(rootDir, '.nojekyll'), '');
          }
          if (fs.existsSync(distBuiltAssets)) {
            fs.rmSync(rootAssets, {recursive: true, force: true});
            fs.cpSync(distBuiltAssets, rootAssets, {
              recursive: true,
              force: true,
              filter: (src) => !src.includes(`${path.sep}aistudio`),
            });
          }
        },
      },
    ],
    build: {
      rollupOptions: {
        input: path.resolve(rootDir, 'index.template.html'),
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(rootDir, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
