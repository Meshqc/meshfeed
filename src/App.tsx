import { useCallback, useEffect, useMemo, useState } from 'react'
import { Card } from './components/Card'
import { Composer } from './components/Composer'
import { Plus, Search } from './components/Icons'
import { ProjectSheet } from './components/ProjectSheet'
import { RateLimitError, fetchRepos, getRepo, searchRepos } from './github'
import { SEED_PROJECTS, TAGS } from './seed'
import { useSocial } from './social'
import type { Project } from './types'
import { daysAgo } from './util'

type Tab = 'foryou' | 'trending' | 'fresh' | 'saved' | 'search'

const TABS: { key: Tab; label: string }[] = [
  { key: 'foryou', label: 'For you' },
  { key: 'trending', label: 'Trending' },
  { key: 'fresh', label: 'Fresh this week' },
  { key: 'saved', label: 'Saved' },
]

function mergeLive(base: Project, live?: Project): Project {
  if (!live) return base
  // keep our curated pitch, tags and homepage; take live numbers & metadata from GitHub
  return { ...live, pitch: base.pitch, tags: base.tags, homepage: base.homepage ?? live.homepage, cover: base.cover, postedBy: base.postedBy, postedAt: base.postedAt }
}

export default function App() {
  const { posts, saves } = useSocial()
  const [tab, setTab] = useState<Tab>('foryou')
  const [tag, setTag] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [submitted, setSubmitted] = useState('')
  const [seed, setSeed] = useState<Project[]>(SEED_PROJECTS)
  const [live, setLive] = useState<Project[]>([])
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [open, setOpen] = useState<Project | null>(null)
  const [composing, setComposing] = useState(false)

  // Enrich the curated feed with live stars/descriptions (2–3 requests total, cached 30 min)
  useEffect(() => {
    fetchRepos(SEED_PROJECTS.map((p) => p.id))
      .then((liveList) => {
        const byId = new Map(liveList.map((p) => [p.id.toLowerCase(), p]))
        setSeed(SEED_PROJECTS.map((p) => mergeLive(p, byId.get(p.id.toLowerCase()))))
      })
      .catch((e) => e instanceof RateLimitError && setNotice(e.message))
  }, [])

  // Live tabs
  useEffect(() => {
    let q: string | null = null
    let needsHomepage = true
    if (tab === 'trending') q = `created:>${daysAgo(45)} stars:>150`
    if (tab === 'fresh') q = `created:>${daysAgo(10)} stars:>20`
    if (tab === 'search' && submitted) {
      q = `${submitted} in:name,description,topics stars:>10`
      needsHomepage = false
    }
    if (!q) return
    let cancelled = false
    setLoading(true)
    setLive([])
    searchRepos(q, { needsHomepage })
      .then((list) => {
        if (cancelled) return
        // projects with a live product first
        setLive(needsHomepage ? list : [...list.filter((p) => p.homepage), ...list.filter((p) => !p.homepage)])
      })
      .catch((e) => !cancelled && setNotice(e instanceof RateLimitError ? e.message : 'Could not reach GitHub right now.'))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [tab, submitted])

  const feed = useMemo(() => {
    if (tab === 'saved') return Object.values(saves)
    if (tab === 'foryou') {
      const all = [...posts, ...seed.filter((s) => !posts.some((p) => p.id === s.id))]
      return tag ? all.filter((p) => p.tags?.includes(tag)) : all
    }
    return live
  }, [tab, tag, posts, seed, saves, live])

  /* ---------- deep links: #/p/owner/name ---------- */
  const known = useMemo(() => {
    const m = new Map<string, Project>()
    for (const p of [...live, ...seed, ...Object.values(saves), ...posts]) m.set(p.id.toLowerCase(), p)
    return m
  }, [live, seed, saves, posts])

  const openProject = useCallback((p: Project) => {
    setOpen(p)
    history.replaceState(null, '', `#/p/${p.id}`)
  }, [])

  const close = useCallback(() => {
    setOpen(null)
    history.replaceState(null, '', '#/')
  }, [])

  useEffect(() => {
    const fromHash = () => {
      const m = location.hash.match(/^#\/p\/([^/]+\/[^/]+)$/)
      if (!m) return
      const id = decodeURIComponent(m[1])
      const k = known.get(id.toLowerCase())
      if (k) setOpen(k)
      else getRepo(id).then(setOpen).catch(() => setNotice(`Couldn't load ${id}`))
    }
    fromHash()
    window.addEventListener('hashchange', fromHash)
    return () => window.removeEventListener('hashchange', fromHash)
    // only on first load + hash changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <>
      <header className="topbar">
        <div className="brand" onClick={() => { setTab('foryou'); setTag(null) }}>
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" />
          <span className="wordmark">mesh<b>feed</b></span>
        </div>
        <form
          className="search"
          onSubmit={(e) => {
            e.preventDefault()
            if (!query.trim()) return
            setSubmitted(query.trim())
            setTab('search')
          }}
        >
          <Search size={16} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search projects — “habit tracker”, “pdf”, “3d”…" />
        </form>
        <button className="btn primary" onClick={() => setComposing(true)}>
          <Plus size={16} /> <span className="hide-sm">Share a project</span>
        </button>
      </header>

      <nav className="tabs">
        {TABS.map((t) => (
          <button key={t.key} className={'tab' + (tab === t.key ? ' on' : '')} onClick={() => setTab(t.key)}>
            {t.label}
            {t.key === 'saved' && Object.keys(saves).length > 0 && <span className="count">{Object.keys(saves).length}</span>}
          </button>
        ))}
        {tab === 'search' && <button className="tab on">“{submitted}”</button>}
      </nav>

      {tab === 'foryou' && (
        <div className="chips">
          <button className={'chip' + (!tag ? ' on' : '')} onClick={() => setTag(null)}>All</button>
          {TAGS.map((t) => (
            <button key={t} className={'chip' + (tag === t ? ' on' : '')} onClick={() => setTag(tag === t ? null : t)}>
              {t}
            </button>
          ))}
        </div>
      )}

      {notice && (
        <div className="notice" onClick={() => setNotice(null)}>
          {notice} <span className="muted">(tap to dismiss)</span>
        </div>
      )}

      <main className="feed">
        {feed.map((p) => (
          <Card key={p.id} p={p} onOpen={openProject} />
        ))}
      </main>

      {loading && <p className="empty">Finding projects…</p>}
      {!loading && feed.length === 0 && (
        <p className="empty">
          {tab === 'saved' ? 'Nothing saved yet — tap the bookmark on a project to keep it here.' : 'No projects here yet.'}
        </p>
      )}

      {open && <ProjectSheet p={open} onClose={close} />}
      {composing && (
        <Composer
          onClose={() => setComposing(false)}
          onPosted={(p) => {
            setComposing(false)
            setTab('foryou')
            setTag(null)
            openProject(p)
          }}
        />
      )}
    </>
  )
}
