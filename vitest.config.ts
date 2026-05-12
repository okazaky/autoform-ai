import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    globals: true,
    include: ['tests/**/*.test.ts'],
    projects: [
      {
        test: {
          name: 'node',
          environment: 'node',
          include: [
            'tests/unit/crypto.test.ts',
            'tests/unit/profile.test.ts',
            'tests/unit/rule-engine.test.ts',
            'tests/unit/profile-resolver.test.ts',
            'tests/unit/cache-manager.test.ts',
            'tests/unit/claude-api.test.ts',
            'tests/unit/mapping-service.test.ts',
            'tests/unit/message-handler.test.ts',
          ],
        },
      },
      {
        test: {
          name: 'jsdom',
          environment: 'jsdom',
          include: [
            'tests/unit/form-detector.test.ts',
            'tests/unit/form-analyzer.test.ts',
            'tests/unit/form-filler.test.ts',
            'tests/unit/mutation-observer.test.ts',
          ],
        },
      },
    ],
    coverage: {
      provider: 'v8',
      include: [
        'src/background/**/*.ts',
        'src/types/**/*.ts',
        'src/content/**/*.ts',
      ],
      exclude: [
        'src/background/index.ts',
        'src/content/index.ts',
        'src/content/overlay/**',
      ],
    },
  },
})
