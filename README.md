# ClientList

A private, offline-first contact list. Contacts live in your browser (IndexedDB), never on a server, and export or import as vCard.

**Live:** https://clientlist-leoelicos-projects.vercel.app 

## Features

- Add, edit, favourite, delete (with undo), search by name or phone digits
- Works offline after the first visit and installs as a PWA
- Light and dark themes, keyboard shortcuts (`/` search, `n` new), 320px up
- WCAG 2.2 AA: error summary, focus management, 24px targets, axe-checked in CI
- Import contacts saved by the 2023 version automatically (once)

## Develop

```sh
npm ci
npm run dev        # Vite dev server
npm run check      # lint + typecheck + unit tests + build
npm run test:e2e   # Playwright + axe (builds and serves a preview)
```

Stack: React 19, TypeScript, Vite, `idb`, `vite-plugin-pwa`, Vitest, Playwright, oxlint. Node 22+.
