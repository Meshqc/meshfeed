import { useCallback, useRef, useState } from 'react'
import { RateLimitError, inferTags, looksLikeProduct, searchRepos } from './github'
import type { Project } from './types'
import { daysAgo } from './util'

/**
 * Endless "For you" stream. Round-robins through several GitHub searches
 * (big + popular, rising, new, a few topics) one page at a time, keeping
 * only repos that have a live product. Each page = 1 search request (100 repos).
 */
const STREAMS = [
  () => `stars:>4000 pushed:>${daysAgo(60)} archived:false`,
  () => `stars:700..4000 pushed:>${daysAgo(30)} archived:false`,
  () => `created:>${daysAgo(365)} stars:>300 archived:false`,
  () => `topic:self-hosted stars:>300 archived:false`,
  () => `topic:ai stars:>300 pushed:>${daysAgo(60)} archived:false`,
  () => `topic:nextjs stars:>300 pushed:>${daysAgo(90)} archived:false`,
  () => `topic:game stars:>200 archived:false`,
  () => `topic:macos stars:>300 archived:false`,
  () => `topic:design stars:>200 archived:false`,
  () => `topic:productivity stars:>200 archived:false`,
]
const MAX_PAGE = 10 // GitHub search returns at most 1000 results per query

export function useDiscover(exclude: Set<string>) {
  const [items, setItems] = useState<Project[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const step = useRef(0)
  const busy = useRef(false)
  const seen = useRef(new Set<string>())

  const done = step.current >= STREAMS.length * MAX_PAGE

  const loadMore = useCallback(async () => {
    if (busy.current || step.current >= STREAMS.length * MAX_PAGE) return
    busy.current = true
    setLoading(true)
    setError(null)
    try {
      const k = step.current
      const q = STREAMS[k % STREAMS.length]()
      const page = Math.floor(k / STREAMS.length) + 1
      const list = await searchRepos(q, { perPage: 100, page })
      step.current++
      const fresh: Project[] = []
      for (const p of list) {
        const key = p.id.toLowerCase()
        if (seen.current.has(key) || exclude.has(key) || !looksLikeProduct(p)) continue
        seen.current.add(key)
        fresh.push({ ...p, tags: inferTags(p) })
      }
      setItems((prev) => [...prev, ...fresh])
    } catch (e) {
      setError(
        e instanceof RateLimitError
          ? 'GitHub needs a short breather (rate limit). More projects in about a minute.'
          : 'Could not reach GitHub right now.',
      )
    } finally {
      busy.current = false
      setLoading(false)
    }
  }, [exclude])

  return { items, loadMore, loading, error, done }
}
