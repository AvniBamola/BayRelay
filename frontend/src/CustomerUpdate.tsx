import { useRef, useState } from 'react'
import { clock, dateTime, DAY, PICKUP } from './recoveryPlan'
import type { Plan } from './recoveryPlan'

type Props = {
  approved: Plan
  blocked: boolean
  draft: string
  setDraft: (draft: string) => void
}

export default function CustomerUpdate({ approved, blocked, draft, setDraft }: Props) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')
  const editor = useRef<HTMLTextAreaElement>(null)
  const ready = approved.repair_end < DAY ? 'today at ' + clock(approved.repair_end) : dateTime(approved.repair_end)
  const template = `Hi, this is Northside Motors with an update on your coolant pump replacement. Your repair is estimated to be ready ${ready}. Your scheduled pickup is at ${clock(PICKUP)}.`
  const message = draft.trim()

  async function generateDraft() {
    setLoading(true)
    setError('')
    setFeedback('')
    try {
      const response = await fetch('/api/customer-update/draft', { method: 'POST' })
      const result = await response.json()
      if (!response.ok) {
        throw new Error(result.detail ?? 'Could not generate the customer update.')
      }
      const nextDraft = typeof result.draft === 'string' ? result.draft.trim() : ''
      if (!nextDraft) throw new Error('The draft came back empty.')
      setDraft(nextDraft)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not generate the draft.')
    } finally {
      setLoading(false)
    }
  }

  function useTemplate() {
    setDraft(template)
    setError('')
    setFeedback('')
  }

  async function copyDraft() {
    try {
      await navigator.clipboard.writeText(message)
      setFeedback('Draft copied.')
    } catch {
      editor.current?.focus()
      editor.current?.select()
      setFeedback('Draft selected. Press Cmd+C or Ctrl+C to copy.')
    }
  }

  return (
    <>
      <div className="bay-handoff-heading">
        <h2 id="bay-message-title">Customer message</h2>
        <span className="bay-tag">{draft.trim() ? 'Draft for review' : 'Ready to compose'}</span>
      </div>
      <p className="bay-handoff-help">Generate a draft from the approved plan or start with the workshop template.</p>
      <div className="bay-message-workbench">
        <div>
          <label className="bay-handoff-label" htmlFor="bay-message-editor">Message draft</label>
          <textarea
            ref={editor}
            id="bay-message-editor"
            className="bay-message-editor"
            disabled={blocked || loading}
            value={draft}
            placeholder="Write or generate your update here."
            onChange={(event) => {
              setDraft(event.target.value)
              setFeedback('')
            }}
            rows={7}
          />
          <span className="bay-message-count">{message.length} characters</span>
        </div>
        <section className="bay-message-preview" aria-labelledby="bay-message-preview-title">
          <h3 id="bay-message-preview-title">{message ? 'Message preview' : 'Template preview'}</h3>
          <p>{message || template}</p>
        </section>
      </div>
      <div className="bay-flow-actions bay-message-actions">
        <button className="bay-flow-button" type="button" disabled={blocked || loading} onClick={() => void generateDraft()}>
          {loading ? 'Generating…' : message ? 'Regenerate with AI' : 'Generate AI draft'}
        </button>
        <button className="bay-flow-button" type="button" disabled={blocked || loading} onClick={useTemplate}>Use template</button>
        <button className="bay-flow-button" data-primary="true" type="button" disabled={blocked || loading || !message} onClick={() => void copyDraft()}>Copy draft</button>
      </div>
      {error && <p role="alert" className="bay-handoff-help">{error} You can use the workshop template.</p>}
      {feedback && <p role="status" className="bay-handoff-help">{feedback}</p>}
    </>
  )
}
