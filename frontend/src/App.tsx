import { useEffect, useState } from 'react'
import RecoveryStudio from './RecoveryStudio'
import type { RecoveryView } from './RecoveryStudio'
import WorkshopFaq from './WorkshopFaq'
import WorkshopLogin from './WorkshopLogin'
import WorkshopOverview from './WorkshopOverview'
import type { Shortage } from './WorkshopOverview'
import WorkshopSettings from './WorkshopSettings'
import { loadPreferences, loadSession, profiles, storePreferences, storeSession } from './workshopSession'
import type { DemoProfile, WorkshopPreferences } from './workshopSession'
import './WorkshopConsole.css'
import './WorkshopAccess.css'

type DashboardView = 'overview' | RecoveryView
type View = DashboardView | 'login' | 'faq' | 'settings'

const dashboards = {
  overview: { title: 'Workshop Overview', nav: 'Overview', description: '' },
  suppliers: { title: 'Parts & Suppliers', nav: 'Parts & Suppliers', description: 'Find the right part across locations and compare delivery costs against promised pickup times.' },
  recovery: { title: 'Recovery Studio', nav: 'Recovery Studio', description: 'Compare recovery plans against the promised pickup.' },
  approvals: { title: 'Approvals & Execution', nav: 'Approvals', description: 'Review the plan and record the delivery request.' },
  customer: { title: 'Customer Updates', nav: 'Customer Updates', description: 'Prepare an update from the approved plan.' },
  activity: { title: 'Activity & Replanning', nav: 'Activity', description: 'Trace the disruption, decisions, and revised pickup forecast.' },
} satisfies Record<DashboardView, { title: string; nav: string; description: string }>

const views: DashboardView[] = ['overview', 'suppliers', 'recovery', 'approvals', 'customer', 'activity']

function currentView(): View {
  const view = window.location.hash.slice(1)
  if (view === 'faq' || view === 'settings' || view === 'login') return view
  return views.find((candidate) => candidate === view) ?? 'overview'
}

function WorkshopPages({ view }: { view: DashboardView | undefined }) {
  const [shortages, setShortages] = useState<Shortage[] | null>(null)
  const [error, setError] = useState(false)
  const isOverview = view === 'overview'

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/shortages', { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Could not load shortages.')
        return response.json()
      })
      .then(setShortages)
      .catch(() => {
        if (!controller.signal.aborted) setError(true)
      })
    return () => controller.abort()
  }, [])

  return (
    <main className={isOverview ? 'bay-content bay-content-overview' : 'bay-content'} hidden={!view}>
      {isOverview ? (
        <section className="bay-hero" aria-labelledby="bay-hero-title">
          <div className="bay-hero-inner">
            <p className="bay-hero-label">AI-assisted parts shortage resolution</p>
            <h1 id="bay-hero-title">Keep repairs moving when parts run short.</h1>
            <p>BayRelay helps dealership service advisors spot parts shortages, compare supplier options, and replan repairs around promised pickup times.</p>
            {!!shortages?.length && <a className="bay-primary" href="#recovery">Review recovery plan <span aria-hidden="true">↗</span></a>}
          </div>
        </section>
      ) : view && (
        <header className="bay-page-header">
          <div>
            <h1>{dashboards[view].title}</h1>
            <p>{dashboards[view].description}</p>
          </div>
          {view !== 'suppliers' && shortages?.some((item) => item.repair_order === 'RO-1042') && (
            <span className="bay-context">RO-1042</span>
          )}
        </header>
      )}

      {error && <p role="alert" className="bay-notice">Couldn’t load shortages. Check that FastAPI is running.</p>}
      {!error && shortages === null && <p role="status" className="bay-notice">Checking inventory…</p>}
      {isOverview && shortages && <WorkshopOverview shortages={shortages} />}
      {!isOverview && shortages?.length === 0 && (
        <p className="bay-notice">There are no parts shortages in the demo workshop.</p>
      )}

      {!!shortages?.length && (
        <div className="bay-detail" hidden={isOverview || !view}>
          <RecoveryStudio view={view === 'overview' || !view ? 'recovery' : view} />
        </div>
      )}
    </main>
  )
}

export default function App() {
  const [view, setView] = useState(currentView)
  const [profile, setProfile] = useState(loadSession)
  const [preferences, setPreferences] = useState(loadPreferences)

  useEffect(() => {
    function updateView() {
      setView(currentView())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', updateView)
    return () => window.removeEventListener('hashchange', updateView)
  }, [])

  function openView(next: View) {
    setView(next)
    window.location.hash = next
    window.scrollTo(0, 0)
  }

  function signIn(next: DemoProfile, remember: boolean) {
    storeSession(next, remember)
    setProfile(next)
    const start = preferences.startPage === 'profile' ? profiles[next].home : preferences.startPage
    openView(view === 'overview' || view === 'login' ? start : view)
  }

  function signOut() {
    storeSession(null)
    setProfile(null)
    openView('login')
  }

  function savePreferences(next: WorkshopPreferences) {
    setPreferences(next)
    return storePreferences(next)
  }

  if (!profile && view !== 'faq') {
    return <div className="bay-shell"><WorkshopLogin onSignIn={signIn} /></div>
  }

  const page = view === 'login' ? 'overview' : view
  const dashboard = page === 'faq' || page === 'settings' ? undefined : page
  return (
    <div className="bay-shell" data-density={preferences.density} data-reduce-motion={preferences.reduceMotion}>
      <header className="bay-topbar bay-account-topbar" data-signed-in={!!profile}>
        <div className="bay-topbar-inner">
          <a className="bay-brand" href={profile ? '#overview' : '#login'} aria-label="BayRelay">
            <span className="bay-brand-mark" aria-hidden="true" />
            <span>BayRelay</span>
          </a>
          {profile && (
            <nav className="bay-nav" aria-label="Dashboard views">
              {views.map((id) => (
                <a key={id} href={'#' + id} aria-current={page === id ? 'page' : undefined}>{dashboards[id].nav}</a>
              ))}
            </nav>
          )}
          <nav className="bay-account-nav" aria-label="Workspace menu">
            {profile && <span className="bay-account-workshop"><strong>Bay 2</strong><small>Northside Motors</small></span>}
            <a href="#faq" aria-current={page === 'faq' ? 'page' : undefined}>FAQs</a>
            {profile
              ? <a href="#settings" aria-current={page === 'settings' ? 'page' : undefined}>Settings</a>
              : <a href="#login">Sign in</a>}
          </nav>
        </div>
      </header>

      {profile && <WorkshopPages view={dashboard} />}
      {page === 'faq' && <WorkshopFaq />}
      {page === 'settings' && profile && (
        <WorkshopSettings profile={profile} preferences={preferences} onSave={savePreferences} onSignOut={signOut} />
      )}
    </div>
  )
}
