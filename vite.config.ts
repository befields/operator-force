import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { hasGlb } from './scripts/glb-flag.mjs';
import pkg from './package.json' with { type: 'json' };

// Optional embedded GLB models: the loader is only bundled when at least one exists.
const HAS_GLB = hasGlb;

/**
 * Three.js creates elements with createElementNS(<XHTML namespace URI>, name).
 * In an HTML document that is equivalent to document.createElement(name), so we
 * rewrite the call. This keeps the built file free of any URL-scheme string
 * (hard constraint 8). The pattern is assembled so this file has none either.
 */
function noXhtmlNamespace(): Plugin {
  const call = /document\.createElementNS\(\s*(['"`])[a-z]+:\/\/www\.w3\.org\/1999\/xhtml\1\s*,\s*([A-Za-z_$][\w$]*)\s*\)/g;
  return {
    name: 'of-no-xhtml-namespace',
    enforce: 'pre',
    transform(code, id) {
      if (!id.includes('/node_modules/three/')) return null;
      if (!call.test(code)) return null;
      call.lastIndex = 0;
      return { code: code.replace(call, 'document.createElement($2)'), map: null };
    },
  };
}

// Single offline HTML file: every asset (JS, CSS, fonts, logo) is inlined.
export default defineConfig({
  base: './',
  define: { __OF_HAS_GLB__: JSON.stringify(HAS_GLB), __OF_VERSION__: JSON.stringify(pkg.version) },
  assetsInclude: ['**/*.glb'],
  plugins: [noXhtmlNamespace(), viteSingleFile({ removeViteModuleLoader: true })],
  build: {
    target: 'es2022',
    outDir: 'dist',
    emptyOutDir: false, // dist/ holds both editions; each build writes only dist/index.html
    assetsInlineLimit: 100_000_000,
    cssCodeSplit: false,
    modulePreload: { polyfill: false },
    sourcemap: false,
    reportCompressedSize: false,
    chunkSizeWarningLimit: 4000,
  },
});
