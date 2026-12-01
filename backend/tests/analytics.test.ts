import test from 'node:test'
import assert from 'node:assert/strict'
import nextServer from 'next/server'
import { neonConfig } from '@neondatabase/serverless'
import { recordAnalytics } from '../lib/analytics'

test('business event reporting is optional, deferred, idempotent on replay and tolerates Neon failure', async t => {
  const originalURL = process.env.NEON_ANALYTICS_DATABASE_URL
  const originalFetch = neonConfig.fetchFunction
  t.after(() => {
    if (originalURL === undefined) delete process.env.NEON_ANALYTICS_DATABASE_URL
    else process.env.NEON_ANALYTICS_DATABASE_URL = originalURL
    neonConfig.fetchFunction = originalFetch
  })
  const scheduled: Array<() => Promise<void>> = []
  t.mock.method(nextServer, 'after', (cb: () => Promise<void>) => scheduled.push(cb))
  delete process.env.NEON_ANALYTICS_DATABASE_URL
  recordAnalytics({ type: 'lead_created', key: 42, leadType: 'leasing' })
  assert.equal(scheduled.length, 0)

  process.env.NEON_ANALYTICS_DATABASE_URL = 'postgresql://analytics_writer:test@ep-test.example.invalid/neondb'
  const writes: Array<{ query: string; params: unknown[] }> = []
  neonConfig.fetchFunction = async (_url: unknown, options: RequestInit) => {
    writes.push(JSON.parse(String(options.body)))
    return Response.json({ fields: [], rows: [], rowCount: 1, command: 'INSERT' })
  }
  recordAnalytics({ type: 'lead_created', key: 42, leadType: 'leasing' })
  recordAnalytics({ type: 'favorite_added', key: 42, projectId: 7 })
  recordAnalytics({ type: 'favorite_added', key: 42, projectId: 7 })
  recordAnalytics({ type: 'favorite_removed', key: 42, projectId: 7 })
  recordAnalytics({ type: 'project_detail_requested', projectId: 7 })
  recordAnalytics({ type: 'project_detail_requested', projectId: 7 })
  assert.equal(writes.length, 0)
  assert.equal(scheduled.length, 6)
  for (const work of scheduled.splice(0)) await work()
  assert.equal(writes.length, 6)
  assert.match(writes[0].query, /ON CONFLICT DO NOTHING/)
  const business = writes.map(write => write.params)
  assert.deepEqual(business[0].slice(2), ['lead_created', null, null, 'leasing'])
  assert.match(String(business[0][0]), /^[0-9a-f]{64}$/)
  assert.notEqual(business[0][0], business[1][0])
  assert.equal(business[1][0], business[2][0])
  assert.notEqual(business[2][0], business[3][0])
  assert.notEqual(business[4][0], business[5][0])

  const warning = t.mock.method(console, 'warn', () => {})
  neonConfig.fetchFunction = async () => { throw new Error('do not log secrets') }
  recordAnalytics({ type: 'project_detail_requested', projectId: 7 })
  await scheduled[0]()
  assert.deepEqual(warning.mock.calls[0].arguments, ['[analytics] write failed', 'project_detail_requested'])
})
