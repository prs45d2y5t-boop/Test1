import { defineConfig } from 'vite';

export default defineConfig(async ({ mode }) => {
  const plugins = [];
  if (mode === 'single') {
    const mod = await import('vite-plugin-singlefile');
    const factory = mod.viteSingleFile ?? mod.default;
    plugins.push(factory());
  }
  return {
    base: './',
    plugins,
    build: {
      outDir: mode === 'single' ? 'dist-single' : 'dist',
      emptyOutDir: true,
      assetsInlineLimit: 100000000,
      chunkSizeWarningLimit: 6000,
      cssCodeSplit: false,
      target: 'es2022',
    },
  };
});
