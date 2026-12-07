import { useEffect, useState } from 'react'
import { FIXED_WORKSHOP_SLOT, routineOverlapsFixedJob, rupees } from './recoveryPlan'
import { extraOrders, freeStock, partnerBranches, stock, stockLocations } from './workshopDemo'

export type Shortage = {
  repair_order: string
  part: string
  missing: number
}

type Plan = {
  source: string
  arrival: number
  cost: number
  repair_end: number
  routine_start: number
}

type Quote = { status: 'proposed' } & Plan

type Activity = {
  delay: {
    occurred_at: number
    previous_plan: Plan
    new_arrival: number
  } | null
  approved_plan: Plan | null
  delivery_requested: boolean
}

const pickup = 960
const trackedOrder = 'RO-1042'

type StockFilter = 'All locations' | typeof stockLocations[number]

type QueueItem = {
  order: string
  repair: string
  detail: string
  schedule: string
  state: string
  tone: 'good' | 'risk' | 'neutral'
  risk: boolean
  href?: string
  caseId?: string
}

function time(minutes: number) {
  const hour = Math.floor(minutes / 60) % 24
  const date = minutes >= 1440 ? 'Tomorrow, ' : ''
  return date + (hour % 12 || 12) + ':' + String(minutes % 60).padStart(2, '0') + (hour < 12 ? ' AM' : ' PM')
}

function minutesText(minutes: number) {
  if (minutes < 60) return minutes + ' min'
  const hours = Math.floor(minutes / 60)
  const remainder = minutes % 60
  return hours + ' hr' + (remainder ? ' ' + remainder + ' min' : '')
}

function relativeToPickup(minutes: number) {
  const difference = minutes - pickup
  if (difference === 0) return 'At pickup'
  return minutesText(Math.abs(difference)) + (difference < 0 ? ' before pickup' : ' after pickup')
}

async function read<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(path, { signal })
  if (!response.ok) throw new Error('Could not load workshop status.')
  return response.json()
}

export default function WorkshopOverview({ shortages }: { shortages: Shortage[] }) {
  const [query, setQuery] = useState('')
  const [riskOnly, setRiskOnly] = useState(false)
  const [activity, setActivity] = useState<Activity>()
  const [quotes, setQuotes] = useState<Quote[]>([])
  const [activityError, setActivityError] = useState(false)
  const [quotesError, setQuotesError] = useState(false)
  const [stockFilter, setStockFilter] = useState<StockFilter>('All locations')
  const [activeCase, setActiveCase] = useState('')
  const shortage = shortages.find((item) => item.repair_order === trackedOrder)

  useEffect(() => {
    if (!shortage) return

    const controller = new AbortController()
    read<Activity>('/api/activity', controller.signal)
      .then(setActivity)
      .catch(() => {
        if (!controller.signal.aborted) setActivityError(true)
      })
    read<({ status: string } | Quote)[]>('/api/recovery-options', controller.signal)
      .then((options) => setQuotes(options.filter((option): option is Quote => option.status === 'proposed')))
      .catch(() => {
        if (!controller.signal.aborted) setQuotesError(true)
      })

    return () => controller.abort()
  }, [shortage])

  const savedApproval = activity?.approved_plan
  const scheduleConflict = !!savedApproval && routineOverlapsFixedJob(savedApproval.routine_start)
  const approved = scheduleConflict ? null : savedApproval
  const deliveryRequested = !!approved && activity?.delivery_requested === true
  const delay = activity?.delay
  const forecast = quotes.reduce<Quote | undefined>((best, quote) =>
    !best || quote.repair_end < best.repair_end ? quote : best, undefined)
  const estimate = approved ?? forecast
  const approvalOnTime = !!approved && approved.repair_end <= pickup
  const pickupAtRisk = !!shortage && !!activity && !approvalOnTime
  const demoOrders = extraOrders.filter((order) => !shortages.some((item) => item.repair_order === order.order))
  const otherShortages = shortages.filter((item) => ![trackedOrder, 'RO-1041', 'RO-1043'].includes(item.repair_order))
  const outlook = activityError ? 'Status unavailable' : scheduleConflict ? 'Schedule needs review' : approved
    ? (approvalOnTime ? 'Recovery approved' : 'Pickup at risk')
    : activity ? 'Pickup at risk' : 'Checking status'
  const nextAction = approved
    ? (deliveryRequested ? { href: '#customer', text: 'Draft customer update' } : { href: '#approvals', text: 'Record delivery request' })
    : { href: '#recovery', text: scheduleConflict ? 'Review schedule conflict' : delay ? 'Review revised recovery' : 'Review recovery options' }
  const queue: QueueItem[] = [
    ...(shortage ? [{
      order: trackedOrder, repair: 'Coolant pump replacement', detail: shortage.part + ' · ' + shortage.missing + ' required',
      schedule: approved ? 'Ready ' + time(approved.repair_end) : 'Pickup ' + time(pickup),
      state: outlook, tone: approvalOnTime ? 'good' : pickupAtRisk ? 'risk' : 'neutral',
      risk: pickupAtRisk, href: '#recovery',
    } satisfies QueueItem] : []),
    {
      order: 'RO-1041', repair: 'Fixed workshop job', detail: 'CP-210 reserved',
      schedule: time(FIXED_WORKSHOP_SLOT.start) + '–' + time(FIXED_WORKSHOP_SLOT.end), state: 'Stock reserved', tone: 'good', risk: false, href: '#recovery',
    },
    {
      order: 'RO-1043', repair: 'Routine service', detail: 'Flexible workshop slot',
      schedule: approved ? 'Starts ' + time(approved.routine_start) : 'Check proposed schedule',
      state: 'Routine', tone: 'neutral', risk: false, href: '#recovery',
    },
    ...demoOrders.map((order) => ({
      ...order,
      caseId: order.recovery ? 'case-' + order.order : undefined,
    })),
    ...otherShortages.map((item): QueueItem => ({
      order: item.repair_order, repair: 'Parts shortage', detail: item.part + ' · ' + item.missing + ' required',
      schedule: 'Pending', state: 'Parts unavailable', tone: 'risk', risk: true, href: '#suppliers',
    })),
  ]
  const filtered = queue.filter((item) =>
    (!riskOnly || item.risk) &&
    (item.order + ' ' + item.repair + ' ' + item.detail + ' ' + item.state).toLowerCase().includes(query.trim().toLowerCase()),
  )
  const riskCount = queue.filter((item) => item.risk).length
  const branchQuotes = quotes.filter(({ source }) => partnerBranches.some((branch) => branch === source))
  const stockRows = stockFilter === 'All locations' ? stock : stock.filter((item) => item.location === stockFilter)

  const scale = Math.max(60, ...branchQuotes.map((quote) => Math.abs(quote.repair_end - pickup)))
  const west = branchQuotes.find((quote) => quote.source === 'West Branch')
  const east = branchQuotes.find((quote) => quote.source === 'East Branch')
  const eastProtectsPickup = west && east && west.repair_end > pickup && east.repair_end <= pickup
  const extraCost = west && east ? east.cost - west.cost : 0

  function focusDetail(id: string) {
    document.getElementById(id)?.focus()
  }

  function openStock(filter: StockFilter) {
    setStockFilter(filter)
    focusDetail('bay-parts-title')
  }

  function openCase(id: string) {
    setActiveCase(id)
    focusDetail(id)
  }

  return (
    <div className="bay-overview">
      {shortage && (
        <section className="bay-incident" data-tone={approvalOnTime ? 'good' : 'risk'} aria-labelledby="bay-incident-title">
          <div>
            <p className="bay-code">{trackedOrder} · {shortage.part}</p>
            <h2 id="bay-incident-title">
              {scheduleConflict ? 'Saved schedule needs review'
                : approvalOnTime ? deliveryRequested ? 'On-time pickup estimate' : 'On-time estimate · Delivery request pending'
                  : delay ? 'Courier delay needs a decision' : 'Coolant pump shortage'}
            </h2>
            <p className="bay-incident-order">Coolant pump replacement · {time(pickup)} promised pickup</p>
            <p>
              {scheduleConflict ? 'The saved plan overlaps the fixed RO-1041 booking. Restart the demo to review the corrected schedule.'
                : approved ? approved.source + ' is estimated ready at ' + time(approved.repair_end) + ' for the ' + time(pickup) + ' pickup.'
                : delay ? 'West Branch moved from ' + time(delay.previous_plan.arrival) + ' to ' + time(delay.new_arrival) + '.'
                  : 'The original delivery moved to tomorrow. The on-hand pump is reserved for RO-1041.'}
            </p>
          </div>
          <a className="bay-primary" href={nextAction.href}>{nextAction.text}</a>
        </section>
      )}

      {activityError && <p role="alert" className="bay-notice">Couldn’t load the recovery status. Refresh to retry.</p>}
      <div className="bay-metrics" aria-label="Workshop summary">
        <section><span>Repair orders in demo</span><strong>{queue.length}</strong></section>
        <section><span>Pickups at risk</span><strong data-tone={riskCount ? 'risk' : undefined}>
          {shortage && !activity ? '—' : riskCount}
        </strong></section>
        <section><span>{approved ? 'Approved estimate' : 'Earliest forecast'} · RO-1042</span>
          <strong>{estimate ? time(estimate.repair_end) : '—'}</strong>
        </section>
        <section><span>Delivery request</span><strong>
          {scheduleConflict ? 'Needs review' : deliveryRequested ? 'Recorded' : approved ? 'Awaiting request' : shortage && activity ? 'Awaiting approval' : '—'}
        </strong></section>
      </div>

      <div className="bay-overview-grid">
        <section className="bay-panel" aria-labelledby="bay-queue-title">
          <div className="bay-panel-heading">
            <h2 id="bay-queue-title">Repair queue</h2>
            <span>{filtered.length} of {queue.length} orders</span>
          </div>
          <div className="bay-filters">
            <input type="search" aria-label="Search repair orders" placeholder="Search order, part or repair" value={query} onChange={(event) => setQuery(event.target.value)} />
            <button type="button" aria-pressed={riskOnly} onClick={() => setRiskOnly(!riskOnly)}>Needs recovery</button>
          </div>
          {filtered.length ? (
            <div className="bay-table-wrap">
              <table className="bay-table">
                <thead><tr><th scope="col">Repair order</th><th scope="col">Schedule</th><th scope="col">Status</th></tr></thead>
                <tbody>
                  {filtered.map((item) => (
                    <tr key={item.order}>
                      <th scope="row">
                        {item.href ? (
                          <a className="bay-code" href={item.href}>{item.order}</a>
                        ) : item.caseId ? (
                          <button className="bay-code bay-order-link" type="button" onClick={() => item.caseId && openCase(item.caseId)}>{item.order}</button>
                        ) : (
                          <span className="bay-code">{item.order}</span>
                        )}
                        <strong>{item.repair}</strong><small>{item.detail}</small>
                      </th>
                      <td>{item.schedule}</td>
                      <td><span className="bay-tag" data-tone={item.tone}>{item.state}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="bay-empty">No repair orders match your filters.</p>}
        </section>

        <div className="bay-overview-side">
          <section className="bay-panel bay-impact" aria-labelledby="bay-outlook-title">
            <div className="bay-panel-heading">
              <h2 id="bay-outlook-title">Pickup outlook</h2>
              <a href="#recovery">Compare plans</a>
            </div>
            <p>{trackedOrder} · Estimated completion against the {time(pickup)} pickup.</p>
            {quotesError && <p role="alert">Couldn’t load the supplier forecasts.</p>}
            {!quotesError && shortage && branchQuotes.length === 0 && <p>No branch forecasts available yet.</p>}
            {branchQuotes.map((quote) => {
              const offset = quote.repair_end - pickup
              const width = Math.abs(offset) / scale * 50
              return (
                <div className="bay-forecast" key={quote.source}>
                  <div><strong>{quote.source}</strong><span>{time(quote.repair_end)}</span></div>
                  <div className="bay-forecast-track" aria-hidden="true">
                    <i data-late={offset > 0} style={{ left: (offset < 0 ? 50 - width : 50) + '%', width: width + '%' }} />
                  </div>
                  <div className="bay-forecast-meta">
                    <small data-tone={offset > 0 ? 'risk' : offset === 0 ? 'neutral' : 'good'}>{relativeToPickup(quote.repair_end)}</small>
                    <span>{rupees.format(quote.cost)} delivery</span>
                  </div>
                </div>
              )
            })}
            {!!branchQuotes.length && <div className="bay-forecast-legend"><span>Before pickup</span><span>{time(pickup)}</span><span>After pickup</span></div>}
            {eastProtectsPickup && extraCost > 0 && (
              <p className="bay-forecast-decision">East costs {rupees.format(extraCost)} more than West and is forecast to protect the {time(pickup)} pickup.</p>
            )}
            {!shortage && <p>There’s no active recovery case to forecast.</p>}
          </section>

          <section className="bay-panel" aria-labelledby="bay-branches-title">
            <div className="bay-panel-heading"><h2 id="bay-branches-title">Branch stock</h2></div>
            <ul className="bay-branch-grid">
              {partnerBranches.map((branch) => {
                const items = stock.filter((item) => item.location === branch)
                return (
                  <li key={branch}>
                    <button type="button" onClick={() => openStock(branch)}>
                      <strong>{branch}</strong>
                      <span>{items.reduce((total, item) => total + freeStock(item), 0)} free across {items.length} {items.length === 1 ? 'part' : 'parts'}</span>
                      <span className="bay-branch-arrow" aria-hidden="true">↘</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        </div>
      </div>

      <section className="bay-panel" aria-labelledby="bay-parts-title">
        <div className="bay-panel-heading">
          <h2 id="bay-parts-title" tabIndex={-1}>Parts allocation</h2>
          <a href="#suppliers">Open Parts &amp; Suppliers</a>
        </div>
        <div className="bay-filters" role="group" aria-label="Filter inventory by location">
          {(['All locations', ...stockLocations] as const).map((location) => (
            <button type="button" key={location} aria-pressed={stockFilter === location} onClick={() => setStockFilter(location)}>{location}</button>
          ))}
        </div>
        <div className="bay-table-wrap">
          <table className="bay-table">
            <thead><tr><th scope="col">Part</th><th scope="col">Location</th><th scope="col">On hand</th><th scope="col">Reserved</th><th scope="col">Free stock</th></tr></thead>
            <tbody>
              {stockRows.map((item) => (
                <tr key={item.location + item.part}>
                  <th scope="row"><strong>{item.part}</strong><small>{item.name}</small></th>
                  <td>{item.location}</td>
                  <td>{item.onHand}</td>
                  <td>{item.reserved ?? '—'}</td>
                  <td><span className="bay-tag" data-tone={freeStock(item) ? 'good' : 'neutral'}>{freeStock(item)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="bay-cases" aria-labelledby="bay-cases-title">
        <div className="bay-panel-heading">
          <h2 id="bay-cases-title">Recovery cases</h2>
        </div>
        <div className="bay-case-grid">
          {shortage && (
            <article className="bay-case-card" data-tone="transfer">
              <span className="bay-code">{trackedOrder} · Current case</span>
              <strong>Branch transfer</strong>
              <p>Compare supplier arrivals and delivery cost against the customer’s pickup.</p>
              <a href="#recovery">Open Recovery Studio</a>
            </article>
          )}
          {demoOrders.map(({ order, repair, recovery, tone }) => recovery && (
            <article
              key={order}
              id={'case-' + order}
              className="bay-case-card"
              tabIndex={-1}
              data-tone={tone}
              data-selected={activeCase === 'case-' + order}
              aria-label={order + ' · ' + repair}
            >
              <span className="bay-code">{order} · Demo case</span>
              <strong>{recovery.title}</strong>
              <p>{recovery.summary}</p>
              <button className="bay-case-link" type="button" onClick={() => openStock(recovery.location)}>{recovery.next}</button>
            </article>
          ))}
        </div>
      </section>
    </div>
  )
}
