import { useState } from 'react'
import { clock, dateTime, DAY, PICKUP, pickupTiming, rupees } from './recoveryPlan'
import type { Option, Plan } from './recoveryPlan'
import { extraOrders, freeStock, stock, workshopLocation } from './workshopDemo'
import './PartsSuppliers.css'

type Quote = Omit<Plan, 'repair_start' | 'routine_start' | 'late_minutes'> | Extract<Option, { status: 'rejected' }>

type SupplierCase = {
  order: string
  repair: string
  part: string
  pickup: number
  quotes?: Quote[]
  guidance?: string
}

const cases: SupplierCase[] = [
  { order: 'RO-1042', repair: 'Coolant pump replacement', part: 'CP-210', pickup: PICKUP },
  {
    order: 'RO-1044', repair: 'Cabin air filter replacement', part: 'AF-310', pickup: 990,
    quotes: [
      { source: workshopLocation, part: 'AF-310', status: 'proposed', arrival: 840, repair_end: 885, cost: 0 },
      { source: 'East Branch', part: 'AF-310', status: 'proposed', arrival: 915, repair_end: 975, cost: 450 },
    ],
    guidance: 'Bay 2 has two unreserved filters. Use one locally to avoid a delivery charge and keep the 4:30 PM pickup.',
  },
  {
    order: 'RO-1045', repair: 'Alternator replacement', part: 'ALT-205', pickup: 1020,
    quotes: [
      { source: 'North Branch', part: 'ALT-205', status: 'proposed', arrival: DAY + 540, repair_end: DAY + 690, cost: 550 },
      { source: 'Original supplier', part: 'ALT-205', status: 'proposed', arrival: DAY + 660, repair_end: DAY + 870, cost: 200 },
    ],
    guidance: 'Both quotes arrive tomorrow. North Branch gives the earliest estimated completion. Confirm a new workshop slot before offering a revised pickup.',
  },
  {
    order: 'RO-1046', repair: 'Wheel speed sensor replacement', part: 'WS-411', pickup: 1005,
    quotes: [
      { source: 'South Branch · Standard', part: 'WS-411', status: 'proposed', arrival: 1035, repair_end: DAY + 660, cost: 350 },
      { source: 'South Branch · Express', part: 'WS-411', status: 'proposed', arrival: 915, repair_end: 990, cost: 850 },
    ],
    guidance: 'Both delivery services use the same sensor at South Branch. Express costs ₹500 more and leaves a 15-minute buffer if the courier confirms the ETA.',
  },
]

export default function PartsSuppliers({ options, plan, onSelect }: {
  options: Option[]
  plan: Plan | undefined
  onSelect: (source: string) => void
}) {
  const [activeCase, setActiveCase] = useState(cases[0])
  const [query, setQuery] = useState('')
  const [onTimeOnly, setOnTimeOnly] = useState(false)

  const demo = activeCase.quotes !== undefined
  const quotes = activeCase.quotes ?? options
  const matchingStock = stock.filter((item) => item.part === activeCase.part)
  const partName = matchingStock[0]?.name ?? activeCase.part
  const localStock = matchingStock.find((item) => item.location === workshopLocation)
  const localFree = localStock ? freeStock(localStock) : 0
  const onTimeCount = quotes.filter((quote) => quote.status === 'proposed' && quote.repair_end <= activeCase.pickup).length
  const search = query.trim().toLowerCase()
  const visibleQuotes = quotes.filter((quote) =>
    (!onTimeOnly || (quote.status === 'proposed' && quote.repair_end <= activeCase.pickup)) &&
    [quote.source, quote.part, quote.part === activeCase.part ? partName : ''].join(' ').toLowerCase().includes(search),
  )

  function selectCase(next: SupplierCase) {
    setActiveCase(next)
    setQuery('')
    setOnTimeOnly(false)
  }

  return (
    <div className="bay-view-stack bay-sourcing">
      <section className="bay-panel" aria-labelledby="sourcing-cases">
        <div className="bay-panel-heading">
          <h2 id="sourcing-cases">Source parts by repair order</h2>
          <span>{cases.length} sourcing cases</span>
        </div>
        <div className="bay-sourcing-cases" role="group" aria-label="Repair order">
          {cases.map((item) => (
            <button key={item.order} type="button" aria-pressed={item === activeCase} onClick={() => selectCase(item)}>
              <span className="bay-code">{item.order} · {item.part}</span>
              <strong>{item.repair}</strong>
              <small>{item.quotes ? extraOrders.find((order) => order.order === item.order)?.recovery?.title : 'Compare branch transfers'}</small>
            </button>
          ))}
        </div>
        <dl className="bay-sourcing-metrics" aria-label={activeCase.order + ' sourcing summary'}>
          <div><dt>Required part</dt><dd>1 × {partName}</dd></div>
          <div><dt>Promised pickup</dt><dd>{clock(activeCase.pickup)}</dd></div>
          <div><dt>Free at {workshopLocation}</dt><dd>{localFree}</dd></div>
          <div><dt>Options by pickup</dt><dd data-tone={quotes.length ? onTimeCount ? 'good' : 'risk' : undefined}>{quotes.length ? onTimeCount : '—'}</dd></div>
        </dl>
      </section>

      <section className="bay-panel" aria-labelledby="bay-quotes-title">
        <div className="bay-panel-heading">
          <div className="bay-sourcing-quote-heading">
            <h2 id="bay-quotes-title">Supplier quotes</h2>
            {demo && <span className="bay-tag">Demo estimates</span>}
          </div>
          {!demo && plan && <a className="bay-primary" href="#recovery">Review selected schedule</a>}
        </div>
        <div className="bay-filters">
          <input type="search" aria-label="Search supplier quotes" placeholder="Search supplier, part name or code" value={query}
            onChange={(event) => setQuery(event.target.value)} />
          <button type="button" aria-pressed={onTimeOnly} onClick={() => setOnTimeOnly(!onTimeOnly)}>
            On-time options
          </button>
        </div>
        {visibleQuotes.length > 0 && (
          <div className="bay-table-wrap" tabIndex={0} role="region" aria-label={activeCase.order + ' quote comparison'}>
            <table className="bay-table bay-quote-table">
              <thead>
                <tr>
                  <th scope="col">Supplier</th><th scope="col">Part availability</th><th scope="col">Arrival</th>
                  <th scope="col">Est. ready</th><th scope="col">Delivery</th><th scope="col">Pickup impact</th>
                  {!demo && <th scope="col">Preview</th>}
                </tr>
              </thead>
              <tbody>
                {visibleQuotes.map((quote) => {
                  const selected = !demo && quote.source === plan?.source
                  const origin = quote.source.split(' · ')[0]
                  const inventory = matchingStock.find((item) => item.location === origin)
                  const buffer = quote.status === 'proposed' ? activeCase.pickup - quote.repair_end : 0
                  return (
                    <tr key={quote.source} data-selected={selected}>
                      <th scope="row">
                        <strong>{quote.source}</strong>
                        {quote.part && <small className="bay-code">{quote.part}</small>}
                      </th>
                      <td>{inventory ? freeStock(inventory) + ' free' : 'Supplier quote'}</td>
                      <td>{dateTime(quote.arrival)}</td>
                      <td>{quote.status === 'proposed' ? dateTime(quote.repair_end) : '—'}</td>
                      <td>{quote.cost === 0 ? 'No delivery' : rupees.format(quote.cost)}</td>
                      <td>
                        <span className="bay-tag" data-tone={buffer > 0 ? 'good' : 'risk'}>
                          {quote.status === 'proposed' ? pickupTiming(quote, activeCase.pickup) : quote.reason}
                        </span>
                      </td>
                      {!demo && (
                        <td>
                          {quote.status === 'proposed' && (
                            <button type="button" aria-pressed={selected} aria-label={'Preview ' + quote.source}
                              onClick={() => onSelect(quote.source)}>
                              {selected ? 'Selected' : 'Select'}
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        {quotes.length > 0 && visibleQuotes.length === 0 && (
          <p className="bay-empty">
            {onTimeOnly && onTimeCount === 0 ? 'No quotes meet this pickup. Turn off the filter to see the next available options.' : 'No supplier quotes match your filters.'}
          </p>
        )}
        {visibleQuotes.length > 0 && <p className="bay-sourcing-count" role="status">{visibleQuotes.length} of {quotes.length} quotes shown</p>}
      </section>

      <div className="bay-sourcing-summary">
        <section className="bay-panel" aria-labelledby="sourcing-stock">
          <div className="bay-panel-heading">
            <h2 id="sourcing-stock">Stock by location</h2>
            <span className="bay-code">{activeCase.part}</span>
          </div>
          <div className="bay-table-wrap" tabIndex={0} role="region" aria-label={partName + ' inventory'}>
            <table className="bay-table">
              <thead><tr><th scope="col">Location</th><th scope="col">On hand</th><th scope="col">Reserved for</th><th scope="col">Free stock</th></tr></thead>
              <tbody>
                {matchingStock.map((item) => (
                  <tr key={item.location}>
                    <th scope="row">{item.location}</th>
                    <td>{item.onHand}</td>
                    <td>{item.reserved ?? '—'}</td>
                    <td><span className="bay-tag" data-tone={freeStock(item) > 0 ? 'good' : undefined}>{freeStock(item)}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="bay-sourcing-count">Demo inventory · Free stock excludes units reserved for existing repairs.</p>
        </section>

        <section className="bay-panel bay-sourcing-decision" aria-labelledby="sourcing-decision">
          <h2 id="sourcing-decision">{demo ? 'Suggested next step' : 'Selected quote'}</h2>
          {activeCase.guidance && <p>{activeCase.guidance}</p>}
          {!demo && plan && (
            <>
              <strong>{plan.source}</strong>
              <dl>
                <div><dt>Part arrival</dt><dd>{dateTime(plan.arrival)}</dd></div>
                <div><dt>Workshop slot</dt><dd>{dateTime(plan.repair_start)}–{clock(plan.repair_end)}</dd></div>
                <div><dt>Delivery fee</dt><dd>{rupees.format(plan.cost)}</dd></div>
                <div><dt>Pickup impact</dt><dd>{pickupTiming(plan)}</dd></div>
              </dl>
              <p>Review this workshop slot in Recovery Studio before approving the plan.</p>
            </>
          )}
          {!demo && !plan && <p>A proposed schedule will appear here when a compatible quote is available.</p>}
        </section>
      </div>
    </div>
  )
}
