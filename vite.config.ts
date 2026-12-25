
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';

const configDir = path.dirname(fileURLToPath(import.meta.url));

function resolveBasePath(): string {
  if (process.env.VERCEL || !process.env.GITHUB_ACTIONS) {
    return '/';
  }
  const repoName = process.env.GITHUB_REPOSITORY?.split('/')[1];
  if (!repoName || repoName.toLowerCase().endsWith('.github.io')) {
    return '/';
  }
  return `/${repoName}/`;
}

export default defineConfig(() => {
  return {
    base: resolveBasePath(),

    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) return;

          const distDir = path.resolve(configDir, 'dist');
          const srcAssets = path.resolve(configDir, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');

          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {
              recursive: true,
              force: true
            });
          }
        },
      },
    ],

    resolve: {
      alias: {
        '@': path.resolve(configDir, '.'),
      },
    },

    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
