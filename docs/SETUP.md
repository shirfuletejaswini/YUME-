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
| `npm run test:e2e`                | Playwright end-to-end tests            |

End-to-end tests drive Chromium through the guest flows (designing, saving,
exports, a tablet pinch, and an axe accessibility scan of every page). Run
`npx playwright install chromium` once first. Locally they build a separate
guest-only copy into `.next-e2e` (Supabase settings blanked), so they never touch
an account or the dev server. CI runs them after the build on every pull request.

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

## Launch (Vercel)

1. Sign in at <https://vercel.com/signup> with GitHub (the free Hobby plan is enough).
2. **Add New → Project**, import the `YUME-` repository. The framework preset is
   Next.js; leave the build settings as they are.
3. Before deploying, open **Environment Variables** and add the same two values as in
   `.env.local`: `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
   Never add the secret / `service_role` key.
4. **Deploy**. The site gets an address like `https://yume-xyz.vercel.app`. Every push
   to `main` deploys again; pull requests get their own preview address.
5. In Supabase **Authentication → URL Configuration**: set **Site URL** to the Vercel
   address and add `https://<your-address>.vercel.app/**` under Redirect URLs (keep the
   localhost entry for development). Email links then open the live site on any device.

## Email (Resend)

Supabase's built-in sender is limited to a few emails per hour, so sign-up and
password-reset emails need a real sender at launch. Resend's free plan sends 3,000
emails a month, but it only delivers to other people from a **domain you own** and
have verified (a `vercel.app` address can't be used).

1. Create an account at <https://resend.com> and **add your domain**. Add the DNS
   records it shows at your domain registrar and wait until it says _Verified_.
2. Create an API key with **Sending access** only. Keep it out of the code and `.env.local`:
   it is only pasted into Supabase.
3. In Supabase **Authentication → Emails → SMTP Settings**, enable custom SMTP:
   host `smtp.resend.com`, port `465`, username `resend`, password = the API key,
   sender e.g. `YUME <hello@your-domain>`.
4. Under **Authentication → Rate Limits**, raise the email limit (for example to 30 an hour).
5. Sign up with a new address on the live site to check the email arrives.
