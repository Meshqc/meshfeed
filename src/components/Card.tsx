import { useEffect, useRef, useState } from 'react'
import { avatar, getCover, ogImage, peekCover } from '../github'
import { useSocial } from '../social'
import type { Project } from '../types'
import { compact, hostOf, langColor } from '../util'
import { Chat, Heart, Star } from './Icons'

/** Cover = the project's own cover if posted with one, else first real screenshot in its README, else GitHub's card. */
function useCover(p: Project) {
  const ref = useRef<HTMLDivElement>(null)
  const initial = p.cover ?? peekCover(p.id)
  const [src, setSrc] = useState<string | null | undefined>(initial === null ? ogImage(p.id) : initial)

  useEffect(() => {
    if (src !== undefined) return
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return
        io.disconnect()
        getCover(p.id)
          .then((c) => setSrc(c ?? ogImage(p.id)))
          .catch(() => setSrc(ogImage(p.id)))
      },
      { rootMargin: '600px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [p.id, src])

  return { ref, src, fallback: () => setSrc((s) => (s === ogImage(p.id) ? s : ogImage(p.id))) }
}

export function Card({ p, onOpen }: { p: Project; onOpen: (p: Project) => void }) {
  const { likes, toggleLike, comments } = useSocial()
  const { ref, src, fallback } = useCover(p)
  const liked = !!likes[p.id]
  const nComments = comments[p.id]?.length ?? 0

  return (
    <article className="card" onClick={() => onOpen(p)}>
      <div className="card-media" ref={ref}>
        {src ? <img
            src={src}
            alt=""
            loading="lazy"
            onError={fallback}
            onLoad={(e) => (e.currentTarget.naturalWidth < 300 || e.currentTarget.naturalHeight < 180) && fallback()}
          /> : <div className="skeleton" />}
        {p.homepage && <span className="live-pill">● Live · {hostOf(p.homepage)}</span>}
      </div>
      <div className="card-body">
        <h3 className="card-title">{p.pitch || p.description || p.name}</h3>
        <div className="card-repo">
          <span className="lang-dot" style={{ background: langColor(p.language) }} />
          {p.name}
          {p.postedBy && <span className="posted-chip">posted by {p.postedBy}</span>}
        </div>
        <div className="card-meta">
          <span className="owner">
            <img src={avatar(p.owner, 40)} alt="" />
            {p.owner}
          </span>
          <span className="card-stats">
            {nComments > 0 && (
              <span className="stat">
                <Chat size={14} /> {nComments}
              </span>
            )}
            {p.stars != null && (
              <span className="stat">
                <Star size={14} /> {compact(p.stars)}
              </span>
            )}
            <button
              className={'like-btn' + (liked ? ' on' : '')}
              aria-label={liked ? 'Unlike' : 'Like'}
              onClick={(e) => {
                e.stopPropagation()
                toggleLike(p.id)
              }}
            >
              <Heart size={16} filled={liked} />
            </button>
          </span>
        </div>
      </div>
    </article>
  )
}
