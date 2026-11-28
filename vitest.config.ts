import {defineConfig} from 'vitest/config';

export default defineConfig({
  test: {
    include: ['extensions/*/tests/**/*.test.{ts,tsx}'],
    passWithNoTests: true,
    server: {
      deps: {
        // The tester imports the extension module itself. Inlining it sends
        // that import through Vite so .tsx sources get compiled.
        inline: ['@shopify/ui-extensions-tester'],
      },
    },
  },
});
