import { clock, dateTime, DAY, FIXED_WORKSHOP_SLOT, pickupTiming, PICKUP, ROUTINE_DURATION, rupees } from './recoveryPlan'
import type { Plan } from './recoveryPlan'
import './RecoveryTimeline.css'

const OPEN = 540
const CLOSE = 1020
const ROUTINE_BOOKING = 780
const FIXED_JOB = { label: 'RO-1041 · Fixed job', ...FIXED_WORKSHOP_SLOT, tone: 'fixed' } as const

type TimelineItem = {
  label: string
  start: number
  end?: number
  tone: 'fixed' | 'routine' | 'delivery' | 'repair' | 'blocked'
  detail?: string
}

function slot(start: number, end: number) {
  return `${clock(start)}–${clock(end)}`
}

function duration(total: number) {
  const hours = Math.floor(total / 60)
  const minutes = total % 60
  return [hours && `${hours} hr`, minutes && `${minutes} min`].filter(Boolean).join(' ')
}

function TimelineDay({ items, offset }: { items: TimelineItem[]; offset: number }) {
  const day = offset === 0 ? 'Today' : 'Tomorrow'
  const end = Math.max(CLOSE, Math.ceil(Math.max(...items.map((item) => (item.end ?? item.start) - offset)) / 60) * 60)
  const percent = (minute: number) => `${((minute - OPEN) / (end - OPEN)) * 100}%`
  const ticks = Array.from({ length: Math.ceil((end - OPEN) / 120) }, (_, index) => OPEN + index * 120)
  ticks.push(end)
  const deadline = offset === 0 ? percent(PICKUP) : undefined

  return (
    <section className="recovery-day" aria-label={day + ' workshop timeline'}>
      <div className="recovery-day-heading">
        <h4>{day}</h4>
        {deadline && <span className="recovery-deadline-key">{clock(PICKUP)} pickup</span>}
      </div>
      <div className="recovery-track-scroll" role="region" aria-label={day + ' schedule chart'} tabIndex={0}>
        <div className="recovery-tracks">
          <div className="recovery-track-row recovery-time-axis" aria-hidden="true">
            <span>Activity</span>
            <div>
              {ticks.map((minute, index) => (
                <span key={minute} style={{ left: percent(minute) }} data-edge={index === 0 ? 'start' : index === ticks.length - 1 ? 'end' : undefined}>
                  {clock(minute).replace(':00', '')}
                </span>
              ))}
            </div>
          </div>
          {items.map((item) => (
            <div className="recovery-track-row" key={item.label} data-tone={item.tone}>
              <div className="recovery-track-label">
                <strong>{item.label}</strong>
                <small>{item.detail ? item.detail + ' · ' : ''}{item.end === undefined ? clock(item.start) : slot(item.start, item.end)}</small>
              </div>
              <div className="recovery-track" aria-hidden="true">
                {ticks.slice(1, -1).map((minute) => <span className="recovery-track-tick" key={minute} style={{ left: percent(minute) }} />)}
                {deadline && <span className="recovery-track-deadline" style={{ left: deadline }} />}
                {item.end === undefined ? (
                  <span className="recovery-track-marker" style={{ left: percent(item.start - offset) }} />
                ) : (
                  <span className="recovery-track-bar" style={{ left: percent(item.start - offset), width: percent(OPEN + item.end - item.start) }} />
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export default function RecoveryTimeline({ plan, original, originalSupplier }: {
  plan: Plan
  original: boolean
  originalSupplier: Plan | undefined
}) {
  const forecast = original ? originalSupplier : plan
  const routineStart = original ? ROUTINE_BOOKING : plan.routine_start
  const routineMoved = routineStart !== ROUTINE_BOOKING
  const buffer = forecast ? PICKUP - forecast.repair_end : undefined
  const tone = buffer === undefined ? undefined : buffer > 0 ? 'good' : buffer === 0 ? 'tight' : 'late'
  const items: TimelineItem[] = [
    FIXED_JOB,
    { label: 'RO-1043 · Routine service', start: routineStart, end: routineStart + ROUTINE_DURATION, tone: 'routine' },
  ]

  if (original) {
    items.push({ label: 'RO-1042 · Original repair', start: 600, end: 720, tone: 'blocked', detail: 'Missing part' })
  }

  if (forecast) {
    items.push(
      { label: 'CP-210 · Delivery ETA', start: forecast.arrival, tone: 'delivery' },
      { label: 'RO-1042 · Pump repair', start: forecast.repair_start, end: forecast.repair_end, tone: 'repair' },
    )
  }

  const today = items.filter((item) => item.start < DAY)
  const tomorrow = items.filter((item) => item.start >= DAY)

  return (
    <div className="recovery-timeline">
      <div className="recovery-view-title">
        <strong>{original ? 'Original booking' : plan.source}</strong>
        {forecast && <span className="recovery-pickup-chip" data-outcome={tone}>{pickupTiming(forecast)}</span>}
      </div>
      {forecast && (
        <dl className="recovery-timing">
          <div data-tone="delivery">
            <dt>Part arrival</dt>
            <dd>{dateTime(forecast.arrival)}<small>{original ? forecast.source + ' · ' : ''}{rupees.format(forecast.cost)} delivery</small></dd>
          </div>
          <div data-tone="repair">
            <dt>Estimated ready</dt>
            <dd>{dateTime(forecast.repair_end)}<small>{duration(forecast.repair_end - forecast.repair_start)} workshop slot</small></dd>
          </div>
          <div data-tone="pickup">
            <dt>Promised pickup</dt>
            <dd>{clock(PICKUP)}<small>Today</small></dd>
          </div>
        </dl>
      )}

      <div className="recovery-days">
        <TimelineDay items={today} offset={0} />
        {tomorrow.length > 0 && <TimelineDay items={tomorrow} offset={DAY} />}
      </div>

      <section className="recovery-impact" aria-labelledby="recovery-impact-title">
        <h4 id="recovery-impact-title">Impact on workshop jobs</h4>
        <ul>
          <li data-tone="fixed">
            <strong>RO-1041 · Fixed job</strong>
            <span>Keeps its {slot(FIXED_JOB.start, FIXED_JOB.end)} slot and its reserved coolant pump.</span>
          </li>
          <li data-tone="routine">
            <strong>RO-1043 · Routine service</strong>
            <span>{routineMoved
              ? `Moves from ${slot(ROUTINE_BOOKING, ROUTINE_BOOKING + ROUTINE_DURATION)} to ${slot(routineStart, routineStart + ROUTINE_DURATION)}.`
              : `Keeps its ${slot(ROUTINE_BOOKING, ROUTINE_BOOKING + ROUTINE_DURATION)} slot.`}</span>
          </li>
          {original ? (
            <li data-tone="blocked">
              <strong>RO-1042 · Original slot blocked</strong>
              <span>The pump is unavailable for the {slot(600, 720)} booking.{forecast ? ' The original supplier pushes the repair to tomorrow.' : ''}</span>
            </li>
          ) : (
            <li data-tone="delivery">
              <strong>RO-1042 · Delivery to repair</strong>
              <span>{dateTime(plan.repair_start)} workshop start, {duration(plan.repair_start - plan.arrival)} after the delivery ETA.</span>
            </li>
          )}
        </ul>
      </section>
    </div>
  )
}
