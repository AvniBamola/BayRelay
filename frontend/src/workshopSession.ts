export const profiles = {
  advisor: { name: 'Riya', label: 'Service advisor', email: 'riya@bayrelay.example', home: 'overview' },
  parts: { name: 'Parts desk', label: 'Parts coordinator', email: 'parts@bayrelay.example', home: 'suppliers' },
} as const

export type DemoProfile = keyof typeof profiles
export type StartPage = 'profile' | 'overview' | 'suppliers' | 'recovery'
export type WorkshopPreferences = {
  startPage: StartPage
  density: 'comfortable' | 'compact'
  reduceMotion: boolean
}

export const demoPassword = 'BayRelayDemo!'
export const defaultPreferences: WorkshopPreferences = {
  startPage: 'profile',
  density: 'comfortable',
  reduceMotion: false,
}

const sessionKey = 'bayrelay.demo.profile'
const preferencesKey = 'bayrelay.workspace.preferences'

export function loadSession(): DemoProfile | null {
  try {
    const profile = window.sessionStorage.getItem(sessionKey) ?? window.localStorage.getItem(sessionKey)
    return profile === 'advisor' || profile === 'parts' ? profile : null
  } catch {
    return null
  }
}

export function storeSession(profile: DemoProfile | null, remember = false) {
  try {
    if (profile && !remember) window.sessionStorage.setItem(sessionKey, profile)
    else window.sessionStorage.removeItem(sessionKey)
  } catch {
    // Demo access can continue without browser storage.
  }
  try {
    if (profile && remember) window.localStorage.setItem(sessionKey, profile)
    else window.localStorage.removeItem(sessionKey)
  } catch {
    // Demo access can continue without browser storage.
  }
}

export function loadPreferences(): WorkshopPreferences {
  try {
    const raw = window.localStorage.getItem(preferencesKey)
    if (!raw) return defaultPreferences
    const values = JSON.parse(raw)
    const startPage = values?.startPage
    return {
      startPage: startPage === 'overview' || startPage === 'suppliers' || startPage === 'recovery' ? startPage : 'profile',
      density: values?.density === 'compact' ? 'compact' : 'comfortable',
      reduceMotion: values?.reduceMotion === true,
    }
  } catch {
    return defaultPreferences
  }
}

export function storePreferences(preferences: WorkshopPreferences) {
  try {
    window.localStorage.setItem(preferencesKey, JSON.stringify(preferences))
    return true
  } catch {
    return false
  }
}
