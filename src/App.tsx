import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Card } from './components/Card'
import { Composer } from './components/Composer'
import { Play, Plus, Search } from './components/Icons'
import { ProjectSheet } from './components/ProjectSheet'
import { Reels } from './components/Reels'
import { useDiscover } from './discover'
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

type SheetTab = 'about' | 'contribute' | 'comments'

const SEED_IDS = new Set(SEED_PROJECTS.map((p) => p.id.toLowerCase()))

/** Column count matching the CSS breakpoints. Cards go round-robin into fixed columns so loading more never reshuffles what's on screen. */
function useColumns() {
  const calc = () => (innerWidth <= 800 ? 2 : innerWidth <= 1150 ? 3 : innerWidth <= 1500 ? 4 : 5)
  const [n, setN] = useState(calc)
  useEffect(() => {
    const f = () => setN(calc())
    addEventListener('resize', f)
    return () => removeEventListener('resize', f)
  }, [])
  return n
}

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
  const [openTab, setOpenTab] = useState<SheetTab>('about')
  const [composing, setComposing] = useState(false)
  const [reels, setReels] = useState(false)
  const discover = useDiscover(SEED_IDS)
  const cols = useColumns()
  const sentinel = useRef<HTMLDivElement>(null)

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
      const postIds = new Set(posts.map((p) => p.id.toLowerCase()))
      const all = [...posts, ...[...seed, ...discover.items].filter((s) => !postIds.has(s.id.toLowerCase()))]
      return tag ? all.filter((p) => p.tags?.includes(tag)) : all
    }
    return live
  }, [tab, tag, posts, seed, saves, live, discover.items])

  /* ---------- endless scroll on "For you" ---------- */
  const autoLoads = useRef(0)
  useEffect(() => {
    const el = sentinel.current
    if (!el || tab !== 'foryou') return
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          autoLoads.current = 0
          discover.loadMore()
        }
      },
      { rootMargin: '1400px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [tab, discover.loadMore])

  // if a load didn't push the bottom off-screen (e.g. a narrow chip filter), keep going a few times
  useEffect(() => {
    const el = sentinel.current
    if (!el || tab !== 'foryou' || discover.loading || discover.error || discover.done) return
    if (el.getBoundingClientRect().top < innerHeight + 1400 && autoLoads.current < 4) {
      autoLoads.current++
      discover.loadMore()
    }
  }, [discover.items, discover.loading, discover.error, discover.done, tab, discover.loadMore])

  const columns = useMemo(() => {
    const out: Project[][] = Array.from({ length: cols }, () => [])
    feed.forEach((p, i) => out[i % cols].push(p))
    return out
  }, [feed, cols])

  /* ---------- deep links: #/p/owner/name ---------- */
  const known = useMemo(() => {
    const m = new Map<string, Project>()
    for (const p of [...discover.items, ...live, ...seed, ...Object.values(saves), ...posts]) m.set(p.id.toLowerCase(), p)
    return m
  }, [live, seed, saves, posts, discover.items])

  const openProject = useCallback((p: Project, t: SheetTab = 'about') => {
    setOpen(p)
    setOpenTab(t)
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
        <button className="tab reels-tab" onClick={() => setReels(true)}>
          <Play size={11} /> Reels
        </button>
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
        {columns.map((col, i) => (
          <div className="feed-col" key={i}>
            {col.map((p) => (
              <Card key={p.id} p={p} onOpen={openProject} />
            ))}
          </div>
        ))}
      </main>

      {tab === 'foryou' && (
        <div className="feed-foot" ref={sentinel}>
          {discover.loading ? (
            <span className="muted">Finding more projects…</span>
          ) : discover.error ? (
            <>
              <span className="muted">{discover.error}</span>
              <button className="btn sm" onClick={() => discover.loadMore()}>Try again</button>
            </>
          ) : discover.done ? (
            <span className="muted">You've seen everything we found. Check back tomorrow.</span>
          ) : (
            <button className="btn sm" onClick={() => discover.loadMore()}>Load more</button>
          )}
        </div>
      )}

      {loading && <p className="empty">Finding projects…</p>}
      {!loading && feed.length === 0 && (
        <p className="empty">
          {tab === 'saved' ? 'Nothing saved yet — tap the bookmark on a project to keep it here.' : 'No projects here yet.'}
        </p>
      )}

      {reels && (
        <Reels
          projects={tab === 'foryou' && feed.length ? feed : [...posts, ...seed, ...discover.items]}
          onClose={() => setReels(false)}
          onOpen={openProject}
          onNearEnd={discover.loadMore}
        />
      )}
      {open && <ProjectSheet key={open.id + openTab} p={open} onClose={close} initialTab={openTab} />}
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
