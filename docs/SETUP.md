# YUME — Setup

## Local development

Requirements: Node.js ≥ 20.9 and npm.

```bash
npm install
cp .env.example .env.local   # optional; leave values empty for guest mode
npm run dev                  # http://localhost:3000
```

| Script                            | Purpose                                |
| --------------------------------- | -------------------------------------- |
| `npm run dev`                     | Development server                     |
| `npm run build` / `npm start`     | Production build / serve               |
| `npm run lint`                    | ESLint (Next.js rules)                 |
| `npm run typecheck`               | TypeScript, no emit                    |
| `npm run format` / `format:check` | Prettier (with Tailwind class sorting) |
| `npm test`                        | Vitest unit tests                      |

## Supabase (needed from Phase 4: accounts & cloud saving)

Until this is done YUME runs in **guest mode**; nothing breaks.

1. Create a free project at <https://supabase.com/dashboard>. Choose a region near your users and keep the database password in your password manager.
2. **Project Settings → API Keys**: copy the **Project URL** and the **publishable key** (`sb_publishable_…`).
   Never use the secret / `service_role` key in this app's frontend.
3. Put them in `.env.local` (this file is git-ignored):
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```
4. **Authentication → URL Configuration**: set Site URL to `http://localhost:3000` and add
   `http://localhost:3000/**` under Redirect URLs (add the Vercel URL later).
5. **SQL Editor**: run each file in `supabase/migrations/` in order. The first one,
   `20261216120000_accounts_and_cloud.sql`, creates the `profiles`, `projects` and
   `user_assets` tables with Row Level Security, the private `uploads` and `thumbnails`
   storage buckets, and the `delete_own_account()` function. The second,
   `20261217120000_sharing_and_portfolio.sql`, adds share links, portfolios and
   usernames, the public `get_shared_design` / `get_portfolio` functions, and read
   access to the files of shared designs only.

Notes:

- Email confirmation links point at `localhost` until the app is deployed, so open them on
  the computer running YUME. A link opened on another device still confirms the address;
  just sign in afterwards.
- Supabase's built-in email sender only sends a few emails per hour. Set up custom SMTP
  under **Authentication → Emails** before launch.

## Vercel (needed at Phase 6: launch)

1. Push the repository to GitHub.
2. Import it at <https://vercel.com/new> (framework preset: Next.js).
3. Add the two `NEXT_PUBLIC_SUPABASE_*` variables under **Settings → Environment Variables**.
4. Add the Vercel domain to Supabase **Authentication → URL Configuration → Redirect URLs**.
