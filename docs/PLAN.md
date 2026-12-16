# YUME — Product & Technical Plan

_Status: approved 2026-12-16. This is the living plan; update it when decisions change._

## 1. Product

YUME is a browser-based digital fashion design studio — "Canva for fashion". Users start from a blank
canvas or a garment template, assemble garments from parts (bodice, sleeves, collars, pockets, closures),
style each part with colors, fabrics and prints, sketch freely around it, then export or share.

### Decisions (from the planning interview)

| Area         | Decision                                                                                |
| ------------ | --------------------------------------------------------------------------------------- |
| Garment view | 2D technical flats first; illustrated croquis/figure view in a later phase              |
| Assets       | Original starter SVG library created in-repo, extensible by designers                   |
| Accounts     | Guest mode (local saving) + sign-in to save to the cloud                                |
| Devices      | Full editor on desktop + tablet; phones get dashboard and read-only viewing             |
| Look         | Warm, light, editorial ("Atelier")                                                      |
| v1 extras    | Front/back views, color palettes & swatches, share links + portfolio, spec sheet export |
| Business     | Free for now; data model ready for paid plans                                           |
| Infra        | Supabase + Vercel accounts to be created by the owner (see `docs/SETUP.md`)             |

### Target users

- **Students** — fast sketching, clean flats for coursework, PNG/PDF export.
- **Professional / independent designers** — precision (snapping, alignment, exact sizes), front/back flats, spec sheets for manufacturers.
- **Boutique owners** — quick variations of existing styles (recolor, swap print), shareable output for clients.
- **Enthusiasts / beginners** — zero-friction start, templates, an interface that is hard to break.

## 2. Architecture

**Stack:** Next.js (App Router) · React · TypeScript · Tailwind CSS · shadcn/ui · Lucide · Fabric.js ·
Zustand · Supabase (Postgres, Auth, Storage) · Vercel.

Fabric.js was chosen over Konva/tldraw/raw SVG because it covers SVG import/export, pattern fills
(fabrics/prints), a freehand brush, clipping and JSON serialization out of the box. The editor is loaded
client-only.

**Supporting libraries:** `zod` (validation), `idb-keyval` (guest saving in IndexedDB), `jspdf`
(PDF + spec sheet), `dompurify` (sanitize uploaded SVGs), `nanoid` (share IDs); Vitest + Playwright for tests.

### Key decisions

1. **Own versioned document format** wrapping Fabric JSON:
   `{ schemaVersion, views: [front, back], palette, meta }` — enables migrations.
2. **Garment parts have named regions** (`data-region="main" | "trim" | "lining"`, plus outline/stitch
   layers) so a single region can be recolored/textured without touching stitch lines. Parts carry
   **attach points** (e.g. sleeve cap → bodice armhole) for snapping.
3. **Fabrics/prints** are seamless tiles applied as pattern fills with scale/rotation controls, clipped to the part.
4. **Undo/redo** via capped (~100) snapshots taken after each completed action.
5. **Separation of concerns:** Fabric owns canvas objects; Zustand owns editor state (tool, selection,
   zoom, panels, active view, save status). UI calls editor actions in `features/editor/lib`, never Fabric directly.
6. **Persistence:** guests autosave to IndexedDB; signed-in users autosave to Supabase (~1.5 s debounce)
   with `updated_at` optimistic-concurrency checks. Guest work is offered for import on sign-in.
7. **Security:** RLS on every table; uploads validated (type, ≤10 MB) and SVGs sanitized; secrets only
   in `.env.local`, never committed.

### Data model

- `profiles` — id, username, display_name, avatar_path, bio, plan (`free` default)
- `projects` — id, owner_id, title, document (jsonb), thumbnail_path, is_public, share_slug, schema_version, created_at, updated_at
- `palettes` — id, owner_id, project_id (nullable), name, colors[]
- `user_assets` — id, owner_id, kind (image/svg/texture), storage_path, width, height, bytes

Storage buckets: `uploads` (private), `thumbnails` (readable only when the project is shared).
The built-in library ships as static, typed assets in the repo.

### Routes

`/` landing · `/login` · `/auth/callback` · `/dashboard` · `/studio/new` · `/studio/[projectId]` ·
`/d/[slug]` (shared, read-only) · `/u/[username]` (portfolio) · `/settings`

## 3. Folder structure

```
src/
  app/
    (marketing)/page.tsx
    (auth)/login/  auth/callback/
    (app)/dashboard/  settings/
    studio/[projectId]/  studio/new/
    d/[slug]/  u/[username]/
  components/ui/            # shadcn primitives
  components/common/        # Logo, ColorSwatch, EmptyState…
  features/
    editor/{components,lib,store,types.ts}
    library/{assets,catalog.ts}
    projects/  export/  auth/  sharing/  palettes/
  lib/supabase/  lib/validation/  lib/utils/
  styles/
supabase/migrations/
tests/unit/  tests/e2e/
docs/
```

## 4. Design system — "Atelier"

- **Colors:** ivory background `#FAF7F2`, white panels, ink `#1C1A17`, warm greys, deep plum accent
  `#5B2A4A`, minimal hairline borders. Canvas surround is a darker warm grey; the artboard is white paper.
  UI chrome never tints garment colors.
- **Type:** Fraunces (display/brand) + Inter (UI) via `next/font`.
- **Spacing/shape:** 4 px grid, 8–12 px radius, soft shadows only on floating elements.
- **Motion:** 150–200 ms ease-out; respects `prefers-reduced-motion`.
- **Editor layout:** top bar (name, save status, undo/redo, zoom, front/back, share, export) · left
  icon rail + flyout panel (Templates, Parts, Fabrics & Prints, Shapes & Draw, Uploads, Layers) ·
  contextual right properties panel · collapsible sidebars for full-canvas focus.

## 5. Phases

| #   | Phase              | Delivers                                                                                                                             |
| --- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| 0   | Foundation         | Scaffold, design tokens, shadcn, lint/format, test setup, Supabase checklist                                                         |
| 1   | Editor core        | Canvas, zoom/pan, select/move/resize/rotate, shapes/lines/text, layers, undo/redo, duplicate/delete/group, shortcuts, guest autosave |
| 2   | Garment library    | Starter SVG set, templates, snapping parts, per-region recolor, fabric/print fills, front/back views                                 |
| 3   | Free design tools  | Pen/brush, image upload, eyedropper, palettes & recent colors                                                                        |
| 4   | Accounts & cloud   | Auth, dashboard, cloud autosave, thumbnails, guest→account import, Storage uploads                                                   |
| 5   | Export & share     | PNG (1–4×) / PDF export, spec sheet PDF, share links, portfolio                                                                      |
| 6   | Hardening & launch | Tablet touch/stylus, performance, accessibility, e2e tests, Vercel deploy                                                            |
| 7   | Later              | Croquis view, paid plans (Stripe), version history, collaboration, AI assists                                                        |

**MVP** = phases 0–4 + basic PNG/PDF export. **v1 launch** = + phases 5–6.
Each phase ends with tests, console/build checks and a demo before the next begins.

## 6. Risks

- Asset production is the largest effort; consistency rules live in `docs/ASSETS.md`.
- Fabric ↔ React integration (stale state, leaks, Strict Mode double mount).
- Performance with large images and pattern fills (downscale uploads, cache patterns).
- Touch gesture conflicts (pinch-zoom vs selection).
- Export fidelity (fonts and patterns must match the screen).

## 7. Additional features (proposed)

Smart guides & alignment · mirror/symmetry drawing · text annotations · shortcut cheat sheet ·
"copy front to back" · duplicate project as a colorway variant · later, a side-by-side colorways view.
