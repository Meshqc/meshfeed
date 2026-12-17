export type Project = {
  /** "owner/name" */
  id: string
  owner: string
  name: string
  /** GitHub's description */
  description: string
  /** Human one-liner: what it does, written for people who won't read a README */
  pitch?: string
  /** The live product / website */
  homepage?: string
  stars?: number
  forks?: number
  openIssues?: number
  language?: string
  license?: string
  topics: string[]
  /** Repofeed categories (chips) */
  tags?: string[]
  pushedAt?: string
  /** Cover chosen when posted (otherwise auto-picked from README / GitHub card) */
  cover?: string
  postedBy?: string
  postedAt?: string
}

export type Comment = { id: string; author: string; text: string; at: string }

export type Issue = {
  number: number
  title: string
  url: string
  labels: string[]
  comments: number
  createdAt: string
}
