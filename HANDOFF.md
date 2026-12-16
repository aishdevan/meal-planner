# Handoff — Devan Family Meals

A living handoff for picking this project back up (e.g. from Aish's Claude Code / account).
Last updated after shipping the **pantry photo scan** feature.

---

## 1. What this is

A family meal-planning **PWA** (installed to the iPhone Home Screen) for the Devan
household — Aish (vegetarian, eats eggs), Rahul (omnivore), Elai (4yo; school lunch
must be **nut-free + no-reheat**). Plans a week of meals, derives a grocery list,
tracks pantry stock, and pushes a morning menu.

- **Stack:** Next.js 16 (App Router, TypeScript, Turbopack) · Neon Postgres · Drizzle ORM ·
  Zod schemas as the single source of truth · Claude (`claude-sonnet-5`) for the AI bits.
- **Live:** `main` auto-deploys to Vercel → `meal-planner-chi-five.vercel.app` /
  `meal-planner-aish-s-ai.vercel.app`. Gated by a household passcode.
- **Repo:** `github.com/aishdevan/meal-planner`.
- ⚠️ **Read `AGENTS.md` first** — it warns this Next.js build has breaking changes vs.
  training data; check `node_modules/next/dist/docs/` before writing framework code.

---

## 2. ⏳ ACTIVE BLOCKER — switch the AI to Aish's Anthropic account

The photo scan (and every AI feature: week generation, recipe parsing, bookmark import,
daily menu text) calls the **Anthropic API**. Prod's current `ANTHROPIC_API_KEY` is on an
account whose **credit balance ran out**, so those calls now fail with a low-credit error.

**This is billing, not code.** To continue on Aish's account:

1. **Aish's Anthropic *Console*** (https://console.anthropic.com — this is the **API**,
   separate from a Claude.ai Pro/Max subscription, which does *not* power the app):
   - **Billing** → add credits (or enable **Auto-reload**).
   - **API Keys** → create a key (`sk-ant-…`). Do **not** paste it into chat or commit it.
2. **Vercel** (meal-planner project) → Settings → **Environment Variables** →
   edit `ANTHROPIC_API_KEY` for **Production** → paste Aish's key → save.
3. **Redeploy** (Deployments → latest → ⋯ → Redeploy) so the new key loads.
4. Reopen the app on the phone and retry the scan. No code or git change needed.

> Nice-to-have, not done: make the in-app error read "AI credits ran out — top up at
> console.anthropic.com" instead of Anthropic's raw message. See §7.

---

## 3. Git & deploy setup (important — non-obvious)

- Remote is SSH `git@github.com:aishdevan/meal-planner.git`.
- On this machine the **default** SSH identity is GitHub user `rahul27`, which has **read
  only** on the repo — pushes as `rahul27` are **denied**.
- Pushing works as **`aishdevan`** via `~/.ssh/ash__key`. This repo is already configured
  to use it:
  ```bash
  git config core.sshCommand "ssh -i ~/.ssh/ash__key -o IdentitiesOnly=yes"
  ```
  (repo-local only; nothing global changed). So `git push origin main` from this clone
  pushes as aishdevan and Vercel auto-deploys.
- If picking up on a **different machine**: either install that key / an aishdevan key, or
  add `rahul27` (or the new machine's key's account) as a repo collaborator with Write.

---

## 4. Local dev quickstart

```bash
pnpm install
# Local Postgres is a Docker container (NOT host 'postgres' user):
#   name meal-planner-db · Postgres 16 · port 5433 · db meal_planner · user meal
docker start meal-planner-db      # or `docker compose up -d` if defined
pnpm dev --port 3210              # or use the Browser-pane preview "meal-planner"
```

- Login passcode in local `.env.local` is `devan-family` (prod uses a different one).
- `MOCK_CLAUDE=1` locally → AI calls are faked; **the photo scan returns a "needs API key"
  note in mock mode** (it can't see images without a real key). To exercise vision
  locally, set a real `ANTHROPIC_API_KEY` and unset `MOCK_CLAUDE`.
- If every API GET 500s with `ECONNREFUSED`, the Docker DB isn't running.
- Checks before pushing: `pnpm exec tsc --noEmit` · `pnpm exec eslint <files>` · `pnpm build`.

---

## 5. Env vars (names only — values live in `.env.local` and the Vercel dashboard)

`ANTHROPIC_API_KEY` · `MOCK_CLAUDE` · `DATABASE_URL` · `AUTH_SECRET` · `HOUSEHOLD_PASSCODE` ·
`CRON_SECRET` · `NEXT_PUBLIC_VAPID_PUBLIC_KEY` · `VAPID_PRIVATE_KEY` · `VAPID_SUBJECT` ·
`SHORTCUT_TOKEN`. All prod values are set in Vercel; the repo stores none of them.

---

## 6. Most recent feature — pantry photo scan (commit `e9a3791`)

Take a photo of a shelf/fridge → Claude vision reads what's visibly in stock → the same
review sheet the dictation bar uses → confirms items to **have**.

- `src/lib/claude.ts` — `structuredCall` now accepts `images` (vision input).
- `src/app/api/pantry/photo/route.ts` — vision parse → `PantryCommand` proposal; reuses the
  existing `/api/pantry/command/apply` to save. Mock-mode returns a friendly note.
- `src/components/PhotoScanBar.tsx` — camera capture (`capture="environment"`) +
  client-side downscale + thumbnail.
- `src/components/proposal.tsx` — shared `ProposalSheet` / `ResultBanner` (extracted from
  `VoiceBar.tsx`, now used by both the voice and photo bars).
- `src/app/pantry/page.tsx` — mounts `PhotoScanBar` under the dictation bar.
- `public/sw.js` — cache bumped to `meals-v8` (phones must fully close + reopen the app to
  pick up a new version).

**Deliberate rule:** a photo only proves what *is* there, so the scan **only ever marks
items `have`** — never low/out. The prompt and UI both say this.

---

## 7. Open / optional follow-ups

- **(after §2)** Retry the scan once Aish's key + credits are live.
- Friendlier out-of-credits error in the app (currently shows Anthropic's raw message).
- Rotate the **Neon** DB password — the prod `DATABASE_URL` (with password) has been pasted
  into chat in past sessions; reset in Neon → Roles, Vercel auto-updates. The repo/env never
  stores the prod Neon URL; it's pasted inline when a prod data/migration step is needed.
- Rahul's phone: enable notifications independently (install to Home Screen → ⚙ → turn on).
- Offered, not built: "ate out" tracking (needs a schema change).

---

## 8. Conventions that must not silently change

- **Household-passcode auth** (no auth service); **React Query polling** for cross-phone sync
  (no websockets); model `claude-sonnet-5`.
- **Hard constraints enforced server-side** in `src/lib/constraints.ts` — nut-free + no-reheat
  school lunch, ≤30-min weekday dinners, vegetarian base for Aish. Never trust model output
  for these; the server re-validates.
- Every recipe carries per-serving nutrition (labeled estimates) and a real
  `source_attribution` (the AI never invents dishes).
- **Styling:** use the CSS-variable tokens + `.card`/`.sheet`/`.btn-primary`/`.btn-secondary`/
  `.input`/`.chip` classes in `src/app/globals.css` (warm saffron/terracotta, auto light+dark,
  Lucide icons) — never raw Tailwind palette colors.
- Apple-only household; Instagram is link-bookmarking via an Apple Shortcut (no IG API).

---

## 9. Schema change / prod migration procedure

Edit `src/db/schema.ts`, then (drizzle-kit does **not** auto-load `.env.local` — pass
`DATABASE_URL` inline):

```bash
DATABASE_URL=<local-url> pnpm exec drizzle-kit generate
DATABASE_URL=<local-url> pnpm exec drizzle-kit migrate      # apply locally
DATABASE_URL=<neon-prod-url> pnpm exec drizzle-kit migrate  # apply to PROD *before* pushing
```

Apply to prod **before** pushing code, or the Vercel deploy errors on the missing
table/column. Migrations are idempotent (only new ones apply). Then commit + push.
```
