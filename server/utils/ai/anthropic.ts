import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import type { AiProvider, GeneratePostInput } from './types'
import { AiRefusedError, GeneratedPostSchema } from './types'

const MODEL = 'claude-opus-5-5'

// Kept byte-stable so it can be cached; everything that varies goes in the user message.
const SYSTEM = `You write social media posts and carousels for brands, working inside a design tool.
The tool renders each slide from a fixed layout, so you choose a layout per slide and fill only its fields.

Layouts and the fields each one uses:
- cover: kicker (2-4 words), title (under 60 characters), subtitle (one sentence). Opens a carousel.
- statement: title (one idea, under 90 characters), body (1-2 sentences, under 180 characters).
- list: title (under 50 characters), items (3-5 points, each under 55 characters).
- quote: quote (under 140 characters), author, role. Only quote real people named in the source; never invent quotes or attributions.
- stat: stat (the number with its unit, under 10 characters), label (what it measures, under 40 characters), body (context, one sentence). Only use numbers stated in the source or brief; never invent statistics.
- comparison: title, leftLabel, leftItems (2-4), rightLabel, rightItems (2-4). Left is the recommended option.
- image: title (caption headline), body (one sentence). Use only when the brief asks for a photo slide.
- cta: title (under 60 characters), body (one sentence), button (2-4 words). Closes a carousel.
Set every field a layout does not use to null.

How to write:
- One idea per slide. Slides are read on a phone in a few seconds each, so keep text short and concrete.
- Carousels open with a cover that makes the reader want to swipe, build through the middle, and end with a cta.
- Write like a person who knows the subject: plain words, active voice, specific details from the source. No hype, buzzwords, emoji, or exclamation marks unless the brand voice calls for them.
- Use sentence case. Do not use em dashes.
- Write in Canadian English unless the source or brief is in another language.
- When reworking a source, keep its facts accurate and do not add claims it does not support.

The caption goes under the post: 2-4 short paragraphs that add context the slides leave out, then a clear next step, then 3-6 relevant hashtags on the last line. Keep LinkedIn captions under 1,300 characters and Instagram captions under 2,000.
The title is an internal name for the post (under 60 characters).`

const PLATFORM: Record<GeneratePostInput['platform'], string> = {
  linkedin: 'LinkedIn',
  instagram: 'Instagram',
  facebook: 'Facebook',
  any: 'LinkedIn, Instagram and Facebook',
}

function userMessage(i: GeneratePostInput) {
  const lines = [
    `Brand: ${i.clientName}`,
    i.voice ? `Brand voice: ${i.voice}` : null,
    i.audience ? `Audience: ${i.audience}` : null,
    i.ctaText ? `Preferred call to action: ${i.ctaText}` : null,
    i.website ? `Website: ${i.website}` : null,
    i.handle ? `Social handle: ${i.handle}` : null,
    `Platform: ${PLATFORM[i.platform]}`,
    i.format === 'carousel'
      ? `Format: a carousel of exactly ${i.slideCount} slides.`
      : 'Format: a single-image post, so exactly 1 slide (a statement, stat or quote layout).',
    i.goal ? `Goal of the post: ${i.goal}` : null,
    i.brief ? `Brief from the marketer:\n${i.brief}` : null,
  ].filter(Boolean)

  if (i.source) {
    lines.push(
      '',
      'Turn the following existing content into the post. Pick the strongest ideas for this format rather than summarizing everything.',
      `<source title="${i.source.title.replaceAll('"', '\'')}"${i.source.url ? ` url="${i.source.url}"` : ''}>`,
      i.source.body,
      '</source>',
    )
  }
  return lines.join('\n')
}

export function anthropicProvider(apiKey: string | undefined): AiProvider {
  const client = new Anthropic(apiKey ? { apiKey } : {})
  return {
    id: 'anthropic',
    label: 'Claude',
    model: MODEL,
    async generatePost(input) {
      const response = await client.beta.messages.parse({
        model: MODEL,
        max_tokens: 16000,
        // Refusals are rare for marketing copy; the server-side fallback retries on another model if one happens.
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'medium', format: betaZodOutputFormat(GeneratedPostSchema) },
        system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
        messages: [{ role: 'user', content: userMessage(input) }],
      })
      if (response.stop_reason === 'refusal') {
        throw new AiRefusedError(response.stop_details?.explanation ?? 'The model declined this request.')
      }
      if (response.stop_reason === 'max_tokens') throw new Error('The response was cut off. Try fewer slides or a shorter source.')
      if (!response.parsed_output) throw new Error('The model returned an unexpected format. Try again.')
      return response.parsed_output
    },
  }
}
