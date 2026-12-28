// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 28/12/2026
// Nội dung: Vị trí và giá vé demo

import type { Inventory } from '@/api/tickets'
import demoSeatLayout from '@/assets/demo-seats.json'

export type SeatOffer = {
  id: string
  stadiumSection: string
  row: string
  priceCents: number
  sectionId?: string
  number?: number
  capacity?: number
}

// Khu bán nhiều vé (sức chứa lớn hơn 1) không gắn với một ghế cụ thể.
export const zoneOf = (inventory: Inventory | null, sectionId?: string) =>
  inventory?.sections.find(section => section.section_id === sectionId && section.capacity > 1)

export const seatOffers = demoSeatLayout.map(seat => ({
  ...seat,
  id: `${seat.stadiumSection}-${seat.row}`,
})) satisfies readonly SeatOffer[]

export const sectionLabel = (offers: readonly SeatOffer[], sectionId: string) => {
  const offer = offers.find(item => item.sectionId === sectionId)
  return offer ? `Phân khu ${offer.stadiumSection}` : `Khu ${sectionId}`
}

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
export const formatOfferPrice = (cents: number) => usd.format(cents / 100)
