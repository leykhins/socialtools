import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'
import type { H3Event } from 'h3'
import { serverSupabaseClient, serverSupabaseUser } from '#supabase/server'
import type { Database } from '~~/shared/types/database'

/** Signed-in user plus a Supabase client that acts as them (row-level security applies). */
export async function requireUser(event: H3Event) {
  const user = await serverSupabaseUser(event)
  if (!user) throw createError({ statusCode: 401, statusMessage: 'Sign in to continue.' })
  const db = await serverSupabaseClient<Database>(event)
  return { user, db }
}

function privateAddress(ip: string) {
  if (ip === '::1' || ip.startsWith('fe80:') || ip.startsWith('fc') || ip.startsWith('fd') || ip === '::') return true
  const v4 = ip.startsWith('::ffff:') ? ip.slice(7) : ip
  if (isIP(v4) !== 4) return false
  const [a, b] = v4.split('.').map(Number) as [number, number]
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127)
}

/** Only public http(s) pages, so the importer can't be pointed at internal services. */
export async function assertPublicUrl(raw: string) {
  let url: URL
  try { url = new URL(raw) }
  catch { throw createError({ statusCode: 400, statusMessage: 'That doesn\'t look like a web address.' }) }
  if (!['http:', 'https:'].includes(url.protocol)) throw createError({ statusCode: 400, statusMessage: 'Only http and https links can be imported.' })
  const host = url.hostname.replace(/^\[|\]$/g, '')
  const addresses = isIP(host) ? [host] : (await lookup(host, { all: true }).catch(() => [])).map(a => a.address)
  if (!addresses.length) throw createError({ statusCode: 400, statusMessage: `Couldn't find ${host}. Check the link.` })
  if (addresses.some(privateAddress)) throw createError({ statusCode: 400, statusMessage: 'Links to private or local addresses can\'t be imported.' })
  return url
}

export const MAX_SOURCE_CHARS = 60_000

export function cleanText(s: string) {
  return s.replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').replace(/[ \t]{2,}/g, ' ').trim()
}
