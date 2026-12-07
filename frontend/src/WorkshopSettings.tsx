import { useState } from 'react'
import type { FormEvent } from 'react'
import { clock, PICKUP } from './recoveryPlan'
import { defaultPreferences, profiles } from './workshopSession'
import type { DemoProfile, StartPage, WorkshopPreferences } from './workshopSession'

export default function WorkshopSettings({ profile, preferences, onSave, onSignOut }: {
  profile: DemoProfile
  preferences: WorkshopPreferences
  onSave: (preferences: WorkshopPreferences) => boolean
  onSignOut: () => void
}) {
  const [draft, setDraft] = useState(preferences)
  const [message, setMessage] = useState('')
  const account = profiles[profile]
  const changed = draft.startPage !== preferences.startPage || draft.density !== preferences.density || draft.reduceMotion !== preferences.reduceMotion

  function update(next: Partial<WorkshopPreferences>) {
    setDraft({ ...draft, ...next })
    setMessage('')
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const saved = onSave(draft)
    setMessage(saved ? 'Workspace preferences saved.' : 'Preferences applied for this session. Browser storage is unavailable.')
  }

  return (
    <main className="bay-content bay-access-page" id="bay-settings">
      <header className="bay-page-header">
        <div><h1>Settings</h1><p>Manage your dashboard preferences and demo session.</p></div>
      </header>
      <div className="bay-access-grid">
        <form className="bay-panel bay-access-card" onSubmit={save} aria-labelledby="bay-preferences-title">
          <h2 id="bay-preferences-title">Workspace preferences</h2>
          <p>These preferences apply to this browser.</p>
          <div className="bay-setting">
            <label htmlFor="bay-start-page">Start page</label>
            <small>Opens after your next sign-in.</small>
            <select id="bay-start-page" value={draft.startPage} onChange={(event) => update({ startPage: event.target.value as StartPage })}>
              <option value="profile">Use profile default</option>
              <option value="overview">Workshop Overview</option>
              <option value="suppliers">Parts &amp; Suppliers</option>
              <option value="recovery">Recovery Studio</option>
            </select>
          </div>
          <div className="bay-setting">
            <label htmlFor="bay-density">Dashboard density</label>
            <small>Compact mode reduces spacing between cards and table rows.</small>
            <select id="bay-density" value={draft.density} onChange={(event) => update({ density: event.target.value === 'compact' ? 'compact' : 'comfortable' })}>
              <option value="comfortable">Comfortable</option>
              <option value="compact">Compact</option>
            </select>
          </div>
          <div className="bay-setting">
            <label className="bay-check"><input type="checkbox" checked={draft.reduceMotion} onChange={(event) => update({ reduceMotion: event.target.checked })} />Reduce motion</label>
            <small>Turns off interface transitions and animations while enabled.</small>
          </div>
          <div className="bay-access-actions">
            <button className="bay-login-primary" type="submit" disabled={!changed}>Save preferences</button>
            <button className="bay-access-secondary" type="button" onClick={() => {
              setDraft(defaultPreferences)
              setMessage('')
            }}>Restore defaults</button>
          </div>
          {message && <p className="bay-setting-feedback" role="status">{message}</p>}
        </form>
        <div className="bay-access-side">
          <section className="bay-panel bay-access-card" aria-labelledby="bay-account-title">
            <h2 id="bay-account-title">Demo session</h2>
            <dl className="bay-access-facts">
              <div><dt>Profile</dt><dd>{account.label}</dd></div>
              <div><dt>Signed in as</dt><dd>{account.email}</dd></div>
            </dl>
            <button className="bay-access-secondary" type="button" onClick={onSignOut}>Sign out</button>
          </section>
          <section className="bay-panel bay-access-card" aria-labelledby="bay-workshop-facts">
            <h2 id="bay-workshop-facts">Workshop details</h2>
            <dl className="bay-access-facts">
              <div><dt>Dealership</dt><dd>Northside Motors</dd></div>
              <div><dt>Workshop bay</dt><dd>Bay 2</dd></div>
              <div><dt>Demo pickup</dt><dd>{clock(PICKUP)}</dd></div>
            </dl>
            <a href="#faq">Open FAQs</a>
          </section>
        </div>
      </div>
    </main>
  )
}
