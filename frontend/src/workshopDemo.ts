export const workshopLocation = 'Bay 2'
export const partnerBranches = ['West Branch', 'East Branch', 'North Branch', 'South Branch'] as const
export const stockLocations = [workshopLocation, ...partnerBranches] as const

type StockLocation = typeof stockLocations[number]

export type Stock = {
  location: StockLocation
  part: string
  name: string
  onHand: number
  reserved?: string
}

export const stock: Stock[] = [
  { location: workshopLocation, part: 'CP-210', name: 'Coolant pump', onHand: 1, reserved: 'RO-1041' },
  { location: workshopLocation, part: 'AF-310', name: 'Cabin air filter', onHand: 2 },
  { location: workshopLocation, part: 'WP-110', name: 'Wiper blade set', onHand: 1, reserved: 'RO-1047' },
  { location: workshopLocation, part: 'ALT-205', name: 'Alternator', onHand: 0 },
  { location: workshopLocation, part: 'WS-411', name: 'Wheel speed sensor', onHand: 0 },
  { location: 'West Branch', part: 'CP-210', name: 'Coolant pump', onHand: 1 },
  { location: 'East Branch', part: 'CP-210', name: 'Coolant pump', onHand: 2 },
  { location: 'East Branch', part: 'AF-310', name: 'Cabin air filter', onHand: 1 },
  { location: 'North Branch', part: 'CP-210', name: 'Coolant pump', onHand: 1 },
  { location: 'North Branch', part: 'ALT-205', name: 'Alternator', onHand: 1 },
  { location: 'South Branch', part: 'CP-210', name: 'Coolant pump', onHand: 1 },
  { location: 'South Branch', part: 'WS-411', name: 'Wheel speed sensor', onHand: 1 },
]

export function freeStock(item: Stock) {
  return item.onHand - Number(Boolean(item.reserved))
}

type DemoOrder = {
  order: string
  repair: string
  detail: string
  schedule: string
  state: string
  tone: 'good' | 'risk'
  risk: boolean
  recovery?: {
    title: string
    summary: string
    next: string
    location: StockLocation
  }
}

export const extraOrders: DemoOrder[] = [
  {
    order: 'RO-1044', repair: 'Cabin air filter replacement', detail: 'AF-310 · Bay 2', schedule: 'Pickup 4:30 PM',
    state: 'Stock available', tone: 'good', risk: false,
    recovery: {
      title: 'Use local stock',
      summary: 'Bay 2 has two unreserved filters. Allocate one to keep the 4:30 PM pickup.',
      next: 'View Bay 2 stock', location: workshopLocation,
    },
  },
  {
    order: 'RO-1045', repair: 'Alternator replacement', detail: 'ALT-205 · North Branch', schedule: 'Pickup 5:00 PM',
    state: 'Pickup at risk', tone: 'risk', risk: true,
    recovery: {
      title: 'Reschedule pickup',
      summary: 'North has the part, but the earliest delivery is tomorrow at 9:00 AM. Confirm a new slot and pickup time.',
      next: 'View North Branch stock', location: 'North Branch',
    },
  },
  {
    order: 'RO-1046', repair: 'Wheel speed sensor replacement', detail: 'WS-411 · South Branch', schedule: 'Pickup 4:45 PM',
    state: 'Pickup at risk', tone: 'risk', risk: true,
    recovery: {
      title: 'Confirm expedited delivery',
      summary: 'The standard courier arrives at 5:15 PM. South has one sensor available. Check whether express collection can meet the cutoff.',
      next: 'View South Branch stock', location: 'South Branch',
    },
  },
  {
    order: 'RO-1047', repair: 'Wiper blade replacement', detail: 'WP-110 · Bay 2', schedule: 'Pickup 5:15 PM',
    state: 'Stock reserved', tone: 'good', risk: false,
  },
]
