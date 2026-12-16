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

Phase 2 (garment library) complete: 16 garment templates with front and back
flats, 39 snap-on parts (bodices, sleeves, collars, cuffs, pockets, closures,
waist details, trims), per-region colors, 20 vector fabrics and prints with
scale/rotation/recolor, line and stitch styling, and a Front/Back view toggle.
The library is drawn in code under `src/features/library/`.

Phase 3 (free design tools) complete: pencil, marker and stitch-line brushes,
a vector pen (corners, curves, closed shapes), a stroke eraser, image uploads
(PNG, JPG, WebP; SVG imported as editable, sanitized vector art), an
eyedropper, a per-design palette with presets, and recent colors. Uploaded
images are stored in this browser (IndexedDB) and designs keep only a
reference to them.

Phase 4 (accounts and cloud) complete: email and password accounts (sign up,
sign in, password reset), a dashboard of designs saved to the account (rename,
duplicate, delete), cloud autosave with thumbnails, uploads in private
Supabase Storage, moving guest designs into an account, and account settings
(name, password, delete account). Guest mode still saves in the browser.

Phase 5 (export and share) complete: PNG export (front, back or both, 1–4×,
optional transparent background), a one-page spec sheet PDF (flats, colors with
hex codes, fabrics and where each is used), read-only share links (`/d/…`) and
a public portfolio (`/u/username`) with a separate "show on portfolio" switch.

Phase 6 (hardening and launch): two-finger pan and pinch zoom on tablets,
end-to-end tests with Playwright (including an accessibility scan of every page)
in CI, accessibility fixes, fewer thumbnail uploads, security headers and
`robots.txt`. Deployment steps are in [docs/SETUP.md](docs/SETUP.md).
See the phase table in [docs/PLAN.md](docs/PLAN.md).
