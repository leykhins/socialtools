import { serviceDb, syncConnection } from '../../../utils/social/sync'

/** Pull fresh numbers for one connected account now. */
export default defineEventHandler(async (event) => {
  const { db } = await requireUser(event)
  const id = getRouterParam(event, 'id') ?? ''
  // Row-level security only returns connections this user can reach.
  const { data } = await db.from('social_connections').select('id').eq('id', id).maybeSingle()
  if (!data) throw createError({ statusCode: 404, statusMessage: 'Connection not found.' })
  return syncConnection(serviceDb(event), id)
})
