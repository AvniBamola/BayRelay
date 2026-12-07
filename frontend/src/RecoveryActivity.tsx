import { clock, dateTime, pickupTiming, PICKUP, rupees } from './recoveryPlan'
import type { Plan, RecoveryActivity as Activity } from './recoveryPlan'

type RecoveryEvent = {
  label: string
  text: string
  tag: string
  tone: 'good' | 'risk' | 'neutral' | 'blue'
}

function pickupOutcome(plan: Plan) {
  if (plan.repair_end > PICKUP) return 'risk'
  return plan.repair_end === PICKUP ? 'tight' : 'good'
}

export function RecoveryEvents({ activity, recommended, draftReady }: {
  activity: Activity
  recommended: Plan | undefined
  draftReady: boolean
}) {
  const { approved_plan: approved, delay, delivery_requested: requested } = activity
  const events: RecoveryEvent[] = [{
    label: 'Coolant pump shortage detected',
    text: 'Bay 2’s on-hand CP-210 is reserved for RO-1041. RO-1042 needs a second pump before work can start.',
    tag: 'Parts shortage',
    tone: 'blue',
  }]

  if (delay) {
    events.push({
      label: 'Original plan approved',
      text: delay.previous_plan.source + ' was estimated ready at ' + dateTime(delay.previous_plan.repair_end) + '.',
      tag: 'Approved',
      tone: 'good',
    }, {
      label: 'Courier ETA changed',
      text: delay.previous_plan.source + ' arrival moved from ' + dateTime(delay.previous_plan.arrival) + ' to ' + dateTime(delay.new_arrival) + '. The original approval was cleared.',
      tag: clock(delay.occurred_at),
      tone: 'risk',
    })
  }

  if (approved) {
    events.push({
      label: delay ? 'Revised plan approved' : 'Recovery plan approved',
      text: approved.source + ' · ' + dateTime(approved.repair_end) + ' estimated ready · ' + pickupTiming(approved) + '.',
      tag: 'Approved',
      tone: 'good',
    })
  } else if (recommended) {
    events.push({
      label: delay ? 'Revised plan awaiting approval' : 'Recovery plan awaiting approval',
      text: recommended.source + ' is recommended at ' + dateTime(recommended.repair_end) + ' estimated ready.',
      tag: 'Pending',
      tone: 'neutral',
    })
  }

  if (requested && approved) {
    events.push({
      label: 'Delivery request recorded',
      text: approved.source + ' · ' + dateTime(approved.arrival) + ' part ETA.',
      tag: 'Recorded',
      tone: 'blue',
    })
  }

  return (
    <section className="bay-panel bay-flow-panel" data-handoff-tone="violet" aria-labelledby="bay-activity-title">
      <div className="bay-handoff-heading">
        <h2 id="bay-activity-title">Recovery timeline</h2>
        <span className="bay-tag">{events.length} updates</span>
      </div>
      <ol className="bay-flow-timeline">
        {events.map((event) => (
          <li key={event.label} data-tone={event.tone}>
            <div><strong>{event.label}</strong><span className="bay-tag" data-tone={event.tone}>{event.tag}</span></div>
            <p>{event.text}</p>
          </li>
        ))}
      </ol>
      {draftReady && (
        <div className="bay-draft-status">
          <div>
            <strong>Draft ready to review</strong>
            <span>Available in this session</span>
          </div>
          <a href="#customer">Open draft</a>
        </div>
      )}
    </section>
  )
}

function timeDifference(total: number) {
  const minutes = Math.abs(total)
  const hours = Math.floor(minutes / 60)
  return hours ? [hours + ' hr', minutes % 60 ? minutes % 60 + ' min' : ''].filter(Boolean).join(' ') : minutes + ' min'
}

export function RecoveryComparison({ baseline, recovery, delayed, approved }: {
  baseline: Plan | undefined
  recovery: Plan | undefined
  delayed: boolean
  approved: boolean
}) {
  if (!baseline || !recovery || baseline.source === recovery.source) return null

  const delta = baseline.repair_end - recovery.repair_end
  const cost = recovery.cost - baseline.cost

  return (
    <section className="bay-panel bay-flow-panel" data-handoff-tone="blue" aria-labelledby="bay-impact-title">
      <div className="bay-handoff-heading">
        <h2 id="bay-impact-title">Pickup forecast comparison</h2>
        <a href="#recovery">Explore schedules</a>
      </div>
      <div className="bay-forecast-compare">
        {[
          { plan: baseline, label: delayed ? 'Delayed option' : 'Original option' },
          { plan: recovery, label: approved ? 'Approved recovery' : 'Recommended recovery' },
        ].map(({ plan, label }) => (
          <div key={label} className="bay-forecast-card" data-condition={pickupOutcome(plan)}>
            <span>{label}</span>
            <h3>{plan.source}</h3>
            <strong>{dateTime(plan.repair_end)}</strong>
            <span className="bay-tag" data-tone={pickupOutcome(plan)}>{pickupTiming(plan)}</span>
            <small>{dateTime(plan.arrival)} arrival · {rupees.format(plan.cost)} delivery</small>
          </div>
        ))}
      </div>
      <div className="bay-forecast-deltas">
        <span>Repair completion <strong>{delta === 0 ? 'Same estimate' : timeDifference(delta) + (delta > 0 ? ' earlier' : ' later')}</strong></span>
        <span>Delivery fee <strong>{cost === 0 ? 'Same fee' : rupees.format(Math.abs(cost)) + (cost > 0 ? ' higher' : ' lower')}</strong></span>
      </div>
    </section>
  )
}
