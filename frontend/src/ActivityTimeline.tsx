import { useEffect, useState } from 'react'

type ActivityPlan = {
  source: string
  arrival: number
  repair_end: number
}

type Delay = {
  occurred_at: number
  previous_plan: ActivityPlan
  new_arrival: number
}

function formatTime(minutes: number) {
  const hour = Math.floor(minutes / 60) % 24
  const minute = String(minutes % 60).padStart(2, '0')
  return `${hour % 12 || 12}:${minute} ${hour < 12 ? 'AM' : 'PM'}`
}

export default function ActivityTimeline({ approved }: {
  approved: ActivityPlan | null | undefined
}) {
  const [delay, setDelay] = useState<Delay | null>()
  const [error, setError] = useState(false)

  useEffect(() => {
    const controller = new AbortController()

    fetch('/api/activity', { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error()
        return response.json()
      })
      .then((result: { delay: Delay | null }) => setDelay(result.delay))
      .catch(() => {
        if (!controller.signal.aborted) setError(true)
      })

    return () => controller.abort()
  }, [])

  return (
    <section aria-labelledby="activity-heading">
      <h3 id="activity-heading">Activity</h3>

      {error && <p role="alert">Could not load activity. Refresh to retry.</p>}
      {!error && delay === undefined && <p role="status">Loading activity…</p>}
      {delay === null && approved === null && <p>No recovery activity yet.</p>}

      {(delay || approved) && (
        <ol>
          {delay && (
            <>
              <li>
                <strong>Original recovery approved</strong>
                <p>{delay.previous_plan.source} · Ready by {formatTime(delay.previous_plan.repair_end)}</p>
              </li>
              <li>
                <strong>{formatTime(delay.occurred_at)} · Courier delay</strong>
                <p>
                  {delay.previous_plan.source} arrival moved from{' '}
                  {formatTime(delay.previous_plan.arrival)} to {formatTime(delay.new_arrival)}.
                </p>
              </li>
            </>
          )}
          {approved && (
            <li>
              <strong>{delay ? 'Revised recovery approved' : 'Recovery approved'}</strong>
              <p>{approved.source} · Ready by {formatTime(approved.repair_end)}</p>
            </li>
          )}
          {delay && approved === null && (
            <li>Revised recovery is awaiting approval.</li>
          )}
        </ol>
      )}
    </section>
  )
}