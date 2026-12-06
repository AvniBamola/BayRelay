import { useEffect, useState } from 'react'

type Offer = {
  source: string
  arrival: number
  cost: number
}

type Plan = Offer & {
  status: 'proposed'
  repair_start: number
  repair_end: number
  routine_start: number
  late_minutes: number
}

type Option = Plan | (Offer & { status: 'rejected'; reason: string })

const DAY = 1440
const OPEN = 540
const SPAN = 480

function clock(minutes: number) {
  const hour = Math.floor(minutes / 60) % 24
  const minute = String(minutes % 60).padStart(2, '0')
  return `${hour % 12 || 12}:${minute} ${hour < 12 ? 'AM' : 'PM'}`
}

function dateTime(minutes: number) {
  return `${minutes >= DAY ? 'Tomorrow, ' : ''}${clock(minutes)}`
}

function Lane({ label, start, end, shade }: {
  label: string
  start: number
  end: number
  shade: string
}) {
  return (
    <div className="schedule-row">
      <strong>{label}</strong>
      <div className="schedule-track">
        <span
          className={`schedule-bar ${shade}`}
          style={{
            left: `${((start - OPEN) / SPAN) * 100}%`,
            width: `${((end - start) / SPAN) * 100}%`,
          }}
        >
          {clock(start)}–{clock(end)}
        </span>
      </div>
    </div>
  )
}

export default function RecoveryStudio() {
  const [options, setOptions] = useState<Option[]>([])
  const [source, setSource] = useState('')
  const [original, setOriginal] = useState(false)
  const [error, setError] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/recovery-options', { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Could not load options')
        return response.json()
      })
      .then(setOptions)
      .catch(() => {
        if (!controller.signal.aborted) setError(true)
      })
    return () => controller.abort()
  }, [])

  const plans = options
    .filter((option): option is Plan => option.status === 'proposed')
    .sort((a, b) =>
      a.late_minutes - b.late_minutes ||
      a.repair_end - b.repair_end ||
      a.cost - b.cost
    )
  const plan = plans.find((option) => option.source === source) ?? plans[0]
  const tomorrow = !original && !!plan && plan.repair_start >= DAY

  return (
    <section className="studio">
      <h2>Recovery Studio</h2>
      <p>Compare demo supplier quotes and the repair slots they make possible.</p>

      {error && <p role="alert">Couldn’t load recovery options.</p>}
      {!error && options.length === 0 && <p role="status">Calculating recovery options…</p>}

      <div className="source-grid">
        {options.map((option) => (
          <button
            key={option.source}
            type="button"
            className="source-card"
            disabled={option.status === 'rejected'}
            aria-pressed={option.source === plan?.source}
            onClick={() => { setSource(option.source); setOriginal(false) }}
          >
            <strong>{option.source}</strong>
            <span>{dateTime(option.arrival)} arrival · ₹{option.cost}</span>
            <span>
              {option.status === 'rejected'
                ? option.reason
                : `Ready ${dateTime(option.repair_end)}`}
            </span>
          </button>
        ))}
      </div>

      {plan && (
        <>
          <div className="schedule-heading">
            <strong>
              {dateTime(plan.repair_end)} estimated completion ·{' '}
              {plan.late_minutes ? 'Misses 4:00 PM pickup' : 'Meets 4:00 PM pickup'}
            </strong>
            <button type="button" onClick={() => setOriginal(!original)}>
              {original ? 'Show proposed schedule' : 'Show original schedule'}
            </button>
          </div>
          <div className="schedule-scroll">
            <div className="schedule">
              <div className="schedule-row">
                <strong>{tomorrow ? 'Tomorrow' : 'Today'}</strong>
                <div className="schedule-hours">
                  {['9 AM', '11 AM', '1 PM', '3 PM', '5 PM'].map((hour) =>
                    <span key={hour}>{hour}</span>
                  )}
                </div>
              </div>
              {!tomorrow && <Lane label="RO-1041 · Fixed" start={540} end={660} shade="fixed" />}
              {!tomorrow && (
                <Lane label="RO-1043 · Routine" start={original ? 780 : plan.routine_start}
                  end={(original ? 780 : plan.routine_start) + 60} shade="routine" />
              )}
              <Lane label="RO-1042 · Pump" start={original ? 600 : plan.repair_start % DAY}
                end={original ? 720 : plan.repair_end % DAY} shade="pump" />
            </div>
          </div>
        </>
      )}
    </section>
  )
}