import { defineConfig } from 'vitest/config'
import { markdownPlugin } from './build/markdown.ts'

export default defineConfig({
  base: './',
  plugins: [markdownPlugin()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'build/**/*.test.ts'],
  },
})
