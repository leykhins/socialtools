# socialtools spec and progress

As of 2026-12-07. Source: the "socialtools spec" doc (https://claude.ai/artifact/EiRJyRSVVVjyfX6adFXTgd, rev 8, dated 2026-12-01) and the git history of this repo. Where the build differs from the original spec, this file notes it.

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
| Slide | Post | Order, template key, content fields (JSON), background, per-slide overrides. **Planned:** an ordered list of layers (text, image, logo, shape) with position, size, rotation and style; the template key records the starting layout | 1, refresh |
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

### Editor and UI/UX refresh (in progress, agreed 2026-12-07)

Two pieces of work, done in this order: a Canva-style slide editor first, because it changes the slide data model, then a UI/UX refresh across the other pages. The light table concept, fern green, Schibsted Grotesk and crop marks all stay. The changes are to layout and interaction, not a rebrand.

References come from Mobbin (web screens, searched 2026-12-07) and are linked under each item. Gradient banners, purple upgrade banners and decorative illustrations seen in some references are deliberately left out, because they work against "neutral chrome, the client's colours stand out".

Testing uses a local test account on `localhost:3100`, recorded in a seed file, with sample client data so pages aren't empty.

#### Part 1: Canva-style editor (free-form layers)

Slides move from fixed templates, where text flows into set positions, to free-form layers you can select, move and resize.

- [ ] **Layer model.** Each slide holds an ordered list of layers: text, image, logo and shape. Every layer has a position, size, rotation, stacking order, and locked and hidden flags. Text layers carry their own font, size, weight, colour, alignment, line height and letter spacing, defaulting to the post theme and brand kit. Colours keep the `brand:<id>` references so layers follow brand kit changes.
- [ ] **Templates become starting layouts.** The 8 templates (cover, statement, list, quote, stat, image, comparison, call to action) and AI generation produce a starting set of layers instead of a fixed layout. The template field forms in the inspector are replaced by layer editing.
- [ ] **Existing slides convert** to layers the first time they are opened, so nothing already built is lost.
- [ ] **Direct manipulation on the canvas:**
    - Click to select, Shift-click for several, drag on empty space to box-select
    - Drag to move, with snap guides to the slide edges, centre lines and other layers
    - Handles to resize (text boxes reflow; images keep their ratio unless Shift is held) and a handle to rotate
    - Double-click a text layer to edit its text in place
    - Arrow keys nudge by 1 px (10 px with Shift); Delete removes; Ctrl+D duplicates; Ctrl+C / Ctrl+V copy and paste between slides
    - Undo and redo (Ctrl+Z / Ctrl+Shift+Z) for every change
- [ ] **Floating toolbar** above the selected layer, like Canva: font, size, bold, alignment, colour for text; replace and crop for images; arrange (forward, back), duplicate and delete for everything.
- [ ] **Add panel:** add a heading, subheading, body text, image from the library, logo, or shape (rectangle, circle, line).
- [ ] **Layers list** in the inspector to reorder, lock, hide and rename layers.
- [ ] **Slide-level controls:** a floating bar by the selected slide (duplicate, move earlier or later, delete), clearer numbers in the slide strip, and a zoom control (fit, 50%, 100%) in a quiet footer. Crop marks stay the selected state.
- [ ] **Export unchanged in principle:** slides still render as Vue components at true pixel size, so PNG, ZIP and PDF export keep working. Selection handles and guides never appear in exports.

References: [Canva editor](https://mobbin.com/screens/1b26223a-6a00-4623-9a43-d92a0eeab39b?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) (floating text toolbar, filmstrip, zoom footer), [Magnific](https://mobbin.com/screens/36cc44fd-c1e4-44c8-ab4c-4eba31654aac?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) (add-text panel, toolbar on selection), [Pitch](https://mobbin.com/screens/c0846d3f-2814-410d-972a-9b7d168ccdf7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) and [Figma Slides](https://mobbin.com/screens/e5c8269e-ec56-4c3e-b94e-fb46dc326314?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) (slide strip, floating slide bar, inspector), [Dribbble](https://mobbin.com/screens/1f19449b-1e17-4fed-9afa-8f5fb4167de8?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) (actions attached to the selected slide).

#### Part 2: UI/UX refresh

- [ ] **Rail.** Group navigation under small headings: *Make* (Studio, Content, Library), *Measure* (Analytics, Accounts) and *Brand*. Add a "New post" button under the client switcher. The switcher shows a small strip of the client's own brand colours instead of slate initials, so it's always clear whose studio is open. References: [Assembly](https://mobbin.com/screens/a8679e77-e298-4405-9af4-f63d418d3f02?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Buffer](https://mobbin.com/screens/a6d72867-2505-4f41-84e6-f55dbbc3d03a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp).
- [ ] **Overview.** One row per connected account (platform, followers, 30-day sparkline, impressions, change) instead of one combined chart. A "Pick up where you left off" strip of draft posts. The brand kit checklist becomes a slim progress bar that disappears once setup is done. References: [Buffer home](https://mobbin.com/screens/a6d72867-2505-4f41-84e6-f55dbbc3d03a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Semrush social dashboard](https://mobbin.com/screens/69dd0c32-35a5-4104-b8db-9baa3c515156?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp).
- [ ] **Analytics.** Headline numbers become clickable and choose what the main chart shows, instead of several charts. The period dropdown becomes a segmented control (7, 30, 90 days). Every change shows what it's compared against ("from 47,201"). References: [X analytics](https://mobbin.com/screens/f7e7f3ea-3963-49f5-8d04-a01703d7e6f2?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Later](https://mobbin.com/screens/fd51fa4e-8aef-48c0-ab92-21a0436f41d7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Threads insights](https://mobbin.com/screens/a1320a9e-b29b-4fe2-a55b-87ba9aad1910?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp).
- [ ] **Brand kit.** The page opens with an identity sheet: a live sample cover slide in the client's kit next to a specimen of the colours and fonts, updating as you edit. Editing sections sit below and collapse. References: [Bloom](https://mobbin.com/screens/a2dc93ff-92a0-4930-a3c2-25d7bc28474e?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [AirOps](https://mobbin.com/screens/fa709db6-3eba-45ef-9170-0836b887fd26?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Air](https://mobbin.com/screens/88f57342-b579-4cdb-9400-4a545e110f24?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp).
- [ ] **Studio.** A status filter (draft, ready, exported) beside the project chips, and a format badge and "edited 2 days ago" on each post thumbnail. Reference: [Semrush Social Poster](https://mobbin.com/screens/f3e00de8-1c05-4a08-80c1-3ed4a4b3f537?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp).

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
- [ ] **Slide conversion:** converting template slides to layers must keep every existing post looking the same. Check a sample of each template before and after, and keep the template content so a conversion can be redone if needed.
- [ ] **Export of free-form layers:** rotated text and layered images are new for in-browser capture. Test PNG and PDF export of rotated and overlapping layers early.
