import { z } from 'zod'
import { Readability } from '@mozilla/readability'
import { parseHTML } from 'linkedom'

const Body = z.object({ clientId: z.string().uuid(), url: z.string().min(4).max(2000) })

/** Fetches a public article, keeps its readable text, and saves it to the client's content library. */
export default defineEventHandler(async (event) => {
  const { db } = await requireUser(event)
  const { clientId, url: raw } = Body.parse(await readBody(event))
  const url = await assertPublicUrl(raw.trim())

  let html: string
  try {
    const res = await fetch(url, {
      redirect: 'manual',
      signal: AbortSignal.timeout(15_000),
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; socialtools content importer)', accept: 'text/html,application/xhtml+xml' },
    })
    // Follow at most one redirect, and only to another public address.
    const final = res.status >= 300 && res.status < 400 && res.headers.get('location')
      ? await fetch(await assertPublicUrl(new URL(res.headers.get('location')!, url).toString()), { redirect: 'error', signal: AbortSignal.timeout(15_000) })
      : res
    if (!final.ok) throw createError({ statusCode: 400, statusMessage: `The page returned ${final.status}. Check the link, or paste the text instead.` })
    if (!(final.headers.get('content-type') ?? '').includes('html')) throw createError({ statusCode: 400, statusMessage: 'That link isn\'t a web page. Upload the file instead.' })
    html = (await final.text()).slice(0, 3_000_000)
  }
  catch (e) {
    if ((e as { statusCode?: number }).statusCode) throw e
    throw createError({ statusCode: 400, statusMessage: 'Couldn\'t load that page. It may block automated readers; paste the text instead.' })
  }

  const { document } = parseHTML(html)
  const article = new Readability(document as never).parse()
  const text = cleanText(article?.textContent ?? '')
  if (text.length < 200) throw createError({ statusCode: 422, statusMessage: 'Couldn\'t find an article on that page. Paste the text instead.' })

  const body = text.slice(0, MAX_SOURCE_CHARS)
  const { data, error } = await db.from('sources').insert({
    client_id: clientId,
    kind: 'url',
    title: (article?.title || url.hostname).slice(0, 200),
    url: url.toString(),
    body,
    word_count: body.split(/\s+/).length,
  }).select('id, title, kind, url, word_count, created_at').single()
  if (error) throw createError({ statusCode: 403, statusMessage: error.message })
  return data
})
