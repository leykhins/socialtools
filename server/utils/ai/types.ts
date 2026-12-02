import { z } from 'zod'

// What the model returns for a generated post. Nullable instead of optional so the
// structured-output schema stays strict; empty fields are dropped before use.
export const GeneratedSlideSchema = z.object({
  template: z.enum(['cover', 'statement', 'list', 'quote', 'stat', 'image', 'comparison', 'cta']),
  kicker: z.string().nullable(),
  title: z.string().nullable(),
  subtitle: z.string().nullable(),
  body: z.string().nullable(),
  items: z.array(z.string()).nullable(),
  quote: z.string().nullable(),
  author: z.string().nullable(),
  role: z.string().nullable(),
  stat: z.string().nullable(),
  label: z.string().nullable(),
  leftLabel: z.string().nullable(),
  leftItems: z.array(z.string()).nullable(),
  rightLabel: z.string().nullable(),
  rightItems: z.array(z.string()).nullable(),
  button: z.string().nullable(),
})

export const GeneratedPostSchema = z.object({
  title: z.string(),
  caption: z.string(),
  slides: z.array(GeneratedSlideSchema),
})

export type GeneratedPost = z.infer<typeof GeneratedPostSchema>

export interface GeneratePostInput {
  clientName: string
  voice: string | null
  audience: string | null
  ctaText: string | null
  website: string | null
  handle: string | null
  format: 'carousel' | 'single'
  slideCount: number
  platform: 'linkedin' | 'instagram' | 'facebook' | 'any'
  goal: string | null
  brief: string | null
  source: { title: string, url: string | null, body: string } | null
}

/** A text-generation backend. Claude is the default; others can be added behind this interface. */
export interface AiProvider {
  id: string
  label: string
  model: string
  generatePost(input: GeneratePostInput): Promise<GeneratedPost>
}

export class AiNotConfiguredError extends Error {}
export class AiRefusedError extends Error {}
