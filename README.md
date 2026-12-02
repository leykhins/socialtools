# socialtools

Agency-style studio for building on-brand social carousels and posts across clients, with account analytics to follow.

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
| Meta and LinkedIn code from eos, for phase 3 | `reference/eos-integrations/` |

## AI features

Set `NUXT_AI_ANTHROPIC_API_KEY` in `.env` and restart the dev server. Generation uses Claude Opus 5.5 with structured output and the server-side refusal fallback. To add another provider, implement `AiProvider` in `server/utils/ai/` and register it in `aiProviders()`.

## Notes

- Colours stored as `brand:<id>` follow the client's brand kit; hex values stay fixed.
- Fonts are written into a same-origin `<style id="slide-fonts">` so export can embed them.
- If Tailwind classes in a new file don't apply, touch `app/assets/css/main.css` to force a rescan.
