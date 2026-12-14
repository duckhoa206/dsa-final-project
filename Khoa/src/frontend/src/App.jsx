import { useEffect, useState } from 'react'
import { liveTickets } from './api/tickets.js'

export default function App({ tickets = liveTickets, mock = false }) {
  const [inventory, setInventory] = useState(null)
  const [sectionId, setSectionId] = useState('')
  const [customerId, setCustomerId] = useState('')
  const [hold, setHold] = useState(null)
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [inventoryError, setInventoryError] = useState('')
  const [holdError, setHoldError] = useState('')

  useEffect(() => {
    let active = true
    tickets.listSections().then(
      (value) => {
        if (active) {
          setInventory(value)
          setLoading(false)
        }
      },
      (error) => {
        if (active) {
          setInventoryError(error.message)
          setLoading(false)
        }
      },
    )
    return () => { active = false }
  }, [tickets])

  async function refreshInventory() {
    setLoading(true)
    setInventoryError('')
    try {
      setInventory(await tickets.listSections())
    } catch (error) {
      setInventoryError(error.message)
    } finally {
      setLoading(false)
    }
  }

  async function submitHold(event) {
    event.preventDefault()
    if (sending || loading || !selected?.available || !customerId.trim()) return
    setSending(true)
    setHoldError('')
    try {
      setHold(await tickets.createHold(sectionId, customerId.trim()))
    } catch (error) {
      setHoldError(error.message)
    } finally {
      await refreshInventory()
      setSending(false)
    }
  }

  const selected = inventory?.sections.find((section) => section.section_id === sectionId)

  return (
    <main>
      <header className="page-header">
        <h1>Đặt vé trận chung kết</h1>
        {mock && <span className="sample">Dữ liệu mẫu</span>}
      </header>
      <div className="booking">
        <section aria-labelledby="map-heading" className="map-panel">
          <h2 id="map-heading">Sơ đồ khán đài</h2>
          {inventory && <p>Giờ mô phỏng · Phút {inventory.current_minute}</p>}
          {loading && !inventory && <p role="status">Đang tải sơ đồ…</p>}
          {inventoryError && (
            <div className="notice">
              <p role="alert">{inventoryError}</p>
              <button type="button" onClick={refreshInventory}>Tải lại sơ đồ</button>
            </div>
          )}
          {inventory && (
            <div className="arena">
              <div className="pitch" aria-hidden="true"><span /></div>
              <div className="stands">
                {inventory.sections.map((section) => (
                  <button
                    className="stand"
                    type="button"
                    key={section.section_id}
                    aria-pressed={section.section_id === sectionId}
                    disabled={sending}
                    onClick={() => {
                      setSectionId(section.section_id)
                      setHoldError('')
                    }}
                  >
                    <strong>Khu {section.section_id}</strong>
                    <span>{section.available ? `Còn ${section.available}/${section.capacity} vé` : 'Hết vé'}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
        <section className="ticket-panel" aria-labelledby="ticket-heading">
          <h2 id="ticket-heading">Giữ chỗ</h2>
          <p>{selected ? `Khu ${selected.section_id} · ${selected.available} vé còn lại` : 'Chọn một khu trên sơ đồ.'}</p>
          <form onSubmit={submitHold}>
            <label htmlFor="customer">Mã khách</label>
            <input id="customer" value={customerId} required disabled={sending}
              onChange={(event) => setCustomerId(event.target.value)} />
            <button className="primary" disabled={Boolean(inventoryError) || !selected?.available || !customerId.trim() || sending || loading}>
              {sending ? 'Đang giữ chỗ…' : 'Giữ chỗ'}
            </button>
          </form>
          {holdError && <p className="error" role="alert">{holdError}</p>}
          {hold && (
            <div className="receipt" role="status">
              <strong>Mã giữ vé {hold.hold_id}</strong>
              <span>Khu {hold.section_id} · Hạn phút {hold.expires_at}</span>
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
