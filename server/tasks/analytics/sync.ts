import { serviceDb, syncConnection } from '../../utils/social/sync'

/** Daily: refresh every connected account that isn't waiting on a reconnect. */
export default defineTask({
  meta: { name: 'analytics:sync', description: 'Pull the latest numbers for all connected social accounts' },
  async run() {
    const db = serviceDb()
    const { data, error } = await db.from('social_connections').select('id').neq('status', 'expired')
    if (error) throw new Error(`Couldn't list connections: ${error.message}`)
    let synced = 0
    const failed: string[] = []
    // One at a time, to stay well inside the platforms' rate limits.
    for (const c of data ?? []) {
      try {
        const r = await syncConnection(db, c.id)
        if (r.ok) synced++
        else failed.push(`${c.id}: ${r.error}`)
      }
      catch (e) {
        failed.push(`${c.id}: ${(e as Error).message}`)
      }
    }
    return { result: { synced, failed } }
  },
})
