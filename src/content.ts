// Typed access to the compiled content in content/ (see build/markdown.ts).
// Folder names are `NN-name`: NN sets the order in the sequence, name is the slug / key.

interface MdModule { attributes: Record<string, unknown>; html: string }

export interface WorkContent {
  slug: string; order: number; title: string; year: string
  before: string; after: string
  beforeImage: string; beforeAlt: string; afterImage: string; afterAlt: string
  introVideo: string; introAlt: string; firstFrame: string
  processHtml: string
}
export interface WorldContent { key: string; order: number; hint: string; media: Record<string, string> }
export interface Sequence { works: WorkContent[]; worlds: WorldContent[] }

const workFiles = import.meta.glob<MdModule>('/content/works/*/work.md', { eager: true })
const processFiles = import.meta.glob<MdModule>('/content/works/*/process.md', { eager: true })
const worldFiles = import.meta.glob<MdModule>('/content/worlds/*/world.md', { eager: true })

function folderOf(path: string): { order: number; name: string; dir: string } {
  const dir = path.split('/').slice(0, -1).join('/')
  const m = /\/(\d+)-([^/]+)$/.exec(dir)
  if (!m) throw new Error(`content folder must be named NN-name: ${dir}`)
  return { order: Number(m[1]), name: m[2], dir }
}

function str(attrs: Record<string, unknown>, key: string, where: string): string {
  const v = attrs[key]
  if (v === undefined || v === null || v === '') throw new Error(`${where}: missing "${key}" in front matter`)
  return String(v)
}

export function loadSequence(): Sequence {
  const works: WorkContent[] = Object.entries(workFiles).map(([path, mod]) => {
    const f = folderOf(path), a = mod.attributes
    return {
      slug: f.name, order: f.order,
      title: str(a, 'title', path), year: str(a, 'year', path),
      before: str(a, 'before', path), after: str(a, 'after', path),
      beforeImage: str(a, 'beforeImage', path), beforeAlt: str(a, 'beforeAlt', path),
      afterImage: str(a, 'afterImage', path), afterAlt: str(a, 'afterAlt', path),
      introVideo: str(a, 'introVideo', path), introAlt: str(a, 'introAlt', path),
      firstFrame: str(a, 'firstFrame', path),
      processHtml: processFiles[`${f.dir}/process.md`]?.html ?? '',
    }
  })
  const worlds: WorldContent[] = Object.entries(worldFiles).map(([path, mod]) => {
    const f = folderOf(path), a = mod.attributes
    const media: Record<string, string> = {}
    for (const [k, v] of Object.entries(a)) if (k !== 'hint' && typeof v === 'string') media[k] = v
    return { key: f.name, order: f.order, hint: str(a, 'hint', path), media }
  })
  works.sort((x, y) => x.order - y.order)
  worlds.sort((x, y) => x.order - y.order)
  return { works, worlds }
}
