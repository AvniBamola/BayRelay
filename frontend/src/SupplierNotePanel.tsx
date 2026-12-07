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

export default function SupplierNotePanel({ canApply, saving, onApply }: {
  canApply: boolean
  saving: boolean
  onApply: (arrival: number) => void
}) {
  const [arrival, setArrival] = useState('')
  const [note, setNote] = useState(
    'West Branch has one CP-210. Courier can arrive by noon. Delivery costs ₹500.',
  )
  const [result, setResult] = useState<Extraction | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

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

  return (
    <section className="supplier-note">
      <h3>AI supplier-note reader</h3>
      <label htmlFor="supplier-note">Supplier message</label>
      <textarea
        id="supplier-note"
        value={note}
        rows={3}
        maxLength={1200}
        disabled={busy}
        onChange={(event) => {
          setNote(event.target.value)
          setResult(null)
          setError('')
        }}
      />
      <button type="button" disabled={busy || !note.trim()} onClick={() => void extract()}>
        {busy ? 'Reading note…' : 'Extract details'}
      </button>

      {error && <p role="alert">{error}</p>}
      {result && (
        <div role="status">
          <h4>Extracted details · Review before use</h4>
          <ul>
            <li>Part number: {result.facts.part_number ?? 'Not stated'}</li>
            <li>Quantity: {result.facts.quantity ?? 'Not stated'}</li>
            <li>Arrival: {result.facts.arrival_text ?? 'Not stated'}</li>
            <li>Delivery fee: {result.facts.fee_inr === null ? 'Not stated' : `₹${result.facts.fee_inr}`}</li>
          </ul>
          {result.facts.evidence && <blockquote>{result.facts.evidence}</blockquote>}
          {result.facts.part_number?.toUpperCase() === 'CP-210' &&
  result.facts.arrival_text &&
  /\bWest Branch\b/i.test(note) && (
    <div className="schedule-heading">
      <label>
        Confirm West Branch’s new arrival today
        <input
          type="time"
          value={arrival}
          onChange={(event) => setArrival(event.target.value)}
        />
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