import { useEffect, useState } from 'react'
import RecoveryStudio from './RecoveryStudio'
import type { RecoveryView } from './RecoveryStudio'

type Shortage = {
  repair_order: string
  part: string
  missing: number
}

type DashboardView = 'overview' | RecoveryView

const dashboardViews: Record<DashboardView, string> = {
  overview: 'Workshop Overview',
  suppliers: 'Parts & Suppliers',
  recovery: 'Recovery Studio',
  approvals: 'Approvals & Execution',
  customer: 'Customer Updates',
  activity: 'Activity & Replanning',
}

function currentView(): DashboardView {
  const view = window.location.hash.slice(1)

  return Object.prototype.hasOwnProperty.call(dashboardViews, view)
    ? (view as DashboardView)
    : 'overview'
}

export default function App() {
  const [view, setView] = useState(currentView)
  const [shortages, setShortages] = useState<Shortage[] | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    function updateView() {
      setView(currentView())
      window.scrollTo(0, 0)
    }

    window.addEventListener('hashchange', updateView)
    return () => window.removeEventListener('hashchange', updateView)
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    fetch('/api/shortages', { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Could not load shortages')
        return response.json()
      })
      .then(setShortages)
      .catch(() => {
        if (!controller.signal.aborted) setError(true)
      })

    return () => controller.abort()
  }, [])

  return (
    <>
      <header className="topbar">
        <strong>BayRelay</strong>
        <span>Demo workshop</span>
      </header>

      <main>
        <nav
          aria-label="Dashboard views"
          style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1.5rem' }}
        >
          {Object.entries(dashboardViews).map(([id, label]) => (
            <a
              key={id}
              href={`#${id}`}
              aria-current={view === id ? 'page' : undefined}
              style={{
                padding: '0.55rem 0.85rem',
                borderRadius: '0.5rem',
                border: view === id ? '1px solid #24664e' : '1px solid #d8ddd9',
                background: view === id ? '#d2f5df' : '#fff',
                color: view === id ? '#174d38' : '#162334',
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              {label}
            </a>
          ))}
        </nav>

        <h1>{dashboardViews[view]}</h1>
        {view === 'overview' && <p>See which repairs are waiting for parts.</p>}
        {error && <p role="alert">Couldn’t load shortages. Check that FastAPI is running.</p>}
        {!error && shortages === null && <p role="status">Checking inventory…</p>}
        {shortages?.length === 0 && <p>All scheduled repairs have the parts they need.</p>}

        <div hidden={view !== 'overview'}>
          {shortages?.map(({ repair_order, part, missing }) => (
            <article className="shortage recovery-case" key={`${repair_order}-${part}`}>
              <div>
                <span className="badge">Pickup at risk</span>
                <p className="order-label">{repair_order} · Northside Motors</p>
                <h2>Coolant pump replacement</h2>
                <p>The original delivery has slipped to tomorrow.</p>
                <a href="#recovery">Open Recovery Studio</a>
              </div>

              <aside className="case-impact" aria-label="Customer commitment">
                <p>Promised pickup</p>
                <strong>4:00 PM</strong>
                <hr />
                <p>{missing} × {part} missing</p>
                <p>The pump on hand is reserved for RO-1041.</p>
              </aside>
            </article>
          ))}
        </div>

        {shortages && shortages.length > 0 && (
          <div hidden={view === 'overview'}>
            <article className="shortage recovery-case">
              <RecoveryStudio view={view === 'overview' ? 'recovery' : view} />
            </article>
          </div>
        )}
      </main>
    </>
  )
}
