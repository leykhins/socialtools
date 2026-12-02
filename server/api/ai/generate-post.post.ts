import { z } from 'zod'
import Anthropic from '@anthropic-ai/sdk'
import { AiNotConfiguredError, AiRefusedError, useAi } from '~~/server/utils/ai'

const Body = z.object({
  clientId: z.string().uuid(),
  sourceId: z.string().uuid().nullish(),
  brief: z.string().max(4000).nullish(),
  goal: z.string().max(300).nullish(),
  format: z.enum(['carousel', 'single']),
  slideCount: z.number().int().min(3).max(10).default(6),
  platform: z.enum(['linkedin', 'instagram', 'facebook', 'any']).default('any'),
})

export default defineEventHandler(async (event) => {
  const { db } = await requireUser(event)
  const body = Body.parse(await readBody(event))
  if (!body.sourceId && !body.brief?.trim()) throw createError({ statusCode: 400, statusMessage: 'Choose saved content or write a brief.' })

  // Row-level security means these return nothing for clients the user can't access.
  const [{ data: client }, { data: kit }, source] = await Promise.all([
    db.from('clients').select('name').eq('id', body.clientId).maybeSingle(),
    db.from('brand_kits').select('voice, audience, cta_text, website, handle').eq('client_id', body.clientId).maybeSingle(),
    body.sourceId ? db.from('sources').select('title, url, body').eq('id', body.sourceId).eq('client_id', body.clientId).maybeSingle() : Promise.resolve({ data: null }),
  ])
  if (!client) throw createError({ statusCode: 404, statusMessage: 'Client not found.' })
  if (body.sourceId && !source.data) throw createError({ statusCode: 404, statusMessage: 'That saved content no longer exists.' })

  try {
    const ai = useAi()
    const post = await ai.generatePost({
      clientName: client.name,
      voice: kit?.voice ?? null,
      audience: kit?.audience ?? null,
      ctaText: kit?.cta_text ?? null,
      website: kit?.website ?? null,
      handle: kit?.handle ?? null,
      format: body.format,
      slideCount: body.format === 'single' ? 1 : body.slideCount,
      platform: body.platform,
      goal: body.goal ?? null,
      brief: body.brief ?? null,
      source: source.data ?? null,
    })
    return { ...post, model: ai.model }
  }
  catch (e) {
    if (e instanceof AiNotConfiguredError) throw createError({ statusCode: 503, statusMessage: e.message })
    if (e instanceof AiRefusedError) throw createError({ statusCode: 422, statusMessage: `The AI declined this request: ${e.message}` })
    if (e instanceof Anthropic.AuthenticationError) throw createError({ statusCode: 503, statusMessage: 'The Anthropic API key was rejected. Check NUXT_AI_ANTHROPIC_API_KEY in .env.' })
    if (e instanceof Anthropic.RateLimitError) throw createError({ statusCode: 429, statusMessage: 'The AI is busy right now. Wait a minute and try again.' })
    console.error('[ai] generate-post failed', e)
    throw createError({ statusCode: 502, statusMessage: e instanceof Error ? e.message : 'Generation failed. Try again.' })
  }
})
