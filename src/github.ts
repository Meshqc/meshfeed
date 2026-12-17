import type { Issue, Project } from './types'

/* ---------- small localStorage cache (keeps us under GitHub's anonymous rate limits) ---------- */

function readCache<T>(key: string, ttlMs: number): T | undefined {
  try {
    const raw = localStorage.getItem('rf:' + key)
    if (!raw) return undefined
    const { t, v } = JSON.parse(raw)
    if (Date.now() - t > ttlMs) return undefined
    return v as T
  } catch {
    return undefined
  }
}

function writeCache(key: string, v: unknown) {
  try {
    localStorage.setItem('rf:' + key, JSON.stringify({ t: Date.now(), v }))
  } catch {
    /* storage full: ignore */
  }
}

/* ---------- GitHub REST ---------- */

export class RateLimitError extends Error {}

async function gh<T>(path: string): Promise<T> {
  const res = await fetch(`https://api.github.com${path}`, {
    headers: { Accept: 'application/vnd.github+json' },
  })
  if (res.status === 403 || res.status === 429) {
    throw new RateLimitError('GitHub rate limit reached for now — showing cached and curated projects.')
  }
  if (!res.ok) throw new Error(`GitHub returned ${res.status}`)
  return res.json() as Promise<T>
}

export function normalizeHomepage(h?: string | null): string | undefined {
  if (!h) return undefined
  h = h.trim()
  if (!h) return undefined
  if (!/^https?:\/\//i.test(h)) h = 'https://' + h
  // a social profile or the repo itself isn't "the product"
  if (/^https?:\/\/(www\.)?(x\.com|twitter\.com|github\.com|discord\.(gg|com)|youtube\.com|youtu\.be|linkedin\.com|t\.me|reddit\.com)(\/|$)/i.test(h)) return undefined
  return h
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function fromApi(r: any): Project {
  return {
    id: r.full_name,
    owner: r.owner.login,
    name: r.name,
    description: r.description ?? '',
    homepage: normalizeHomepage(r.homepage),
    stars: r.stargazers_count,
    forks: r.forks_count,
    openIssues: r.open_issues_count,
    language: r.language ?? undefined,
    license: r.license?.spdx_id && r.license.spdx_id !== 'NOASSERTION' ? r.license.spdx_id : undefined,
    topics: r.topics ?? [],
    pushedAt: r.pushed_at,
  }
}

export async function searchRepos(q: string, opts: { needsHomepage?: boolean; perPage?: number; page?: number } = {}) {
  const key = `search:${q}:${opts.perPage ?? 60}:${opts.page ?? 1}`
  let list = readCache<Project[]>(key, 30 * 60_000)
  if (!list) {
    const data = await gh<{ items: unknown[] }>(
      `/search/repositories?q=${encodeURIComponent(q)}&sort=stars&order=desc&per_page=${opts.perPage ?? 60}&page=${opts.page ?? 1}`,
    )
    list = data.items.map(fromApi)
    writeCache(key, list)
  }
  return opts.needsHomepage ? list.filter((p) => p.homepage) : list
}

/** Look up many repos with few requests by OR-ing `repo:` qualifiers in a search. */
export async function fetchRepos(ids: string[]): Promise<Project[]> {
  const chunks: string[][] = []
  for (let i = 0; i < ids.length; i += 10) chunks.push(ids.slice(i, i + 10))
  const results = await Promise.all(
    chunks.map((c) => searchRepos(c.map((id) => `repo:${id}`).join(' '), { perPage: 20 })),
  )
  return results.flat()
}

export async function getRepo(id: string): Promise<Project> {
  const key = 'repo:' + id.toLowerCase()
  const hit = readCache<Project>(key, 60 * 60_000)
  if (hit) return hit
  const p = fromApi(await gh(`/repos/${id}`))
  writeCache(key, p)
  return p
}

export async function goodFirstIssues(id: string): Promise<Issue[]> {
  const key = 'gfi:' + id
  const hit = readCache<Issue[]>(key, 15 * 60_000)
  if (hit) return hit
  const labels = ['good first issue', 'help wanted']
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const lists = await Promise.all(labels.map((l) => gh<any[]>(`/repos/${id}/issues?state=open&per_page=8&labels=${encodeURIComponent(l)}`)))
  const seen = new Set<number>()
  const out: Issue[] = []
  for (const it of lists.flat()) {
    if (it.pull_request || seen.has(it.number)) continue
    seen.add(it.number)
    out.push({
      number: it.number,
      title: it.title,
      url: it.html_url,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      labels: (it.labels ?? []).map((l: any) => (typeof l === 'string' ? l : l.name)),
      comments: it.comments,
      createdAt: it.created_at,
    })
  }
  writeCache(key, out)
  return out
}

/* ---------- README: the "what does it look like" source ---------- */

const readmeMem = new Map<string, Promise<string | null>>()

export function getReadme(id: string): Promise<string | null> {
  if (!readmeMem.has(id)) {
    readmeMem.set(
      id,
      (async () => {
        for (const f of ['README.md', 'readme.md', 'Readme.md', 'README.MD', 'README']) {
          try {
            const r = await fetch(`https://raw.githubusercontent.com/${id}/HEAD/${f}`)
            if (r.ok) return await r.text()
          } catch {
            /* try next */
          }
        }
        return null
      })(),
    )
  }
  return readmeMem.get(id)!
}

export function resolveUrl(u: string, id: string, kind: 'raw' | 'blob'): string {
  u = u.trim()
  if (u.startsWith('#') || /^(mailto|data):/i.test(u)) return u
  if (/^(https?:)?\/\//i.test(u)) {
    let abs = u.startsWith('//') ? 'https:' + u : u
    if (kind === 'raw') {
      abs = abs.replace(/^https:\/\/github\.com\/([^/]+\/[^/]+)\/(?:blob|raw)\/(.+?)(\?raw=true)?$/, 'https://raw.githubusercontent.com/$1/$2')
    }
    return abs
  }
  const path = u.replace(/^\.?\//, '')
  return kind === 'raw'
    ? `https://raw.githubusercontent.com/${id}/HEAD/${path}`
    : `https://github.com/${id}/blob/HEAD/${path}`
}

const NOT_A_SCREENSHOT =
  /shields\.io|badge|badgen|\/workflows\/|travis-ci|codecov|coveralls|circleci|opencollective|sponsor|discord|twitter\.com|star-history|contrib\.rocks|readme-stats|vercel\.com\/button|deploy|producthunt|trendshift|repobeats|\.svg(\?|#|$)|emoji|gitpod|codespaces|howtostar|star-?us|give.?a.?star|stargazers|follow/i

/** All images in a README that look like real screenshots/demos (badges and logos filtered out). */
export function readmeImages(md: string, id: string): string[] {
  const re = /!\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)|<img[^>]+src=["']([^"']+)["']/gi
  const out: string[] = []
  for (const m of md.matchAll(re)) {
    const u = m[1] || m[2]
    if (!u) continue
    const abs = resolveUrl(u, id, 'raw')
    if (NOT_A_SCREENSHOT.test(abs) || out.includes(abs)) continue
    out.push(abs)
  }
  return out
}

export function pickCover(imgs: string[]): string | null {
  return (
    imgs.find((u) => /screenshot|screen|demo|preview|hero|banner|showcase|\.gif/i.test(u)) ??
    imgs.find((u) => !/logo|icon|avatar|favicon/i.test(u)) ??
    null
  )
}

/** Cached cover lookup: undefined = not known yet, null = README has no usable image. */
export function peekCover(id: string): string | null | undefined {
  return readCache<string | null>('cover:' + id, 7 * 86_400_000)
}

export async function getCover(id: string): Promise<string | null> {
  const hit = peekCover(id)
  if (hit !== undefined) return hit
  const md = await getReadme(id)
  const c = md ? pickCover(readmeImages(md, id)) : null
  writeCache('cover:' + id, c)
  return c
}

/* ---------- image helpers (no API quota used) ---------- */

export const ogImage = (id: string) => `https://opengraph.githubassets.com/1/${id}`
export const avatar = (owner: string, size = 64) => `https://github.com/${owner}.png?size=${size}`
/** Screenshot of the live website, so you can see the product without leaving the feed. */
export const siteShot = (url: string) => `https://s.wordpress.com/mshots/v1/${encodeURIComponent(url)}?w=1200&h=800`

export function parseRepoRef(input: string): string | null {
  const s = input.trim().replace(/\.git$/, '').replace(/\/$/, '')
  const m = s.match(/(?:github\.com\/)?([A-Za-z0-9-_.]+)\/([A-Za-z0-9-_.]+)$/)
  return m ? `${m[1]}/${m[2]}` : null
}

/* ---------- discovery: endless feed of real products ---------- */

const NOT_A_PRODUCT = /awesome|interview|roadmap|cheat-?sheet|tutorial|course|\bbooks?\b|leetcode|algorithms|public-apis|system-design|resources|curated|learn|guide|docs$|examples?$|dotfiles|homework|papers/i

/** Repos that are a thing you can use/see (have a live site), not lists, courses or docs. */
export function looksLikeProduct(p: Project): boolean {
  if (!p.homepage) return false
  if (NOT_A_PRODUCT.test(p.name) || NOT_A_PRODUCT.test(p.description.slice(0, 80))) return false
  return !p.topics.some((t) => /awesome|interview|tutorial|education|roadmap|books|course/.test(t))
}

const TAG_RULES: [string, RegExp][] = [
  ['AI', /\b(ai|llm|gpt|ml|machine-learning|deep-learning|openai|chatbot|agents?|rag|diffusion|whisper|ollama|claude)\b/],
  ['Design', /\b(design|ui|ux|figma|css|tailwind|components?|icons?|animation|canvas|drawing|svg|fonts?)\b/],
  ['Dev tools', /\b(cli|developer-tools|devtools|terminal|editor|ide|vscode|testing|debugging|git|api-client|devops|docker|kubernetes)\b/],
  ['Productivity', /\b(productivity|notes?|note-taking|markdown|calendar|todo|tasks?|kanban|knowledge|pkm|crm|automation|workflow)\b/],
  ['Self-hosted', /\b(self-hosted|selfhosted|homelab|privacy|open-source-alternative|alternative)\b/],
  ['Backend', /\b(backend|database|api|server|serverless|postgres|sql|auth|baas|graphql|realtime)\b/],
  ['Media', /\b(video|music|audio|photos?|images?|media|streaming|podcast|player|camera|3d|games?|game-engine)\b/],
]

export function inferTags(p: Project): string[] {
  const hay = [...p.topics, p.description.toLowerCase()].join(' ')
  return TAG_RULES.filter(([, re]) => re.test(hay)).map(([t]) => t)
}
