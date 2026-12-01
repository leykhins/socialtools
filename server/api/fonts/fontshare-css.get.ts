// Proxies Fontshare's CSS so the rules can live in a same-origin <style> element,
// which the PNG exporter can read and embed.
export default defineEventHandler(async (event) => {
  const { slug, weight } = getQuery(event)
  if (typeof slug !== 'string' || !/^[a-z0-9-]+$/.test(slug)) throw createError({ statusCode: 400, statusMessage: 'Bad font slug' })
  const w = Number(weight) || 400
  const css = await $fetch<string>(`https://api.fontshare.com/v2/css?f[]=${slug}@${w}&display=block`, { responseType: 'text' })
  setHeader(event, 'content-type', 'text/css; charset=utf-8')
  setHeader(event, 'cache-control', 'public, max-age=86400')
  return css.replaceAll('url(\'//', 'url(\'https://')
})
