import { describe, expect, it } from 'vitest'
import { backfillFollowers, mergeDays } from '../server/utils/social/types'

describe('mergeDays', () => {
  it('combines rows for the same day and sorts them', () => {
    const out = mergeDays([
      { day: '2026-11-02', impressions: 50 },
      { day: '2026-11-01', follower_gain: 3 },
      { day: '2026-11-02', follower_gain: 1, impressions: null },
    ])
    expect(out).toEqual([
      { day: '2026-11-01', follower_gain: 3 },
      { day: '2026-11-02', impressions: 50, follower_gain: 1 },
    ])
  })
})

describe('backfillFollowers', () => {
  it('works totals back from today using daily gains', () => {
    const out = backfillFollowers([
      { day: '2026-11-01', follower_gain: 2 },
      { day: '2026-11-02', follower_gain: 5 },
      { day: '2026-11-03', follower_gain: 1 },
    ], 100)
    expect(out.map(d => [d.day, d.followers])).toEqual([['2026-11-01', 94], ['2026-11-02', 99], ['2026-11-03', 100]])
  })

  it('leaves days alone without a current total', () => {
    const days = [{ day: '2026-11-01', follower_gain: 2 }]
    expect(backfillFollowers(days, null)).toBe(days)
  })
})
