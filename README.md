# socialtools

Agency-style studio for building on-brand social carousels and posts across clients, with analytics from each client's LinkedIn, Facebook and Instagram accounts.

Spec: [socialtools spec](https://claude.ai/artifact/EiRJyRSVVVjyfX6adFXTgd)

## Run locally

```powershell
npm install
npm run db:start      # local Supabase on ports 553xx (separate from the eos app's 543xx)
npm run dev           # http://localhost:3100
```

Copy `.env.example` to `.env` and fill the Supabase values from `npx supabase status -o env`. A local test account is listed in `.env.example`.

## Where things live

| Area | Path |
| --- | --- |
| Slide model, templates, sizes, colour helpers | `shared/slides.ts` |
| Slide renderer (true export size) | `app/components/slide/SlideCanvas.vue` |
| Builder | `app/pages/c/[client]/posts/[post].vue`, `app/components/builder/` |
| Brand kit | `app/pages/c/[client]/brand.vue`, `app/components/brand/` |
| Font loading and catalogue | `app/composables/useFonts.ts`, `server/api/fonts/` |
| Export (PNG, ZIP, PDF) | `app/composables/useExport.ts` |
| AI provider layer (Claude default) | `server/utils/ai/` |
| Content import (URL, text, PDF, Word) | `server/api/sources/`, `app/pages/c/[client]/content.vue` |
| Database schema and RLS | `supabase/migrations/` |
| Account connections and sync (LinkedIn, Facebook, Instagram) | `server/utils/social/`, `server/api/connect/`, `server/tasks/analytics/` |
| Analytics and accounts pages, chart | `app/pages/c/[client]/analytics.vue`, `accounts.vue`, `app/components/analytics/` |
| Original Meta and LinkedIn code from eos | `reference/eos-integrations/` |

## AI features

Set `NUXT_AI_ANTHROPIC_API_KEY` in `.env` and restart the dev server. Generation uses Claude Opus 5.5 with structured output and the server-side refusal fallback. To add another provider, implement `AiProvider` in `server/utils/ai/` and register it in `aiProviders()`.

## Analytics

Each client connects accounts on its **Accounts** page, either by signing in (needs the agency apps below) or by pasting a Page access token. The first pull reaches back 90 days (Instagram keeps 30), then a Nitro task refreshes every account at 06:00 server time, and **Refresh** pulls on demand.

Set in `.env`, then restart the dev server:

- `NUXT_SECRET_KEY`: 32+ characters. Encrypts saved tokens (AES-256-GCM) and the connect-flow cookie. Changing it means reconnecting every account.
- `NUXT_META_APP_ID`, `NUXT_META_APP_SECRET`: a Meta Business app with Facebook Login for Business. Redirect URL `http://localhost:3100/api/connect/meta/callback`.
- `NUXT_LINKEDIN_CLIENT_ID`, `NUXT_LINKEDIN_CLIENT_SECRET`: a LinkedIn app with the Community Management API. Redirect URL `http://localhost:3100/api/connect/linkedin/callback`.
- Optional: `NUXT_META_API_VERSION` (default v25.0), `NUXT_LINKEDIN_API_VERSION` (default 202611), `NUXT_LINKEDIN_SCOPES`.

Tokens sit in `connection_secrets`, which has row-level security on and no policies, so only the server's secret key can read it.

## Notes

- Colours stored as `brand:<id>` follow the client's brand kit; hex values stay fixed.
- Fonts are written into a same-origin `<style id="slide-fonts">` so export can embed them.
- If Tailwind classes in a new file don't apply, touch `app/assets/css/main.css` to force a rescan.
