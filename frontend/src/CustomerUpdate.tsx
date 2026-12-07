import { useState } from 'react'

export default function CustomerUpdate({ disabled }: { disabled: boolean }) {
  const [draft, setDraft] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function generateDraft() {
    setLoading(true)
    setError('')

    try {
      const response = await fetch('/api/customer-update/draft', {
        method: 'POST',
      })
      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.detail ?? 'Could not generate the customer update.')
      }

      setDraft(result.draft)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not generate the draft.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <section aria-labelledby="customer-update-heading">
      <h3 id="customer-update-heading">Customer update</h3>
      <button type="button" disabled={disabled || loading} onClick={() => void generateDraft()}>
        {loading ? 'Generating…' : draft ? 'Regenerate draft' : 'Generate customer draft'}
      </button>

      {error && <p role="alert">{error}</p>}

      {draft && (
        <div>
          <label htmlFor="customer-update-draft">Review and edit the draft</label>
          <textarea
            id="customer-update-draft"
            rows={5}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            style={{ display: 'block', width: '100%' }}
          />
        </div>
      )}
    </section>
  )
}