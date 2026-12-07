import { useState } from 'react'
import type { FormEvent } from 'react'
import { demoPassword, profiles } from './workshopSession'
import type { DemoProfile } from './workshopSession'
import { clock, PICKUP } from './recoveryPlan'

const profileOptions = ['advisor', 'parts'] as const

export default function WorkshopLogin({ onSignIn }: { onSignIn: (profile: DemoProfile, remember: boolean) => void }) {
  const [profile, setProfile] = useState<DemoProfile>('advisor')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [remember, setRemember] = useState(false)
  const [error, setError] = useState('')
  const selected = profiles[profile]

  function switchProfile(next: DemoProfile) {
    if (next === profile) return
    setProfile(next)
    setEmail('')
    setPassword('')
    setShowPassword(false)
    setError('')
  }

  function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (email.trim().toLowerCase() !== selected.email || password !== demoPassword) {
      setError('Use the demo credentials for the selected profile.')
      return
    }
    onSignIn(profile, remember)
  }

  return (
    <main className="bay-login">
      <section className="bay-login-entry" aria-labelledby="bay-login-title">
        <div className="bay-login-inner">
          <a className="bay-brand" href="#login"><span className="bay-brand-mark" aria-hidden="true" />BayRelay</a>
          <h1 id="bay-login-title">Sign in to BayRelay</h1>
          <p>Northside Motors · Demo workshop</p>

          <form className="bay-login-form" onSubmit={signIn}>
            <div className="bay-login-profiles" role="group" aria-label="Demo profile">
              {profileOptions.map((id) => (
                <button key={id} type="button" aria-pressed={profile === id} onClick={() => switchProfile(id)}>
                  {profiles[id].label}
                </button>
              ))}
            </div>
            <label htmlFor="bay-login-email">Demo email</label>
            <input id="bay-login-email" type="email" placeholder={selected.email} autoComplete="off" required value={email} aria-invalid={!!error}
              onChange={(event) => { setEmail(event.target.value); setError('') }} />
            <label htmlFor="bay-login-password">Demo password</label>
            <div className="bay-password">
              <input id="bay-login-password" type={showPassword ? 'text' : 'password'} autoComplete="off" required value={password} aria-invalid={!!error}
                onChange={(event) => { setPassword(event.target.value); setError('') }} />
              <button type="button" onClick={() => setShowPassword(!showPassword)}>
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
            <label className="bay-check"><input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} />Keep me signed in on this device</label>
            {error && <p className="bay-login-error" role="alert">{error}</p>}
            <button className="bay-login-primary" type="submit">Sign in <span aria-hidden="true">↗</span></button>
            <button className="bay-access-secondary" type="button" onClick={() => {
              setEmail(selected.email)
              setPassword(demoPassword)
              setError('')
            }}>Fill demo credentials</button>
          </form>

          <div className="bay-login-help">
            <span>Use the demo credentials provided here.</span>
            <a href="#faq">Open FAQs</a>
          </div>
        </div>
      </section>

      <aside className="bay-login-story" aria-labelledby="bay-login-story-title">
        <div>
          <p className="bay-login-location">Northside Motors · Bay 2</p>
          <h2 id="bay-login-story-title">Get the repair back on schedule.</h2>
          <p>Find a compatible part, compare arrival times, and keep the customer’s pickup in view.</p>
          <dl className="bay-login-scenario">
            <div><dt>Demo repair</dt><dd>RO-1042 · Coolant pump</dd></div>
            <div><dt>Promised pickup</dt><dd>{clock(PICKUP)}</dd></div>
          </dl>
        </div>
      </aside>
    </main>
  )
}
