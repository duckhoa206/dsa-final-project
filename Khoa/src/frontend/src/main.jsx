import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { createMockTickets, liveTickets } from './api/tickets.js'
import './styles.css'

const mock = import.meta.env.VITE_TICKET_MODE === 'mock'
const tickets = mock
  ? createMockTickets((await import('../../../../tests/direct_hold_fixture.json')).default)
  : liveTickets

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App tickets={tickets} mock={mock} />
  </StrictMode>,
)
