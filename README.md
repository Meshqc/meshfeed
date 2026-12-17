# Meshfeed

Live: https://meshqc.github.io/meshfeed/

**GitHub × RedNote: a social feed of projects, not code.**

Today you open a GitHub repo, read the README, then go open the website separately to see what it actually is.
Meshfeed flips that around: every post is a project you can *see* first (screenshots, demo GIFs, the live site)
and read in one human sentence: what it does. The code, issues and contributing come after.

## Run it

```bash
npm install
npm run dev        # http://localhost:5199
```

## What's in the prototype (v0)

| | |
|---|---|
| **Feed** | Masonry, image-first cards (RedNote style). Cover is picked automatically: first real screenshot/GIF in the README → GitHub's social card. Badges, logos and "star us" GIFs are filtered out. |
| **For you** | Hand-picked starter projects with human one-liners (`src/seed.ts`), with stars, topics and descriptions pulled live from GitHub. Then it **keeps going forever**: as you scroll it pages through several GitHub searches (popular, rising, new, and topics like self-hosted, AI, games, macOS), keeping only repos with a live product and skipping lists/courses/docs. Category chips filter everything (discovered repos are auto-tagged from their topics). |
| **Reels** | Full-screen, swipe-up (or ↓ / j·k) project reels. Each one plays the README screenshots/GIFs and a screenshot of the live site like a story (tap left/right to skip, hold to pause). **Try it live** swaps in the real website, phone-sized. Like, comment, save, share and jump to code from the side rail. |
| **Trending / Fresh this week** | Live GitHub search for new repos gaining stars, **only ones with a live product URL**. |
| **Search** | Any keyword; projects with a live site are listed first. |
| **Project page** | Left: what it looks like (README screenshots, a screenshot of the live site, the **Try it live** embedded site). Right: what it is (pitch, stats, topics), Like / Save / Share, then tabs: **About** (README), **Contribute** (fork, browser editor, Codespace, clone command, live "good first issue" / "help wanted" list), **Comments**. |
| **Share a project** | Paste a repo link → it pulls description, homepage, README images, stats → you pick a cover, write the one-liner, tag it, post. |
| **Deep links** | `#/p/owner/name` opens a project directly. |

### Prototype limits (on purpose)
- **No backend yet.** Likes, saves, comments and posts live in the browser's localStorage, so they're just yours.
- **Anonymous GitHub API** (60 requests/hour, search 10/min). Responses are cached in localStorage to stay under it.
- **Live screenshots** come from a free screenshot service (WordPress mShots). The first view of a site can take a few seconds.
- **"Try it live"** embeds the site in a frame. Some sites block that, and the page then links out instead.

## Code map

```
src/
  github.ts        GitHub API + README parsing (cover picking, image filtering, URL resolving), caching
  seed.ts          curated starter projects + category tags
  social.tsx       likes / saves / comments / posts (localStorage — swap for a real API later)
  App.tsx          tabs, chips, search, column feed + endless scroll, deep links
  discover.ts      endless discovery stream (paged GitHub searches, product filter)
  components/
    Card.tsx         feed card (lazy README cover lookup)
    Reels.tsx        full-screen swipeable project reels
    ProjectSheet.tsx project page: media / live preview / about / contribute / comments
    Composer.tsx     "Share a project" flow
```

## Roadmap ideas

**v1: make it social for real**
- Sign in with GitHub (OAuth) → real profiles, your repos one tap away to post, authenticated API (5,000 req/h).
- Backend + DB (e.g. Supabase / Postgres): shared feed, likes, comments, follows, notifications.
- "Verified maker" badge when the poster has push access to the repo.
- Server-side screenshot/cover pipeline (Playwright) and short screen-recording "reels" of the live product.
- Ranking: For-you feed by follows + topics + engagement; "Show & tell" posts for updates/releases.

**v2: contribute from your phone with Claude Code**
- On a project's Contribute tab: pick an issue (or describe an idea), Claude Code works in a cloud sandbox,
  shows the diff + a preview, you approve → it pushes a branch and opens the PR under your GitHub account.
- Comments can turn into issues ("make this a request") so feedback flows back to the repo.
- Maintainer side: see PRs that came from the feed, and approve/merge from mobile.

**Mobile app**
- The UI is already mobile-first (2-column feed, full-screen project page). Next: wrap in React Native / Expo
  or ship as a PWA first.

## Open questions
- Only projects with a live product, or also libraries/CLIs (show a terminal recording instead)?
- Who can post: anyone, or only people with access to the repo?
