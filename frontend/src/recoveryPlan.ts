type Offer = {
  source: string
  part?: string
  arrival: number
  cost: number
}

export type Plan = Offer & {
  status: 'proposed'
  repair_start: number
  repair_end: number
  routine_start: number
  late_minutes: number
}

export type Option = Plan | (Offer & { status: 'rejected'; reason: string })

export type RecoveryActivity = {
  delay: {
    occurred_at: number
    previous_plan: Plan
    new_arrival: number
  } | null
  approved_plan: Plan | null
  delivery_requested: boolean
}

export const DAY = 1440
export const PICKUP = 960
export const FIXED_WORKSHOP_SLOT = { start: 540, end: 660 } as const
export const ROUTINE_DURATION = 60

export function routineOverlapsFixedJob(start: number) {
  return start < FIXED_WORKSHOP_SLOT.end && start + ROUTINE_DURATION > FIXED_WORKSHOP_SLOT.start
}

export const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

export function clock(minutes: number) {
  const hour = Math.floor(minutes / 60) % 24
  const minute = String(minutes % 60).padStart(2, '0')
  return `${hour % 12 || 12}:${minute} ${hour < 12 ? 'AM' : 'PM'}`
}

export function dateTime(minutes: number) {
  return `${minutes >= DAY ? 'Tomorrow, ' : ''}${clock(minutes)}`
}

export function pickupTiming(plan: Pick<Plan, 'repair_end'>, pickup = PICKUP) {
  const buffer = pickup - plan.repair_end

  if (buffer === 0) return 'No pickup buffer'
  if (buffer > 0) return `${buffer} min before pickup`

  const late = -buffer
  if (late < 60) return `${late} min after pickup`

  const hours = Math.floor(late / 60)
  const minutes = late % 60
  const duration = minutes ? `${hours} hr ${minutes} min` : `${hours} hr`
  return `${duration} after pickup`
}
