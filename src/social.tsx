import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Comment, Project } from './types'

/**
 * Likes, saves, comments and posts. Stored in localStorage for the prototype —
 * this is the piece that becomes a real backend (accounts + shared feed) later.
 */
type SocialState = {
  likes: Record<string, true>
  saves: Record<string, Project>
  comments: Record<string, Comment[]>
  posts: Project[]
}

type Social = SocialState & {
  toggleLike: (id: string) => void
  toggleSave: (p: Project) => void
  addComment: (id: string, text: string) => void
  addPost: (p: Project) => void
  removePost: (id: string) => void
}

const KEY = 'rf:social:v1'
const empty: SocialState = { likes: {}, saves: {}, comments: {}, posts: [] }

const Ctx = createContext<Social | null>(null)

export function SocialProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<SocialState>(() => {
    try {
      return { ...empty, ...JSON.parse(localStorage.getItem(KEY) || '{}') }
    } catch {
      return empty
    }
  })

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(s))
  }, [s])

  const value: Social = {
    ...s,
    toggleLike: (id) =>
      setS((p) => {
        const likes = { ...p.likes }
        if (likes[id]) delete likes[id]
        else likes[id] = true
        return { ...p, likes }
      }),
    toggleSave: (proj) =>
      setS((p) => {
        const saves = { ...p.saves }
        if (saves[proj.id]) delete saves[proj.id]
        else saves[proj.id] = proj
        return { ...p, saves }
      }),
    addComment: (id, text) =>
      setS((p) => ({
        ...p,
        comments: {
          ...p.comments,
          [id]: [...(p.comments[id] ?? []), { id: crypto.randomUUID(), author: 'you', text, at: new Date().toISOString() }],
        },
      })),
    addPost: (proj) => setS((p) => ({ ...p, posts: [proj, ...p.posts.filter((x) => x.id !== proj.id)] })),
    removePost: (id) => setS((p) => ({ ...p, posts: p.posts.filter((x) => x.id !== id) })),
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useSocial() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useSocial outside SocialProvider')
  return v
}
