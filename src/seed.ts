import type { Project } from './types'

export const TAGS = ['AI', 'Design', 'Dev tools', 'Productivity', 'Self-hosted', 'Backend', 'Media'] as const

type Seed = [id: string, homepage: string, pitch: string, tags: string[]]

// Curated starter feed. Stars, descriptions and topics are filled in live from GitHub.
const SEEDS: Seed[] = [
  ['excalidraw/excalidraw', 'https://excalidraw.com', 'A whiteboard that makes your diagrams look hand-drawn. Sketch, share a link, collaborate live.', ['Design', 'Productivity']],
  ['tldraw/tldraw', 'https://tldraw.dev', 'An infinite canvas you can drop into your own app — the engine behind lots of whiteboard products.', ['Design', 'Dev tools']],
  ['immich-app/immich', 'https://immich.app', 'Your own Google Photos: phone backup, face search and albums, running on a box you own.', ['Self-hosted', 'Media']],
  ['localsend/localsend', 'https://localsend.org', 'AirDrop for every device. Send files phone ↔ laptop over Wi-Fi, no account, no cloud.', ['Productivity']],
  ['hoppscotch/hoppscotch', 'https://hoppscotch.io', 'A fast, in-browser Postman alternative for poking at APIs.', ['Dev tools']],
  ['calcom/cal.com', 'https://cal.com', 'Open-source Calendly: share a link, people book time on your calendar.', ['Productivity', 'Self-hosted']],
  ['pocketbase/pocketbase', 'https://pocketbase.io', 'A whole backend — database, auth, file storage, admin UI — in one small file.', ['Backend', 'Dev tools']],
  ['mermaid-js/mermaid', 'https://mermaid.js.org', 'Write a few lines of text, get a flowchart or sequence diagram. Works inside GitHub markdown.', ['Dev tools', 'Design']],
  ['shadcn-ui/ui', 'https://ui.shadcn.com', 'Beautiful React components you copy into your app and own, instead of installing a library.', ['Design', 'Dev tools']],
  ['umami-software/umami', 'https://umami.is', 'Simple website analytics without cookies or creepy tracking. A Google Analytics replacement.', ['Self-hosted', 'Productivity']],
  ['twentyhq/twenty', 'https://twenty.com', 'A modern open-source CRM — think Salesforce, but you can actually customise it.', ['Productivity', 'Self-hosted']],
  ['n8n-io/n8n', 'https://n8n.io', 'Drag-and-drop automations between your apps (Zapier-style), with AI steps and code when you need it.', ['AI', 'Productivity']],
  ['open-webui/open-webui', 'https://openwebui.com', 'A ChatGPT-style interface for any model, including ones running on your own machine.', ['AI', 'Self-hosted']],
  ['ollama/ollama', 'https://ollama.com', 'Run open AI models like Llama locally with a single command.', ['AI', 'Dev tools']],
  ['penpot/penpot', 'https://penpot.app', 'Open-source design and prototyping, Figma-style, in the browser.', ['Design']],
  ['zed-industries/zed', 'https://zed.dev', 'A very fast code editor with real-time collaboration and AI built in.', ['Dev tools', 'AI']],
  ['AppFlowy-IO/AppFlowy', 'https://appflowy.io', 'A Notion alternative where your notes and data stay on your device.', ['Productivity']],
  ['jellyfin/jellyfin', 'https://jellyfin.org', 'Your own Netflix: stream your movies and music to any device.', ['Self-hosted', 'Media']],
  ['responsively-org/responsively-app', 'https://responsively.app', 'See your website on many phone and desktop sizes at once while you build it.', ['Dev tools']],
  ['slidevjs/slidev', 'https://sli.dev', 'Make slide decks by writing markdown — with live code demos inside the slides.', ['Dev tools', 'Productivity']],
  ['motion-canvas/motion-canvas', 'https://motioncanvas.io', 'Create animated explainer videos with code, previewed live in an editor.', ['Media', 'Design']],
  ['appwrite/appwrite', 'https://appwrite.io', 'Backend for web and mobile apps: auth, database, storage and functions, self-hostable.', ['Backend', 'Self-hosted']],
  ['nocodb/nocodb', 'https://nocodb.com', 'Turns any database into a friendly spreadsheet, like an open-source Airtable.', ['Productivity', 'Backend']],
  ['lobehub/lobe-chat', 'https://lobehub.com', 'A polished AI chat app that works with many model providers and plugins.', ['AI']],
]

export const SEED_PROJECTS: Project[] = SEEDS.map(([id, homepage, pitch, tags]) => {
  const [owner, name] = id.split('/')
  return { id, owner, name, description: '', homepage, pitch, tags, topics: [] }
})
