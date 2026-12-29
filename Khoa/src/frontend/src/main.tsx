import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { createMockTickets, liveTickets } from './api/tickets'
import { seatOffers } from './data/demo-seats'
import { keepInMemoryOnly } from './lib/my-tickets'
// Be Vietnam Pro có đủ dấu tiếng Việt, chỉ nạp ba độ đậm đang dùng.
import '@fontsource/be-vietnam-pro/400.css'
import '@fontsource/be-vietnam-pro/600.css'
import '@fontsource/be-vietnam-pro/700.css'
import './styles.css'

const mock = import.meta.env.VITE_TICKET_MODE === 'mock'
async function makePreviewTickets() {
  keepInMemoryOnly()
  const fixture = structuredClone((await import('../../../../tests/direct_hold_fixture.json')).default)
  for (const offer of seatOffers) {
    if (!fixture.sections.value.sections.some(section => section.section_id === offer.sectionId)) {
      fixture.sections.value.sections.push({ section_id: offer.sectionId, capacity: offer.capacity ?? 1, available: offer.capacity ?? 1 })
    }
  }
  return createMockTickets(fixture)
}

const tickets = mock ? await makePreviewTickets() : liveTickets

const root = document.getElementById('root')
if (!root) throw new Error('Không tìm thấy phần tử gốc của ứng dụng.')

createRoot(root).render(
  <StrictMode>
    <App tickets={tickets} mock={mock} />
  </StrictMode>,
)
