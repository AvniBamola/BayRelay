import { useState } from 'react'

type Extraction = {
  model: string
  facts: {
    part_number: string | null
    quantity: number | null
    arrival_text: string | null
    fee_inr: number | null
    evidence: string | null
  }
}

const samples = [
  { label: 'West courier delay', note: 'West Branch can deliver one CP-210 by 2:00 PM today. The delivery fee remains ₹500.' },
  { label: 'North next-day quote', note: 'North Branch has one ALT-205. Delivery is tomorrow at 9:00 AM and costs ₹550.' },
  { label: 'South express quote', note: 'South Branch has one WS-411. Express delivery can arrive by 3:15 PM today for ₹850.' },
]

export default function SupplierNotePanel({ canApply, saving, onApply }: {
  canApply: boolean
  saving: boolean
  onApply: (arrival: number) => void
}) {
  const [arrival, setArrival] = useState('')
  const [note, setNote] = useState(samples[0].note)
  const [result, setResult] = useState<Extraction | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  function updateNote(next: string) {
    setNote(next)
    setResult(null)
    setArrival('')
    setError('')
  }

  async function extract() {
    setBusy(true)
    setError('')
    setResult(null)
    setArrival('')

    try {
      const response = await fetch('/api/ai/supplier-note', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note: note.trim() }),
      })
      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          typeof data.detail === 'string' ? data.detail : 'Could not read the supplier note.',
        )
      }

      setResult(data)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not read the supplier note.')
    } finally {
      setBusy(false)
    }
  }

  const facts = result?.facts
  const westUpdate = facts?.part_number?.toUpperCase() === 'CP-210' && facts.arrival_text && /\bWest Branch\b/i.test(note)

  return (
    <section className="supplier-note bay-supplier-note">
      <h3>AI supplier-note reader</h3>
      <p className="bay-note-intro">Paste a supplier message or load a sample to extract the part number, quantity, arrival time, and delivery fee.</p>
      <div className="bay-filters bay-note-presets" role="group" aria-label="Sample supplier notes">
        {samples.map((sample) => (
          <button key={sample.label} type="button" disabled={busy} onClick={() => updateNote(sample.note)}>
            {sample.label}
          </button>
        ))}
      </div>
      <label htmlFor="supplier-note">Supplier message</label>
      <textarea
        id="supplier-note"
        value={note}
        rows={3}
        maxLength={1200}
        disabled={busy}
        onChange={(event) => updateNote(event.target.value)}
      />
      <button type="button" disabled={busy || !note.trim()} onClick={() => void extract()}>
        {busy ? 'Reading note…' : 'Extract details'}
      </button>

      {error && <p role="alert">{error}</p>}
      {facts && (
        <div role="status">
          <h4>Extracted details · Review before use</h4>
          <ul>
            <li>Part number: {facts.part_number ?? 'Not stated'}</li>
            <li>Quantity: {facts.quantity ?? 'Not stated'}</li>
            <li>Arrival: {facts.arrival_text ?? 'Not stated'}</li>
            <li>Delivery fee: {facts.fee_inr === null ? 'Not stated' : `₹${facts.fee_inr}`}</li>
          </ul>
          {facts.evidence && <blockquote>{facts.evidence}</blockquote>}
          {westUpdate && (
            <div className="schedule-heading">
              <label>
                Confirm West Branch’s new arrival today
                <input type="time" value={arrival} onChange={(event) => setArrival(event.target.value)} />
              </label>
              <button
                type="button"
                disabled={!canApply || saving || !arrival}
                onClick={() => {
                  const [hour, minute] = arrival.split(':').map(Number)
                  onApply(hour * 60 + minute)
                }}
              >
                {saving ? 'Applying…' : 'Apply reviewed arrival'}
              </button>
              {!canApply && <small>This action requires an active West Branch approval before a delay is recorded.</small>}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
