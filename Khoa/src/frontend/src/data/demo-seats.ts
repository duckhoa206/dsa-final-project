import demoSeatLayout from '@/assets/demo-seats.json'

export type SeatOffer = {
  id: string
  stadiumSection: string
  row: string
  priceCents: number
  sectionId?: string
  number?: number
}

export const seatOffers = demoSeatLayout.map(seat => ({
  ...seat,
  id: `${seat.stadiumSection}-${seat.row}`,
})) satisfies readonly SeatOffer[]

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
export const formatOfferPrice = (cents: number) => usd.format(cents / 100)
