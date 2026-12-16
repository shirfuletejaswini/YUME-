# YUME

A digital fashion design studio: build garments from parts, apply fabrics and prints,
sketch freely, and export production-ready flats, all in the browser.

- **Plan & architecture:** [docs/PLAN.md](docs/PLAN.md)
- **Setup (local, Supabase, Vercel):** [docs/SETUP.md](docs/SETUP.md)

## Quick start

```bash
npm install
npm run dev
```

Open <http://localhost:3000>.

## Stack

Next.js (App Router) · React · TypeScript · Tailwind CSS · shadcn/ui · Lucide ·
Fabric.js · Zustand · Supabase · Vercel

## Status

Phase 1 (editor core) complete: canvas with zoom/pan, shapes and text, layers,
properties, undo/redo, keyboard shortcuts and guest autosave (IndexedDB).
See the phase table in [docs/PLAN.md](docs/PLAN.md).
