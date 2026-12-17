import { useEffect, useMemo, useRef, useState } from 'react'
import { avatar, getReadme, ogImage, readmeImages, siteShot } from '../github'
import { useSocial } from '../social'
import type { Project } from '../types'
import { compact, hostOf } from '../util'
import { Bookmark, Chat, Close, External, Heart, Image, Play, Share, Star } from './Icons'

const SLIDE_MS = 3800

/**
 * Full-screen, swipe-up project reels. Each reel plays the project's README
 * screenshots/GIFs and a screenshot of its live site like a story, and
 * "Try it live" swaps in the real website.
 */
export function Reels({
  projects,
  onClose,
  onOpen,
  onNearEnd,
}: {
  projects: Project[]
  onClose: () => void
  onOpen: (p: Project, tab?: 'about' | 'contribute' | 'comments') => void
  onNearEnd: () => void
}) {
  const scroller = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(0)
  const [hint, setHint] = useState(true)

  // which reel is on screen
  useEffect(() => {
    const root = scroller.current
    if (!root) return
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.i))
        }
      },
      { root, threshold: 0.6 },
    )
    root.querySelectorAll('.reel').forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [projects.length])

  useEffect(() => {
    if (active > 0) setHint(false)
    if (active >= projects.length - 4) onNearEnd()
  }, [active, projects.length, onNearEnd])

  // keyboard: ↑/↓ or j/k to move, Esc to close
  useEffect(() => {
    const go = (d: number) => scroller.current?.scrollBy({ top: d * scroller.current.clientHeight, behavior: 'smooth' })
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('.sheet')) return // project page open on top
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowDown' || e.key === 'j') (e.preventDefault(), go(1))
      if (e.key === 'ArrowUp' || e.key === 'k') (e.preventDefault(), go(-1))
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose])

  return (
    <div className="reels">
      <div className="reels-top">
        <span className="reels-title">
          <Play size={12} /> Reels
        </span>
        <button className="icon-btn light" onClick={onClose} aria-label="Close reels">
          <Close />
        </button>
      </div>
      <div className="reels-scroller" ref={scroller}>
        {projects.map((p, i) => (
          <section className="reel" data-i={i} key={p.id}>
            {Math.abs(i - active) <= 1 ? (
              <Reel p={p} active={i === active} onOpen={onOpen} />
            ) : (
              <div className="reel-frame placeholder" />
            )}
          </section>
        ))}
      </div>
      {hint && projects.length > 1 && <div className="swipe-hint">Swipe up or press ↓ for the next project</div>}
    </div>
  )
}

function Reel({ p, active, onOpen }: { p: Project; active: boolean; onOpen: (p: Project, tab?: 'about' | 'contribute' | 'comments') => void }) {
  const social = useSocial()
  const [readme, setReadme] = useState<string | null>(null)
  const [slide, setSlide] = useState(0)
  const [live, setLive] = useState(false)
  const [paused, setPaused] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    getReadme(p.id).then(setReadme).catch(() => {})
  }, [p.id])

  // leaving a reel resets it
  useEffect(() => {
    if (!active) {
      setLive(false)
      setSlide(0)
    }
  }, [active])

  const slides = useMemo(() => {
    const out: string[] = []
    if (p.cover) out.push(p.cover)
    if (readme) for (const s of readmeImages(readme, p.id).slice(0, 6)) if (!out.includes(s)) out.push(s)
    if (p.homepage) out.push(siteShot(p.homepage))
    if (out.length === 0) out.push(ogImage(p.id))
    return out
  }, [p, readme])

  // story-style autoplay
  useEffect(() => {
    if (!active || live || paused || slides.length < 2) return
    const t = setTimeout(() => setSlide((s) => (s + 1) % slides.length), SLIDE_MS)
    return () => clearTimeout(t)
  }, [active, live, paused, slide, slides.length])

  const cur = slides[Math.min(slide, slides.length - 1)]
  const liked = !!social.likes[p.id]
  const saved = !!social.saves[p.id]
  const nComments = social.comments[p.id]?.length ?? 0

  return (
    <div className={'reel-frame' + (live ? ' is-live' : '')}>
      {live && p.homepage ? (
        <iframe className="reel-live" src={p.homepage} title={`${p.name} live`} sandbox="allow-scripts allow-same-origin allow-forms allow-popups" />
      ) : (
        <div
          className="reel-media"
          onPointerDown={() => setPaused(true)}
          onPointerUp={() => setPaused(false)}
          onPointerLeave={() => setPaused(false)}
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            const back = e.clientX - r.left < r.width / 3
            setSlide((s) => (back ? Math.max(0, s - 1) : (s + 1) % slides.length))
          }}
        >
          <img className="reel-bg" src={cur} alt="" aria-hidden />
          <img className={'reel-img' + (active ? ' kb' : '')} key={cur} src={cur} alt={`${p.name} screenshot`} />
        </div>
      )}

      {!live && slides.length > 1 && (
        <div className="reel-bars">
          {slides.map((s, i) => (
            <span key={s} className={i < slide ? 'done' : i === slide ? 'now' : ''}>
              <i
                key={`${slide}-${active}`}
                style={{ animationDuration: `${SLIDE_MS}ms`, animationPlayState: active && !paused ? 'running' : 'paused' }}
              />
            </span>
          ))}
        </div>
      )}

      <div className="reel-shade" />

      <div className="reel-info">
        <button className="reel-owner" onClick={() => onOpen(p)}>
          <img src={avatar(p.owner, 64)} alt="" />
          <span>
            <strong>{p.owner}</strong>/{p.name}
          </span>
          {p.stars != null && (
            <span className="reel-stars">
              <Star size={12} /> {compact(p.stars)}
            </span>
          )}
        </button>
        <p className="reel-pitch" onClick={() => onOpen(p)}>{p.pitch || p.description}</p>
        <div className="reel-ctas">
          {p.homepage && (
            <button className="reel-cta primary" onClick={() => setLive(!live)}>
              {live ? (
                <>
                  <Image size={14} /> Screens
                </>
              ) : (
                <>
                  <Play size={12} /> Try it live
                </>
              )}
            </button>
          )}
          {p.homepage && (
            <a className="reel-cta" href={p.homepage} target="_blank" rel="noopener noreferrer">
              {hostOf(p.homepage)} <External size={13} />
            </a>
          )}
        </div>
      </div>

      <div className="reel-rail">
        <button className={liked ? 'on like' : ''} onClick={() => social.toggleLike(p.id)} aria-label="Like">
          <Heart size={26} filled={liked} />
          <span>{liked ? 'Liked' : 'Like'}</span>
        </button>
        <button onClick={() => onOpen(p, 'comments')} aria-label="Comments">
          <Chat size={26} />
          <span>{nComments || 'Say'}</span>
        </button>
        <button className={saved ? 'on save' : ''} onClick={() => social.toggleSave(p)} aria-label="Save">
          <Bookmark size={26} filled={saved} />
          <span>{saved ? 'Saved' : 'Save'}</span>
        </button>
        <button
          onClick={() => {
            const url = `${location.origin}${location.pathname}#/p/${p.id}`
            navigator.clipboard?.writeText(url)
            setCopied(true)
            setTimeout(() => setCopied(false), 1500)
          }}
          aria-label="Share"
        >
          <Share size={26} />
          <span>{copied ? 'Copied' : 'Share'}</span>
        </button>
        <a href={`https://github.com/${p.id}`} target="_blank" rel="noopener noreferrer" aria-label="View code">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
            <path d="M12 .5a11.5 11.5 0 0 0-3.6 22.4c.6.1.8-.3.8-.6v-2c-3.2.7-3.9-1.5-3.9-1.5-.5-1.3-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.7-1.6-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.3 1.2a11.4 11.4 0 0 1 6 0C17.4 4.8 18.4 5.1 18.4 5.1c.6 1.6.2 2.8.1 3.1.8.8 1.2 1.8 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.2v3.2c0 .3.2.7.8.6A11.5 11.5 0 0 0 12 .5z" />
          </svg>
          <span>Code</span>
        </a>
      </div>
    </div>
  )
}
