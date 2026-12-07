import { useEffect, useState } from 'react'

type DeliveryState = 'no_approval' | 'awaiting_request' | 'requested'

type Props = {
  source: string
  arrival: number
  disabled: boolean
}

export default function DeliveryStatus({ source, arrival, disabled }: Props) {
  const [status, setStatus] = useState<DeliveryState>()
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    fetch('/api/execution', { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error()
        return response.json()
      })
      .then((result: { status: DeliveryState }) => setStatus(result.status))
      .catch(() => {
        if (!controller.signal.aborted) {
          setError('Could not load delivery status. Refresh to retry.')
        }
      })

    return () => controller.abort()
  }, [])

  async function markRequested() {
    setSending(true)
    setError('')

    try {
      const response = await fetch('/api/execution/delivery-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source, arrival }),
      })
      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.detail ?? 'Could not save the delivery request.')
      }

      setStatus('requested')
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not save the delivery request.')
    } finally {
      setSending(false)
    }
  }

  return (
    <div>
      {status === 'requested' && <p role="status">Delivery requested · {source}</p>}

      {status === 'awaiting_request' && (
        <div className="schedule-heading">
          <span>Awaiting delivery request · {source}</span>
          <button type="button" disabled={disabled || sending} onClick={() => void markRequested()}>
            {sending ? 'Saving…' : 'Mark delivery requested'}
          </button>
        </div>
      )}

      {status === 'no_approval' && <p role="status">The approval changed. Refresh to continue.</p>}
      {!status && !error && <p role="status">Checking delivery status…</p>}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}