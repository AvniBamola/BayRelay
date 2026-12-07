import { useState } from 'react'
import CustomerUpdate from './CustomerUpdate'
import { RecoveryComparison, RecoveryEvents } from './RecoveryActivity'
import type { RecoveryView } from './RecoveryStudio'
import { clock, dateTime, pickupTiming, PICKUP, rupees } from './recoveryPlan'
import type { Plan, RecoveryActivity } from './recoveryPlan'
import './RecoveryHandoff.css'

type Props = {
  view: RecoveryView
  activity: RecoveryActivity | undefined
  selected: Plan | undefined
  recommended: Plan | undefined
  westPlan: Plan | undefined
  originalSupplier: Plan | undefined
  saving: boolean
  original: boolean
  statusError: boolean
  onApprove: (plan: Plan) => Promise<void>
  onDeliveryRecorded: () => void
}

export default function RecoveryHandoff({
  view, activity, selected, recommended, westPlan, originalSupplier, saving, original, statusError,
  onApprove, onDeliveryRecorded,
}: Props) {
  const [draft, setDraft] = useState('')
  const [recording, setRecording] = useState(false)
  const [requestError, setRequestError] = useState('')
  const [refreshNeeded, setRefreshNeeded] = useState(false)
  const approved = activity?.approved_plan
  const delay = activity?.delay
  const requested = activity?.delivery_requested === true
  const currentPlan = approved ?? selected
  const activityPlan = approved ?? recommended
  const pickupPlan = view === 'activity' ? activityPlan : view === 'customer' ? approved : currentPlan
  const readyDraft = !!approved && !refreshNeeded && !!draft.trim()

  async function recordRequest(plan: Plan) {
    setRecording(true)
    setRequestError('')
    try {
      const response = await fetch('/api/execution/delivery-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source: plan.source, arrival: plan.arrival }),
      })
      const result = await response.json()
      if (!response.ok || result.status !== 'requested') {
        if (response.status === 409) setRefreshNeeded(true)
        throw new Error(result.detail ?? 'Could not record the delivery request.')
      }
      onDeliveryRecorded()
    } catch (error) {
      setRequestError(error instanceof Error ? error.message : 'Could not record the delivery request.')
    } finally {
      setRecording(false)
    }
  }

  const steps = [
    { label: 'Plan approval', status: approved ? approved.source + ' approved' : delay ? 'Reapproval required' : 'Awaiting decision', done: !!approved, href: '#approvals', tone: 'mint' },
    { label: 'Parts delivery', status: requested ? 'Request recorded' : approved ? 'Ready to record' : 'Awaiting approval', done: requested, href: '#approvals', tone: 'blue' },
    { label: 'Customer update', status: readyDraft ? 'Draft ready to review' : approved ? 'Ready to draft' : 'Awaiting approval', done: readyDraft, href: '#customer', tone: 'violet' },
  ]
  const currentStep = steps.findIndex((step) => !step.done)
  const handoffView = view === 'approvals' || view === 'customer' || view === 'activity'
  if (!activity) return !handoffView || statusError ? null : <p role="status">Loading recovery handoff…</p>

  return (
    <div className="bay-flow bay-handoff-dashboards" data-page={view} hidden={!handoffView}>
      <ol className="bay-flow-steps" aria-label="Recovery handoff progress">
        {steps.map((step, index) => (
          <li key={step.label} data-track={step.tone} data-done={step.done} aria-current={index === currentStep ? 'step' : undefined}>
            <a href={step.href}>
              <span className="bay-step-marker" aria-hidden="true">{step.done ? '✓' : index + 1}</span>
              <span><strong>{step.label}</strong><small>{step.status}</small></span>
            </a>
          </li>
        ))}
      </ol>

      {refreshNeeded && (
        <div className="bay-notice bay-flow-actions" role="alert">
          <span>{requestError}</span>
          <button className="bay-flow-button" type="button" onClick={() => window.location.reload()}>Refresh recovery</button>
        </div>
      )}

      <div className="bay-flow-grid">
        <div className="bay-flow-main">
          {view === 'approvals' && (
            <>
              <section className="bay-panel bay-flow-panel" data-handoff-tone="mint" aria-labelledby="bay-approve-title">
                <div className="bay-handoff-heading">
                  <h2 id="bay-approve-title">{approved ? 'Approved plan' : delay ? 'Review revised plan' : 'Review proposed plan'}</h2>
                  <span className="bay-tag" data-tone={approved ? 'good' : 'neutral'}>{approved ? 'Approved' : 'Approval required'}</span>
                </div>
                {currentPlan ? (
                  <>
                    <p className="bay-flow-supplier">{currentPlan.source}</p>
                    <dl className="bay-flow-facts">
                      <div><dt>Part required</dt><dd>1 × {currentPlan.part ?? 'CP-210'}</dd></div>
                      <div><dt>Delivery fee</dt><dd>{rupees.format(currentPlan.cost)}</dd></div>
                      <div><dt>Repair order</dt><dd>RO-1042 · Bay 2</dd></div>
                    </dl>
                    {!approved && currentPlan.late_minutes > 0 && <p className="bay-flow-warning">This plan misses the {clock(PICKUP)} pickup. Choose an on-time plan in Recovery Studio.</p>}
                    {!approved && original && <p className="bay-flow-warning">Switch to Selected plan in Recovery Studio before approving.</p>}
                    <div className="bay-flow-actions">
                      <a href="#recovery">Review workshop schedule</a>
                      {!approved && (
                        <button
                          className="bay-flow-button"
                          data-primary="true"
                          type="button"
                          disabled={saving || original || currentPlan.late_minutes > 0}
                          onClick={() => void onApprove(currentPlan)}
                        >
                          {saving ? 'Saving…' : 'Approve selected recovery'}
                        </button>
                      )}
                    </div>
                  </>
                ) : <p className="bay-handoff-help">Review the available options in <a href="#recovery">Recovery Studio</a>.</p>}
              </section>

              {currentPlan && (
                <section className="bay-panel bay-flow-panel" data-handoff-tone="blue" aria-labelledby="bay-execution-title">
                  <div className="bay-handoff-heading">
                    <h2 id="bay-execution-title">Workshop handoff</h2>
                    <span className="bay-tag" data-tone="blue">{approved ? 'Approved schedule' : 'Proposed schedule'}</span>
                  </div>
                  <ol className="bay-execution-route">
                    <li data-track="blue"><span>Part arrival</span><strong>{dateTime(currentPlan.arrival)}</strong></li>
                    <li data-track="violet"><span>Bay 2 repair slot</span><strong>{dateTime(currentPlan.repair_start)}–{clock(currentPlan.repair_end)}</strong></li>
                    <li data-track="mint"><span>Estimated ready</span><strong>{dateTime(currentPlan.repair_end)}</strong></li>
                  </ol>
                  <ul className="bay-handoff-rows">
                    <li><strong>RO-1041 · Fixed job</strong><span>Keeps its 9:00 AM–11:00 AM slot and reserved coolant pump.</span></li>
                    <li>
                      <strong>RO-1043 · Routine service</strong>
                      <span>{currentPlan.routine_start === 780
                        ? 'Keeps its 1:00 PM–2:00 PM booking.'
                        : `Moves from 1:00 PM–2:00 PM to ${clock(currentPlan.routine_start)}–${clock(currentPlan.routine_start + 60)}.`}</span>
                    </li>
                  </ul>
                </section>
              )}
            </>
          )}

          <section hidden={view !== 'customer'} className="bay-panel bay-flow-panel" data-handoff-tone="violet" aria-labelledby="bay-message-title">
            {approved ? (
              <CustomerUpdate approved={approved} blocked={saving || refreshNeeded} draft={draft} setDraft={setDraft} />
            ) : (
              <>
                <div className="bay-handoff-heading">
                  <h2 id="bay-message-title">Customer message</h2>
                  <span className="bay-tag" data-tone="tight">Awaiting approval</span>
                </div>
                <p className="bay-handoff-help">{delay ? 'The courier delay cleared the original approval. Approve a revised plan to draft the new update.' : 'Approve a plan to use its ready estimate in the customer message.'}</p>
                <div className="bay-flow-actions"><a className="bay-primary" href="#approvals">Review plan for approval</a></div>
              </>
            )}
          </section>

          {view === 'activity' && (
            <>
              <RecoveryEvents activity={activity} recommended={recommended} draftReady={readyDraft} />
              <RecoveryComparison baseline={delay ? westPlan : originalSupplier} recovery={activityPlan} delayed={!!delay} approved={!!approved} />
            </>
          )}
        </div>

        <div className="bay-flow-side">
          <section className="bay-panel bay-flow-panel" data-handoff-tone="amber" aria-labelledby="bay-commitment-title">
            <div className="bay-handoff-heading"><h2 id="bay-commitment-title">Pickup commitment</h2></div>
            <dl className="bay-commitment">
              <div><dt>Promised pickup</dt><dd>{clock(PICKUP)}</dd></div>
              {pickupPlan && (
                <>
                  <div><dt>{approved ? 'Approved estimate' : 'Proposed estimate'}</dt><dd>{dateTime(pickupPlan.repair_end)}</dd></div>
                  <div><dt>Pickup impact</dt><dd data-tone={pickupPlan.repair_end > PICKUP ? 'risk' : pickupPlan.repair_end === PICKUP ? 'tight' : 'good'}>{pickupTiming(pickupPlan)}</dd></div>
                </>
              )}
            </dl>
          </section>

          {view === 'approvals' && (
            <section className="bay-panel bay-flow-panel" data-handoff-tone="blue" aria-labelledby="bay-delivery-title">
              <div className="bay-handoff-heading">
                <h2 id="bay-delivery-title">Delivery request</h2>
                <span className="bay-tag" data-tone={requested ? 'blue' : 'tight'}>{requested ? 'Recorded' : approved ? 'Pending' : 'Awaiting approval'}</span>
              </div>
              {approved ? (
                <>
                  <dl className="bay-commitment">
                    <div><dt>Pickup from</dt><dd>{approved.source}</dd></div>
                    <div><dt>Deliver to</dt><dd>Northside Motors · Bay 2</dd></div>
                    <div><dt>Shipment</dt><dd>1 × {approved.part ?? 'CP-210'}</dd></div>
                  </dl>
                  <p className="bay-handoff-help">{requested
                    ? 'Request recorded. Verify the courier ETA with the supplier before handing the job over to the workshop.'
                    : 'After contacting the supplier, record the delivery request here.'}</p>
                  <div className="bay-flow-actions">
                    {requested ? <a className="bay-primary" href="#customer">Draft customer update</a> : (
                      <button className="bay-flow-button" data-primary="true" type="button" disabled={saving || recording || refreshNeeded} onClick={() => void recordRequest(approved)}>
                        {recording ? 'Recording…' : 'Mark delivery requested'}
                      </button>
                    )}
                  </div>
                </>
              ) : <p className="bay-handoff-help">Approve a plan to record a request for its supplier.</p>}
              <span className="bay-flow-sr-only" role="status">{requested ? 'Delivery request recorded.' : ''}</span>
              {!!requestError && !refreshNeeded && <p role="alert" className="bay-flow-warning">{requestError}</p>}
            </section>
          )}

          {view === 'customer' && (
            <>
              <section className="bay-panel bay-flow-panel" data-handoff-tone="blue" aria-labelledby="bay-customer-handoff-title">
                <div className="bay-handoff-heading">
                  <h2 id="bay-customer-handoff-title">Parts delivery</h2>
                  <span className="bay-tag" data-tone={requested ? 'blue' : 'tight'}>{requested ? 'Request recorded' : approved ? 'Request pending' : 'Awaiting approval'}</span>
                </div>
                {approved && (
                  <dl className="bay-commitment">
                    <div><dt>Supplier</dt><dd>{approved.source}</dd></div>
                    <div><dt>Estimated arrival</dt><dd>{dateTime(approved.arrival)}</dd></div>
                  </dl>
                )}
                <div className="bay-flow-actions"><a href="#approvals">View delivery handoff</a></div>
              </section>
              <section className="bay-panel bay-flow-panel" data-handoff-tone="violet" aria-labelledby="bay-review-title">
                <div className="bay-handoff-heading"><h2 id="bay-review-title">Before sharing</h2></div>
                <ul className="bay-message-checks">
                  <li>Use the repair-ready time as an estimate.</li>
                  <li>Match the pickup time to the commitment above.</li>
                  <li>Copy the reviewed message to your customer channel.</li>
                </ul>
              </section>
            </>
          )}

          {view === 'activity' && (
            <section className="bay-panel bay-flow-panel" data-handoff-tone="blue" aria-labelledby="bay-next-title">
              <div className="bay-handoff-heading"><h2 id="bay-next-title">Next action</h2></div>
              <p className="bay-flow-supplier">{requested ? readyDraft ? 'Review customer draft' : 'Prepare customer update' : approved ? 'Record delivery request' : delay ? 'Approve a revised schedule' : 'Approve a recovery schedule'}</p>
              <p className="bay-handoff-help">
                {requested ? 'Use the approved ready estimate and pickup commitment in the customer message.'
                  : approved ? 'Contact ' + approved.source + ', then record the request in Approvals.'
                  : 'Review the supplier’s ETA and the impact on pickup before approving.'}
              </p>
              <div className="bay-flow-actions">
                <a href={requested ? '#customer' : approved ? '#approvals' : '#recovery'}>
                  {requested ? 'Open customer update' : approved ? 'Open delivery handoff' : 'Review recovery options'}
                </a>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
