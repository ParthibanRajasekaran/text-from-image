import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { execSync } from 'child_process';
import { readFileSync } from 'fs';
import { visualizer } from 'rollup-plugin-visualizer';

// Get git commit SHA for version display
function getCommitSHA() {
  try {
    return execSync('git rev-parse --short HEAD', { encoding: 'utf-8' }).trim();
  } catch {
    return 'unknown';
  }
}

// The published package version, shown on pages through src/version.ts.
const rendercheckVersion: string = JSON.parse(readFileSync(path.resolve(__dirname, 'packages/rendercheck/package.json'), 'utf-8')).version;

export default defineConfig(({ mode }) => {
    const commitSHA = getCommitSHA();
    const isAnalyze = process.env.ANALYZE === 'true';
    
    return {
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      // Configure workers for code splitting
      worker: {
        format: 'es', // Use ES modules for workers in code-splitting builds
      },
        test: {
          environment: 'jsdom',
          setupFiles: 'src/test/setupTests.ts',
          globals: true,
          include: [
            // Core unit & integration tests
            'src/**/*.spec.ts',
            'src/**/*.spec.tsx',
            'components/**/*.spec.tsx',
            // Accessibility tests
            'src/**/*.a11y.spec.tsx',
            // Spec-driven tests
            'src/**/*.spec.json',
          ],
        },
      plugins: [
        react(),
        // Bundle analyzer - generates stats.html when ANALYZE=true
        isAnalyze && visualizer({
          open: true,
          filename: 'stats.html',
          gzipSize: true,
          brotliSize: true,
        }),
      ].filter(Boolean),
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      },
      define: {
        __RENDERCHECK_VERSION__: JSON.stringify(rendercheckVersion),
        // Production builds always use the real origin, so a wrong VITE_SITE_URL in a dashboard
        // can never point canonicals or og:url at another host. Tests keep stubbing the env.
        ...(mode === 'production'
          ? { 'import.meta.env.VITE_SITE_URL': JSON.stringify('https://getrendercheck.com') }
          : {}),
        // Inject commit SHA as environment variable
        'import.meta.env.VITE_COMMIT': JSON.stringify(commitSHA),
        'import.meta.env.VITE_BUILD_TIME': JSON.stringify(new Date().toISOString()),
      },
      build: {
        // Never inline fonts as data: URIs. The CSP is font-src 'self', so they must be real files.
        assetsInlineLimit: (file) => (/\.woff2?$/.test(file) ? false : undefined),
        // Disable Vite's built-in compression reporting (we use check-budgets.mjs instead)
        reportCompressedSize: false,
        // Conservative chunk size warning limit (600–800k range)
        chunkSizeWarningLimit: 900, // Increased to accommodate split OCR vendors
        rollupOptions: {
          output: {
            // Manual chunk splitting for better caching and lazy loading
            manualChunks: (id) => {
              // React vendor chunk - core framework (loaded on every page)
              if (id.includes('node_modules/react') || 
                  id.includes('node_modules/react-dom') ||
                  id.includes('node_modules/react-router-dom')) {
                return 'react-vendor';
              }
              
              // Split heavy OCR dependencies into separate lazy-loaded chunks
              // Each chunk loads only when user performs OCR on tool pages
              if (id.includes('node_modules/tesseract.js')) {
                return 'tesseract-vendor';
              }
              
              // Editor & UI vendor chunk - framer-motion for animations
              if (id.includes('node_modules/framer-motion')) {
                return 'motion-vendor';
              }
              
              // Other vendor dependencies in shared chunk
              if (id.includes('node_modules')) {
                return 'vendor';
              }
              
              // Default: let Rollup decide for app code
            },
          },
        },
      },
    };
});
