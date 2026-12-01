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
| Database schema and RLS | `supabase/migrations/` |
| Meta and LinkedIn code from eos, for phase 3 | `reference/eos-integrations/` |

## Notes

- Colours stored as `brand:<id>` follow the client's brand kit; hex values stay fixed.
- Fonts are written into a same-origin `<style id="slide-fonts">` so export can embed them.
- If Tailwind classes in a new file don't apply, touch `app/assets/css/main.css` to force a rescan.
