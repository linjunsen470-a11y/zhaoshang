import { createHmac, randomUUID } from 'node:crypto'
import { neon } from '@neondatabase/serverless'
import { after } from 'next/server'

type EventType = 'project_detail_requested' | 'favorite_added' | 'favorite_removed' | 'lead_created'

type AnalyticsEvent = {
  type: EventType
  key?: string | number
  projectId?: string | number | null
  projectTitle?: string | null
  leadType?: string
}

export function recordAnalytics(event: AnalyticsEvent) {
  const url = process.env.NEON_ANALYTICS_DATABASE_URL
  if (!url) return
  // Keep business record IDs out of Neon. Retries of the same action share a key.
  const key = event.key === undefined ? randomUUID()
    : createHmac('sha256', process.env.PAYLOAD_SECRET || url).update(`${event.type}:${event.key}`).digest('hex')
  const at = new Date().toISOString()
  try {
    after(async () => {
      try {
        const sql = neon(url, { fetchOptions: { signal: AbortSignal.timeout(5000), cache: 'no-store' } })
        await sql`INSERT INTO analytics.events
          (event_key, occurred_at, event_type, project_id, project_title, lead_type)
          VALUES (${key}, ${at}, ${event.type}, ${event.projectId ?? null},
                  ${event.projectTitle || null}, ${event.leadType ?? null})
          ON CONFLICT DO NOTHING`
      } catch {
        console.warn('[analytics] write failed', event.type)
      }
    })
  } catch {
    console.warn('[analytics] scheduling failed', event.type)
  }
}
