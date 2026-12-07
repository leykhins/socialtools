# socialtools spec and progress

As of 2026-12-02. Source: the "socialtools spec" doc (https://claude.ai/artifact/EiRJyRSVVVjyfX6adFXTgd, rev 8, dated 2026-12-01) and the git history of this repo. Where the build differs from the original spec, this file notes it.

## Overview

socialtools is an agency-style studio for planning, building and measuring social content across several clients. Its main job is to turn a blog post, article or brief into on-brand carousels and posts in minutes, then show how each client's accounts are performing.

- **Users:** one person today (the owner). Built so more clients and team members can be added later.
- **Sign-in:** simple email login.
- **Platforms:** LinkedIn and Meta (Facebook, Instagram), based on the integrations from the L10 app.
- **Location:** `D:\dev\socialtools`, a fresh Nuxt 4 + Supabase project. The L10 app (`D:\dev\eos`) is shelved, and only selected pieces were copied across.
- **Publishing:** export only (PNG and PDF) for now. Scheduling and auto-posting come later.

## Progress

| Date | Commit | What landed |
| --- | --- | --- |
| 2026-12-02 | `2dbfe67` | Font dropdown shows each font in its own typeface; custom colour picker |
| 2026-12-02 | `8063ea5` | Phase 3: per-client social analytics |
| 2026-12-01 | `cec874c` | Phase 2: AI generation and content library |
| 2026-12-01 | `f5e632d` | Phase 1: brand kit, carousel builder and export |

Not yet tested against real services:

- AI generation (needs `NUXT_AI_ANTHROPIC_API_KEY`).
- LinkedIn and Meta sign-in, metric pulls and the daily sync (need app credentials or a pasted Page access token).

## Data model

Everything hangs off a workspace (the agency), then a client, then a project. The brand kit, social accounts and content library belong to the client, so every project for that client stays on-brand without setup. Row-level security restricts every table to members of the owning workspace.

| Entity | Belongs to | Holds | Phase |
| --- | --- | --- | --- |
| Workspace | Owner | Name, members (one owner today) | 1 |
| Client | Workspace | Name, slug, logo, notes | 1 |
| Brand kit | Client | Colours, gradients, heading and body fonts, logo variants, handle, website, CTA text, brand voice, audience | 1, 2 |
| Font | Client | Family, source (Fontsource, Fontshare, upload), category, weights, files for uploads | 1 |
| Asset | Client | Image or logo file in storage, tags, dimensions | 1 |
| Project | Client | Name, description, status (a campaign or content series) | 1 |
| Post | Project | Title, format (carousel or single), size, caption, hashtags, status, theme overrides | 1 |
| Slide | Post | Order, template key, content fields (JSON), background, per-slide overrides | 1 |
| Source | Client | Imported URL, pasted text or uploaded file, extracted text | 2 |
| Social connection | Client | Platform, account ID, name, handle, status, last sync, last error | 3 |
| Connection secret | Social connection | Encrypted access and refresh tokens (server-only table) | 3 |
| Account metric | Social connection | One row per day: followers, follower gain, impressions, reach, engagements, profile views | 3 |
| Post metric | Social connection | Platform post ID, text, permalink, image, type, reach, impressions, reactions, comments, shares, clicks | 3 |
| Plan item | Project | Date, platform, format, brief, linked post | 4 |

## Design system

The app uses a "light table" concept: slides laid out on a quiet grey surface, with fern green #508858 as the one colour for primary actions and selection. The chrome stays neutral so each client's own brand colours stand out in the builder.

### Colour

| Token | Hex | Use |
| --- | --- | --- |
| `--fern` | #508858 | Primary and accent: selected states, crop marks, focus rings, icons, large fills |
| `--fern-deep` | #3F6E46 | Primary button background and green text on light surfaces (5.9:1 on white) |
| `--fern-wash` | #E8F0E9 | Selected rows, active nav item, hover on selectable items |
| `--table` | #E5E8E3 | App background (the light table) |
| `--sheet` | #FBFCFA | Panels and surfaces |
| `--slate` | #1D2420 | Body text, headings |
| `--graphite` | #5B645D | Secondary text, borders, icons at rest |
| `--danger` | #B3261E | Destructive actions and errors |

#508858 reaches 4.2:1 on white, which passes for large text and UI shapes but not small text. Small green text and white-on-green buttons use `--fern-deep`.

Analytics uses separate platform colours so charts never compete with the green: LinkedIn #1F5FC4, Facebook #A8710C, Instagram #C03D6E. **Changed in phase 3:** the original spec had LinkedIn #2B59C3, Facebook #7B52C9 and Instagram #D9822B, but the blue and purple failed the colour-blindness check, so they were replaced with a validated set.

### Type

- **Schibsted Grotesk** for the whole interface, 400 / 500 / 700, tabular figures for numbers.
- Scale (px): 12, 13, 15, 18, 24, 32. Line height 1.5 for body, 1.15 for headings.
- Sentence case everywhere. No all-caps labels.

### Layout

- Left rail: client switcher at the top, then Overview, Analytics, Studio, Content, Brand, Library, Accounts. **Changed from the spec**, which listed Overview, Studio, Plan, Brand, Library. Plan arrives with phase 4.
- Page content uses the same horizontal padding as the top bar, with no centred max-width.
- Radius: 10px for panels, 6px for inputs and buttons, 0 for slide canvases (slides are true to export).

### Signature element: crop marks

Corner crop ticks on the builder canvas show the exact export bounds of each slide, and turn fern green when a slide is selected. Everything else stays quiet: no gradients or shadows in the chrome, and motion only where it answers an action.

## Features by phase

### Phase 1: foundation and builder (done, `f5e632d`)

- [x] Nuxt 4 + local Supabase project, email login, Tailwind 4 + shadcn-vue
- [x] Workspace, clients and projects, with a client switcher
- [x] Brand kit: colours, gradients built from brand colours, logos, handle, website, CTA text
- [x] Fonts from Fontsource (Google Fonts and other open-source fonts) and Fontshare, plus custom uploads (.woff2, .otf, .ttf). Bunny Fonts was dropped because it mirrors Google Fonts.
- [x] Image library per client (Supabase Storage)
- [x] Carousel and single-post builder with 8 templates: cover, statement, list, quote, stat, image with caption, comparison, call to action
- [x] Sizes: 1080×1350, 1080×1080, 1080×1920, 1200×627
- [x] Backgrounds: brand solid, gradient (linear or radial, from brand colours), image with overlay
- [x] Export: PNG per slide, ZIP for a carousel, PDF for LinkedIn document carousels, caption copied to clipboard

### Phase 2: AI and content reuse (done, `cec874c`)

- [x] Provider layer with Claude as the default (Claude Opus 5.5, structured output, server-side refusal fallback), switchable in config
- [x] Clear message on every AI action until an API key is added
- [x] Sources: URL (readable text only, private addresses blocked), pasted text, PDF, Word, text and Markdown uploads
- [x] Content library per client, so one source can feed several posts
- [x] Generate slide copy, captions and hashtags from a source or a brief, in the client's tone (studio, builder with undo, content page)
- [x] Brand voice and audience fields in the brand kit, used by every generation
- [ ] Test a real generation once an Anthropic API key is added

### Phase 3: analytics (done, `8063ea5`)

- [x] Connect accounts per client on the Accounts page:
    - Sign in with Facebook (Pages and their linked Instagram business accounts) or LinkedIn (Pages you administer), then pick which accounts belong to the client.
    - Or paste a Page access token, which is checked against the account before saving.
- [x] Tokens encrypted with AES-256-GCM (key from `NUXT_SECRET_KEY`) in a table only the server can read
- [x] Daily sync at 06:00 server time (Nitro scheduled task) plus manual refresh. First pull reaches back 90 days (Instagram 30); later pulls redo the last 7. A failing metric is skipped with a note on the account rather than stopping the sync.
- [x] Analytics page: 7, 30 or 90 days, platform filter, five headline numbers compared with the previous period, audience growth chart, reach/impressions/engagements chart, platforms side by side, top 8 posts
- [x] Overview panel with each account's followers and a 30-day impressions chart
- [ ] Test against real LinkedIn and Meta accounts

### Brand kit improvements (done, `2dbfe67`)

- [x] Font dropdown shows each family in its own typeface with only its category. The source filter reads All / Google / Fontshare.
- [x] Custom colour picker (shade area, hue slider, hex field, eyedropper where supported, 8 recent colours) replaces the browser's native input in the brand kit and builder

### Phase 4: content calendar (next)

- [ ] AI generates a content plan from a request (for example, "8 posts for March about our new service")
- [ ] Plan items on a per-client calendar; opening one starts a post in the builder
- [ ] Calendar sync through a private ICS feed for Outlook, Google Calendar and Apple Calendar

### Later

- Scheduling and auto-posting to connected accounts (needs Meta and LinkedIn publishing permissions and app review)
- Team members with roles, and client review links

## Technical architecture

Slides are plain Vue components rendered at their true pixel size, so what you see in the editor is exactly what exports.

| Area | Choice | Notes |
| --- | --- | --- |
| Framework | Nuxt 4, TypeScript | Dev server on port 3100 |
| Database, auth, files | Local Supabase (Postgres, email auth, Storage) | Hosted project later; buckets for brand assets and fonts |
| UI | Tailwind 4 + shadcn-vue, Lucide icons, vue-sonner | Components copied from the L10 app, then restyled |
| Slide rendering | Vue template components at native size, scaled to fit the editor with a CSS transform | One component per template; content stored as JSON per slide |
| PNG export | In-browser capture with `modern-screenshot`, ZIP with `fflate` | No headless browser to host; fonts embedded before capture |
| PDF export | `pdf-lib`, one page per slide image | LinkedIn document carousel format |
| Font catalogue | Fontsource API and Fontshare API, searched through `/api/fonts/catalog` | Previews load lazily into a separate stylesheet so exports stay clean |
| Custom fonts | Upload to Storage, loaded with `@font-face` | .woff2, .otf, .ttf |
| AI | Provider interface in `server/utils/ai`, Claude adapter first (`@anthropic-ai/sdk`) | Key read from server environment; never sent to the browser |
| Content import | `@mozilla/readability` + `linkedom` for URLs, `unpdf` for PDF, `mammoth` for Word | Extracted text saved to the content library |
| Social integrations | `server/utils/social/` (`linkedin.ts`, `meta.ts`, `sync.ts`) | Meta Graph API v25.0, LinkedIn API version 202611 by default |
| Calendar sync (phase 4) | Private ICS feed URL per client | Subscribed from Outlook, Google Calendar or Apple Calendar |

Change from the first plan: PNG export moved from server-side Playwright to in-browser capture. It needs no headless browser on the eventual host and reuses the fonts already loaded in the editor. Playwright stays the fallback if capture fidelity falls short.

### Environment variables

| Variable | Purpose |
| --- | --- |
| `NUXT_AI_ANTHROPIC_API_KEY` | Turns on AI generation |
| `NUXT_SECRET_KEY` | Encrypts social tokens (32+ characters). Changing it means every account must reconnect. |
| `NUXT_META_APP_ID`, `NUXT_META_APP_SECRET` | Enables "Connect with Facebook" |
| `NUXT_LINKEDIN_CLIENT_ID`, `NUXT_LINKEDIN_CLIENT_SECRET` | Enables "Connect with LinkedIn" |
| `NUXT_META_API_VERSION`, `NUXT_LINKEDIN_API_VERSION`, `NUXT_LINKEDIN_SCOPES` | Optional overrides |

## Open items and risks

- [ ] **Anthropic API key:** none yet. AI features stay disabled with a clear message until one is added to `.env`.
- [ ] **Social app credentials:** none yet. Quickest test is pasting the eos Page access token on the Accounts page.
- [ ] **Platform approval:** connecting other clients' Pages needs Meta App Review and LinkedIn Community Management API access, which can take weeks.
- [ ] **API names and versions:** some Meta metric names and the LinkedIn version `202611` are best guesses (moderate confidence) until tested against real accounts.
- [ ] **Font licences:** Fontsource and Fontshare fonts are open-licensed as far as known (moderate confidence). Check each font's licence before using it in paid client work.
- [ ] **Export fidelity:** in-browser capture can drift on some fonts or blend modes. Fallback is server-side Playwright.
- [ ] **Auto-posting:** needs Meta and LinkedIn app review. Not started until export and analytics are stable.
