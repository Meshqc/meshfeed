import { useEffect, useState } from 'react'
import { RateLimitError, getReadme, getRepo, ogImage, parseRepoRef, pickCover, readmeImages, siteShot } from '../github'
import { TAGS } from '../seed'
import { useSocial } from '../social'
import type { Project } from '../types'
import { Close } from './Icons'

/** "Post" a project: paste a repo, we pull everything we can, you write the human pitch. */
export function Composer({ onClose, onPosted }: { onClose: () => void; onPosted: (p: Project) => void }) {
  const { addPost } = useSocial()
  const [ref, setRef] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [draft, setDraft] = useState<Project | null>(null)
  const [covers, setCovers] = useState<string[]>([])
  const [cover, setCover] = useState<string>('')
  const [pitch, setPitch] = useState('')
  const [homepage, setHomepage] = useState('')
  const [tags, setTags] = useState<string[]>([])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  async function lookup(e: React.FormEvent) {
    e.preventDefault()
    const id = parseRepoRef(ref)
    if (!id) return setError('Paste a GitHub link like github.com/owner/repo')
    setError(null)
    setLoading(true)
    try {
      const p = await getRepo(id)
      const md = await getReadme(p.id)
      const imgs = md ? readmeImages(md, p.id).slice(0, 8) : []
      const options = [...imgs, ...(p.homepage ? [siteShot(p.homepage)] : []), ogImage(p.id)]
      setDraft(p)
      setCovers(options)
      setCover((md && pickCover(imgs)) || options[0])
      setPitch(p.description)
      setHomepage(p.homepage ?? '')
    } catch (err) {
      setError(err instanceof RateLimitError ? err.message : `Couldn't find ${id} on GitHub (is it public?)`)
    } finally {
      setLoading(false)
    }
  }

  function post() {
    if (!draft) return
    const p: Project = {
      ...draft,
      pitch: pitch.trim() || draft.description,
      homepage: homepage.trim() || undefined,
      tags,
      cover,
      postedBy: 'you',
      postedAt: new Date().toISOString(),
    }
    addPost(p)
    onPosted(p)
  }

  return (
    <div className="overlay" onClick={onClose}>
      <div className="composer" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Share a project">
        <div className="composer-head">
          <h2>Share a project</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <Close />
          </button>
        </div>

        <form className="repo-input" onSubmit={lookup}>
          <input autoFocus value={ref} onChange={(e) => setRef(e.target.value)} placeholder="github.com/you/your-project" />
          <button className="btn" disabled={loading || !ref.trim()}>{loading ? 'Fetching…' : draft ? 'Refetch' : 'Fetch'}</button>
        </form>
        {error && <p className="error">{error}</p>}
        {!draft && !error && (
          <p className="muted small">We'll pull the description, live site, screenshots from the README and stats. You just write the part people actually read: what it does.</p>
        )}

        {draft && (
          <div className="composer-body">
            <label>Cover</label>
            <div className="cover-picker">
              {covers.map((c) => (
                <button key={c} className={'cover-opt' + (c === cover ? ' on' : '')} onClick={() => setCover(c)}>
                  <img src={c} alt="" />
                </button>
              ))}
            </div>

            <label htmlFor="pitch">What does it do? <span className="muted">(one or two sentences, for humans)</span></label>
            <textarea id="pitch" rows={3} value={pitch} onChange={(e) => setPitch(e.target.value)} maxLength={180} />
            <div className="muted small right">{pitch.length}/180</div>

            <label htmlFor="home">Live product / demo URL</label>
            <input id="home" value={homepage} onChange={(e) => setHomepage(e.target.value)} placeholder="https://…" />

            <label>Tags</label>
            <div className="chips tight">
              {TAGS.map((t) => (
                <button
                  key={t}
                  type="button"
                  className={'chip' + (tags.includes(t) ? ' on' : '')}
                  onClick={() => setTags(tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t])}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="composer-foot">
              <span className="muted small">Posting to your local feed (prototype — no account yet)</span>
              <button className="btn primary" onClick={post}>Post</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
