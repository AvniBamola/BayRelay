import { useEffect, useState } from 'react'
import RecoveryStudio from './RecoveryStudio'

type Shortage = {
  repair_order: string
  part: string
  missing: number
}

export default function App() {
  const [shortages, setShortages] = useState<Shortage[] | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    fetch('/api/shortages')
      .then((response) => {
        if (!response.ok) throw new Error('Could not load shortages')
        return response.json()
      })
      .then(setShortages)
      .catch(() => setError(true))
  }, [])

  return (
    <>
      <header className="topbar">
        <strong>BayRelay</strong>
        <span>Demo workshop</span>
      </header>

      <main>
        <h1>Workshop overview</h1>
        <p>See which repairs are waiting for parts.</p>

        {error && <p role="alert">Couldn’t load shortages. Check that FastAPI is running.</p>}
        {!error && shortages === null && <p role="status">Checking inventory…</p>}
        {shortages?.length === 0 && <p>All scheduled repairs have the parts they need.</p>}

        {shortages?.map(({ repair_order, part, missing }) => (
  <article className="shortage recovery-case" key={`${repair_order}-${part}`}>
    <div>
      <span className="badge">Pickup at risk</span>
      <p className="order-label">{repair_order} · Northside Motors</p>
      <h2>Coolant pump replacement</h2>
      <p>The original delivery has slipped to tomorrow.</p>

    </div>

    <aside className="case-impact" aria-label="Customer commitment">
      <p>Promised pickup</p>
      <strong>4:00 PM</strong>
      <hr />
      <p>{missing} × {part} missing</p>
      <p>The pump on hand is reserved for RO-1041.</p>
    </aside>
    <RecoveryStudio />
  </article>
))}
      </main>
    </>
  )
}