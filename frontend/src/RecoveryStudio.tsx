import { useEffect, useState } from 'react'
import PartsSuppliers from './PartsSuppliers'
import RecoveryHandoff from './RecoveryHandoff'
import RecoveryTimeline from './RecoveryTimeline'
import { dateTime, pickupTiming, PICKUP, routineOverlapsFixedJob, rupees } from './recoveryPlan'
import type { Option, Plan, RecoveryActivity } from './recoveryPlan'
import SupplierNotePanel from './SupplierNotePanel'
import './RecoveryDecision.css'

export type RecoveryView = 'suppliers' | 'recovery' | 'approvals' | 'customer' | 'activity'

export default function RecoveryStudio({ view }: { view: RecoveryView }) {
  const [options, setOptions] = useState<Option[]>([])
  const [source, setSource] = useState('')
  const [original, setOriginal] = useState(false)
  const [error, setError] = useState(false)
  const [activity, setActivity] = useState<RecoveryActivity>()
  const [saving, setSaving] = useState(false)
  const [approvalError, setApprovalError] = useState('')
  const approved = activity?.approved_plan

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

    fetch('/api/activity', { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Could not load the recovery status.')
        return response.json()
      })
      .then(setActivity)
      .catch(() => {
        if (!controller.signal.aborted) {
          setApprovalError('Could not load the recovery status. Refresh to retry.')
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

      setActivity((current) => current && {
        ...current,
        approved_plan: result,
        delivery_requested: false,
      })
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

      if (action === 'reset') window.location.hash = '#recovery'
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
  const minutesRecovered = (otherBranch?.repair_end ?? 0) - (recommended?.repair_end ?? 0)
  const deliveryTradeoff = feeDifference === 0
    ? 'Same delivery fee'
    : rupees.format(Math.abs(feeDifference)) + (feeDifference > 0 ? ' extra delivery cost' : ' lower delivery cost')
  const originalSupplier = plans.find((option) => option.source === 'Original supplier')
  const needsOptions = view === 'suppliers' || view === 'recovery' || view === 'approvals'

  if (approved && routineOverlapsFixedJob(approved.routine_start)) {
    return (
      <section className="bay-panel" aria-labelledby="bay-schedule-review">
        <h2 id="bay-schedule-review">Saved demo plan overlaps RO-1041</h2>
        <p>Reset the demo to clear the saved approval and delivery request, then review the corrected schedule.</p>
        <button className="bay-flow-button" type="button" disabled={saving} onClick={() => void runDemoAction('reset')}>
          {saving ? 'Resetting…' : 'Reset demo'}
        </button>
        {approvalError && <p role="alert">{approvalError}</p>}
      </section>
    )
  }

  return (
    <div className={view === 'recovery' ? 'studio decision-studio' : 'studio'} style={{ borderTop: 0, marginTop: 0, paddingTop: 0 }}>
      {approvalError && <p role="alert">{approvalError}</p>}
      {needsOptions && error && <p role="alert">Couldn’t load recovery options.</p>}
      {needsOptions && !error && options.length === 0 && (
        <p role="status">Calculating recovery options…</p>
      )}

      <div hidden={view !== 'suppliers'} className="bay-view-stack">
        <PartsSuppliers options={options} plan={plan} onSelect={selectSource} />
        <SupplierNotePanel
          canApply={!westDelayed && approved?.source === 'West Branch'}
          saving={saving}
          onApply={(arrival) => void runDemoAction('west-delay', arrival)}
        />
      </div>

      {view === 'recovery' && (
        <>
          <header className="decision-case">
            <div>
              <p className="decision-case-id">RO-1042 · Northside Motors</p>
              <h2>Coolant pump replacement</h2>
              <p>
                {westDelayed && westOffer
                  ? `West Branch’s courier ETA moved from noon to ${dateTime(westOffer.arrival)}.`
                  : 'The original supplier slipped to tomorrow. The on-hand CP-210 is reserved for RO-1041.'}
              </p>
            </div>
            <div className="decision-case-due">
              <span>Promised pickup</span>
              <strong>4:00 PM</strong>
              <span className="decision-case-state" data-approved={Boolean(approved)}>
                {approved ? 'Recovery approved' : 'Recovery decision pending'}
              </span>
            </div>
          </header>

          {recommended && otherBranch && (
            <div className="decision-summary">
              <div>
                <span>{approved ? 'Approved supplier' : 'Recommended supplier'}</span>
                <strong>{approved?.source ?? recommended.source}</strong>
              </div>
              <div>
                <span>{approved ? 'Approved ready estimate' : 'Recommended ready estimate'}</span>
                <strong>{dateTime((approved ?? recommended).repair_end)}</strong>
                <small>{pickupTiming(approved ?? recommended)}</small>
              </div>
              <div>
                <span>{recommended.source} vs {otherBranch.source}</span>
                <strong>{minutesRecovered > 0 ? minutesRecovered + ' min earlier' : 'Same completion time'}</strong>
                <small>{deliveryTradeoff}</small>
              </div>
            </div>
          )}

          <div className="decision-workspace">
            <section className="decision-panel" aria-labelledby="decision-options-title">
              <div className="decision-panel-heading">
                <h3 id="decision-options-title">Compare suppliers</h3>
                <a href="#suppliers">Supplier notes</a>
              </div>

              <div className="decision-options">
                {options.map((option) => (
                  <button
                    key={option.source}
                    type="button"
                    className="decision-option"
                    aria-pressed={option.source === plan?.source}
                    disabled={option.status === 'rejected'}
                    onClick={() => selectSource(option.source)}
                  >
                    <span className="decision-option-name">
                      {option.source}
                      {option.source === (approved?.source ?? recommended?.source) && (
                        <small>{approved ? 'Approved' : 'Recommended'}</small>
                      )}
                    </span>
                    <span className="decision-option-meta">
                      <span>{dateTime(option.arrival)} arrival</span>
                      <span>{rupees.format(option.cost)}</span>
                    </span>
                    {option.status === 'rejected' ? (
                      <span className="decision-option-warning">{option.reason}</span>
                    ) : (
                      <span className="decision-option-meta">
                        <strong>{dateTime(option.repair_end)} ready</strong>
                        <small data-pickup={option.late_minutes > 0 ? 'late' : option.repair_end === PICKUP ? 'tight' : 'good'}>
                          {pickupTiming(option)}
                        </small>
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </section>

            <section className="decision-panel decision-schedule" aria-labelledby="decision-schedule-title">
              <div className="decision-panel-heading">
                <h3 id="decision-schedule-title">Delivery &amp; workshop schedule</h3>
                {plan && (
                  <div className="recovery-schedule-toggle" role="group" aria-label="Schedule view">
                    <button type="button" className="decision-button" aria-pressed={!original} onClick={() => setOriginal(false)}>Selected plan</button>
                    <button type="button" className="decision-button" aria-pressed={original} onClick={() => setOriginal(true)}>Original booking</button>
                  </div>
                )}
              </div>

              {plan && (
                <>
                  <RecoveryTimeline plan={plan} original={original} originalSupplier={originalSupplier} />

                  <div className="decision-actions">
                    {approved ? (
                      <>
                        <span>Approved plan · {approved.source}</span>
                        <a className="decision-primary" href="#approvals">View execution</a>
                      </>
                    ) : approved === null ? (
                      <>
                        <span>
                          {original ? 'Switch to Selected plan to review approval.'
                            : plan.late_minutes > 0 ? 'This plan misses pickup. Choose an on-time option to approve.'
                            : plan.repair_end === PICKUP ? 'This plan meets pickup with no buffer.'
                            : 'Review the delivery ETA and workshop slot before approving.'}
                        </span>
                        <button
                          type="button"
                          className="decision-primary"
                          disabled={saving || original || plan.late_minutes > 0}
                          onClick={() => void approve(plan)}
                        >
                          {saving ? 'Saving…' : 'Approve selected plan'}
                        </button>
                      </>
                    ) : null}
                  </div>
                </>
              )}
            </section>
          </div>

          {!approved && !westDelayed && recommended?.source === 'West Branch' && (
            <p className="decision-schedule-status">For the demo, approve West Branch, then simulate its courier delay to replan.</p>
          )}
          <div className="decision-tools">
            <button
              type="button"
              className="decision-button"
              disabled={saving || westDelayed || approved?.source !== 'West Branch'}
              onClick={() => void runDemoAction('west-delay')}
            >
              Simulate courier delay
            </button>
            <button
              type="button"
              className="decision-button"
              disabled={saving || (!approved && !westDelayed)}
              onClick={() => void runDemoAction('reset')}
            >
              Reset demo
            </button>
          </div>
        </>
      )}

      <RecoveryHandoff
        key={approved ? `${approved.source}:${approved.arrival}` : 'pending'}
        view={view}
        activity={activity}
        selected={plan}
        recommended={recommended}
        westPlan={plans.find((option) => option.source === 'West Branch')}
        originalSupplier={originalSupplier}
        saving={saving}
        original={original}
        statusError={!activity && !!approvalError}
        onApprove={approve}
        onDeliveryRecorded={() => setActivity((current) =>
          current && { ...current, delivery_requested: true },
        )}
      />
    </div>
  )
}
