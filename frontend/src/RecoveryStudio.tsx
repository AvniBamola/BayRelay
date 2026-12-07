import { useEffect, useState } from 'react'
import ActivityTimeline from './ActivityTimeline'
import CustomerUpdate from './CustomerUpdate'
import DeliveryStatus from './DeliveryStatus'
import SupplierNotePanel from './SupplierNotePanel'

export type RecoveryView = 'suppliers' | 'recovery' | 'approvals' | 'customer' | 'activity'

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
const PICKUP = 960

function clock(minutes: number) {
  const hour = Math.floor(minutes / 60) % 24
  const minute = String(minutes % 60).padStart(2, '0')
  return `${hour % 12 || 12}:${minute} ${hour < 12 ? 'AM' : 'PM'}`
}

function dateTime(minutes: number) {
  return `${minutes >= DAY ? 'Tomorrow, ' : ''}${clock(minutes)}`
}

function pickupTiming(plan: Plan) {
  const buffer = PICKUP - plan.repair_end

  if (buffer < 0) return `${-buffer} min after pickup`
  if (buffer === 0) return 'exactly at pickup'
  return `${buffer} min before pickup`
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

export default function RecoveryStudio({ view }: { view: RecoveryView }) {
  const [options, setOptions] = useState<Option[]>([])
  const [source, setSource] = useState('')
  const [original, setOriginal] = useState(false)
  const [error, setError] = useState(false)
  const [approved, setApproved] = useState<Plan | null | undefined>(undefined)
  const [saving, setSaving] = useState(false)
  const [approvalError, setApprovalError] = useState('')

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

  useEffect(() => {
    const controller = new AbortController()

    fetch('/api/approval', { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Could not load the saved approval.')
        return response.json()
      })
      .then(setApproved)
      .catch(() => {
        if (!controller.signal.aborted) {
          setApprovalError('Could not load the saved approval. Refresh to retry.')
        }
      })

    return () => controller.abort()
  }, [])

  async function approve(selected: Plan) {
    setSaving(true)
    setApprovalError('')

    try {
      const response = await fetch('/api/approval', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source: selected.source }),
      })
      const result = await response.json()

      if (!response.ok) {
        setApprovalError(result.detail ?? 'Could not approve this plan.')
        return
      }

      setApproved(result)
    } catch {
      setApprovalError('Could not reach the server. Refresh to check the saved approval.')
    } finally {
      setSaving(false)
    }
  }

  async function runDemoAction(action: 'west-delay' | 'reset', arrival?: number) {
    setSaving(true)
    setApprovalError('')

    try {
      const response = await fetch(`/api/demo/${action}`, {
        method: 'POST',
        ...(arrival === undefined ? {} : {
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ arrival }),
        }),
      })

      if (!response.ok) {
        const result = await response.json()
        throw new Error(result.detail ?? 'The demo action failed.')
      }

      window.location.reload()
    } catch (error) {
      setApprovalError(error instanceof Error ? error.message : 'The demo action failed.')
      setSaving(false)
    }
  }

  function selectSource(nextSource: string) {
    setSource(nextSource)
    setOriginal(false)
  }

  const westOffer = options.find((option) => option.source === 'West Branch')
  const westDelayed = (westOffer?.arrival ?? 720) > 720
  const plans = options
    .filter((option): option is Plan => option.status === 'proposed')
    .sort((a, b) =>
      a.late_minutes - b.late_minutes ||
      a.repair_end - b.repair_end ||
      a.cost - b.cost
    )
  const plan = plans.find((option) => option.source === (source || approved?.source)) ?? plans[0]
  const recommended = plans[0]
  const otherBranch = plans.find(
    (option) =>
      option.source !== recommended?.source &&
      (option.source === 'West Branch' || option.source === 'East Branch'),
  )
  const feeDifference = (recommended?.cost ?? 0) - (otherBranch?.cost ?? 0)
  const tomorrow = !original && !!plan && plan.repair_start >= DAY
  const needsOptions = view === 'suppliers' || view === 'recovery' || view === 'approvals'

  return (
    <div className="studio" style={{ borderTop: 0, marginTop: 0, paddingTop: 0 }}>
      {approvalError && <p role="alert">{approvalError}</p>}
      {needsOptions && error && <p role="alert">Couldn’t load recovery options.</p>}
      {needsOptions && !error && options.length === 0 && (
        <p role="status">Calculating recovery options…</p>
      )}

      <div hidden={view !== 'suppliers'}>
        <SupplierNotePanel
          canApply={!westDelayed && approved?.source === 'West Branch'}
          saving={saving}
          onApply={(arrival) => void runDemoAction('west-delay', arrival)}
        />
        <div className="source-grid">
          {options.map((option) => (
            <button
              key={option.source}
              type="button"
              className="source-card"
              disabled={option.status === 'rejected'}
              aria-pressed={option.source === plan?.source}
              onClick={() => selectSource(option.source)}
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
        {plan && <p><a href="#recovery">Review selected schedule</a></p>}
      </div>

      {view === 'recovery' && (
        <>
          <div className="schedule-heading">
            <button
              type="button"
              disabled={saving || westDelayed || approved?.source !== 'West Branch'}
              onClick={() => void runDemoAction('west-delay')}
            >
              Simulate courier delay
            </button>
            <button
              type="button"
              disabled={saving || (!approved && !westDelayed)}
              onClick={() => void runDemoAction('reset')}
            >
              Reset demo
            </button>
          </div>

          {westDelayed && westOffer && (
            <div role="status">
              <span className="badge">10:30 AM · Courier delay</span>
              <p>West moved its arrival from noon to {dateTime(westOffer.arrival)}.</p>
            </div>
          )}

          {recommended && otherBranch && (
            <div>
              <strong>Recommended · {recommended.source}</strong>
              <p>
                {recommended.source} is ready at {dateTime(recommended.repair_end)}
                {' · '}{pickupTiming(recommended)}.
                {' '}{otherBranch.source} is ready at {dateTime(otherBranch.repair_end)}
                {' · '}{pickupTiming(otherBranch)}.
                {' '}
                {feeDifference === 0
                  ? 'Both have the same delivery fee.'
                  : `${recommended.source} costs ₹${Math.abs(feeDifference)} ${
                    feeDifference > 0 ? 'more' : 'less'
                  } for delivery.`}
              </p>
            </div>
          )}

          {plan && (
            <>
              <label>
                Preview supplier{' '}
                <select value={plan.source} onChange={(event) => selectSource(event.target.value)}>
                  {plans.map((option) => (
                    <option key={option.source} value={option.source}>{option.source}</option>
                  ))}
                </select>
              </label>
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
                      {['9 AM', '11 AM', '1 PM', '3 PM', '5 PM'].map((hour) => (
                        <span key={hour}>{hour}</span>
                      ))}
                    </div>
                  </div>
                  {!tomorrow && <Lane label="RO-1041 · Fixed" start={540} end={660} shade="fixed" />}
                  {!tomorrow && (
                    <Lane
                      label="RO-1043 · Routine"
                      start={original ? 780 : plan.routine_start}
                      end={(original ? 780 : plan.routine_start) + 60}
                      shade="routine"
                    />
                  )}
                  <Lane
                    label="RO-1042 · Pump"
                    start={original ? 600 : plan.repair_start % DAY}
                    end={original ? 720 : plan.repair_end % DAY}
                    shade="pump"
                  />
                </div>
              </div>
              <p><a href="#approvals">{approved ? 'View approved recovery' : 'Review proposed recovery'}</a></p>
            </>
          )}
        </>
      )}

      <div hidden={view !== 'approvals'}>
        {approved ? (
          <>
            <p role="status" className="badge" style={{ background: '#d2f5df', color: '#174d38' }}>
              Approved · {approved.source} · Estimated ready {dateTime(approved.repair_end)}
            </p>
            <DeliveryStatus
              key={`${approved.source}:${approved.arrival}`}
              source={approved.source}
              arrival={approved.arrival}
              disabled={saving}
            />
            <p><a href="#customer">Open Customer Updates</a></p>
          </>
        ) : approved === null && plan ? (
          <>
            <p>
              <strong>{plan.source}</strong> · ₹{plan.cost} delivery · Estimated ready {dateTime(plan.repair_end)}
            </p>
            {plan.late_minutes > 0 && <p>This plan misses the 4:00 PM pickup.</p>}
            {original && <p>Switch to the proposed schedule before approving.</p>}
            <div className="schedule-heading">
              <a href="#recovery">Review repair schedule</a>
              <button
                type="button"
                disabled={saving || original || plan.late_minutes > 0}
                onClick={() => void approve(plan)}
              >
                {saving ? 'Saving…' : 'Approve selected recovery'}
              </button>
            </div>
          </>
        ) : approved === null && options.length > 0 ? (
          <p>No compatible workshop plan is available to approve.</p>
        ) : null}
      </div>

      <div hidden={view !== 'customer'}>
        {approved ? (
          <CustomerUpdate key={`${approved.source}:${approved.arrival}`} disabled={saving} />
        ) : approved === null ? (
          <p><a href="#approvals">Approve a recovery plan</a> to generate a customer draft.</p>
        ) : null}
      </div>

      <div hidden={view !== 'activity'}>
        <ActivityTimeline approved={approved} />
      </div>
    </div>
  )
}
