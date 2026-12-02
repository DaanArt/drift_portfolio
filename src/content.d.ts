// Markdown files under content/ are compiled by build/markdown.ts.
declare module '*.md' {
  export const attributes: Record<string, unknown>
  export const html: string
}
