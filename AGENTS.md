# AGENTS.md — ClientList

Guidance for coding agents working in this repo.

- **ClientList** is a private, offline-first contact list PWA (formerly called "clist"). React 19 + TypeScript + Vite; contacts live in the browser (IndexedDB).
- Live: https://clientlist-leoelicos-projects.vercel.app
- Repo: https://github.com/leoelicos/clientlist
- Checks: `npm ci && npm run check && npm run test:e2e`
- Local dev/preview and e2e use ports **6300–6399** only. Kill only exact PIDs you started, never by name pattern. Never print secrets.
