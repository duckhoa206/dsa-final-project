// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 28/12/2026
// Nội dung: Danh mục World Cup 2026 cho đồ án DSA

import { memo, useEffect, useId, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { Minus, Plus, Scan } from 'lucide-react'
import { Button } from '@/components/ui/button'
import field from '@/assets/stadium-field.svg'
import type { PitchPhoto, StadiumGeometry } from '@/api/catalog'
import { zoneOf } from '@/data/demo-seats'
import type { SeatOffer } from '@/data/demo-seats'
import type { Inventory } from '../api/tickets'

type Point = { x: number; y: number }
type Camera = Point & { zoom: number }
type MapSection = StadiumGeometry['sections'][number]
type DemoSeat = SeatOffer & { sectionId: string }
type SeatsBySection = ReadonlyMap<string, DemoSeat[]>
type MapProps = {
  geometry: StadiumGeometry
  inventory: Inventory | null
  offers: readonly SeatOffer[]
  selectedSection: string
  disabled: boolean
  onSelect: (sectionId: string) => void
  previewSection: string | null
  focusedOffer: SeatOffer | null
  allowWaitlist: boolean
  heldSection?: string
  pitchPhoto?: PitchPhoto | null
}

const fit: Camera = { x: 0, y: 0, zoom: 1 }
const maxZoom = 12
const detailZoom = 3.6
const panDirections: Readonly<Record<string, Point>> = {
  ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 },
}
function groupSeats(offers: readonly SeatOffer[]) {
  const grouped = new Map<string, DemoSeat[]>()
  for (const offer of offers) {
    if (!offer.sectionId) continue
    const seats = grouped.get(offer.stadiumSection) ?? []
    seats.push({ ...offer, sectionId: offer.sectionId })
    grouped.set(offer.stadiumSection, seats)
  }
  for (const seats of grouped.values()) seats.sort((a, b) => Number(a.row) - Number(b.row))
  return grouped
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function midpoint(a: Point, b: Point) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function getAvailability(inventory: Inventory | null, seat?: SeatOffer) {
  return seat ? (inventory?.sections.find(entry => entry.section_id === seat.sectionId)?.available ?? 0) : 0
}

function PitchArt({ geometry, photo }: { geometry: StadiumGeometry; photo?: PitchPhoto | null }) {
  return photo
    ? <image href={photo.url} x={geometry.width * .35} y={geometry.height * .387} width={geometry.width * .30}
        height={geometry.height * .226} preserveAspectRatio="xMidYMid meet" pointerEvents="none" />
    : <image href={field} width={geometry.width} height={geometry.height} pointerEvents="none" />
}

function PitchCredit({ photo }: { photo: PitchPhoto }) {
  return <p className="seat-map-note">Ảnh minh họa mặt sân: <a href={photo.source}>{photo.author}</a> · <a href={photo.license_url}>Giấy phép</a></p>
}

const StadiumDrawing = memo(function StadiumDrawing({
  geometry, detail, inventory, selectedSection, inspected, previewSection, seatsBySection, location, heldSection, pitchPhoto,
}: { geometry: StadiumGeometry; detail: boolean; inventory: Inventory | null; selectedSection: string; inspected: string | null; previewSection: string | null; seatsBySection: SeatsBySection; location?: string; heldSection?: string; pitchPhoto?: PitchPhoto | null }) {
  const { width, height, sections } = geometry
  const id = useId()
  const patternId = (section: MapSection) => `${id}-${section.number}`
  return (
    <>
      {detail && (
        <defs>
          {sections.map(section => (
            <pattern key={section.number} id={patternId(section)} patternUnits="userSpaceOnUse"
              x={section.x - .69} y={section.y - .92} width="1.38" height="1.84"
              patternTransform={`rotate(${section.rotation} ${section.x} ${section.y})`}>
              <circle cx=".69" cy=".92" r=".45" className="seat-dot-muted" />
            </pattern>
          ))}
        </defs>
      )}
      <rect width={width} height={height} className="stadium-floor" />
      <PitchArt geometry={geometry} photo={pitchPhoto} />
      {sections.map(section => {
        const seats = seatsBySection.get(section.number) ?? []
        const available = seats.some(seat => getAvailability(inventory, seat) > 0)
        const selected = seats.some(seat => seat.sectionId === selectedSection && (getAvailability(inventory, seat) > 0 || seat.sectionId === heldSection))
        const located = location === section.number
        return (
          <g key={section.number}>
            <path d={section.outline} data-map-section={section.number}
              className="stadium-section" data-tier={section.number[0]}
              data-available={available} data-selected={selected}
              data-located={located}
              data-inspected={inspected === section.number} data-preview={previewSection === section.number} />
            {detail
              ? <path d={section.outline} fill={`url(#${patternId(section)})`} pointerEvents="none" />
              : <text x={section.x} y={section.y} dy=".34em" className="stadium-label" textAnchor="middle"
                  data-available={available}
                  data-located={located}
                  transform={section.verticalLabel ? `rotate(-90 ${section.x} ${section.y})` : undefined}>{section.number}</text>}
            {detail && seats.map((seat, index) => {
              if (getAvailability(inventory, seat) <= 0 && seat.sectionId !== heldSection) return null
              const offset = (index - (seats.length - 1) / 2) * 3.68
              return (
                <g key={seat.id} data-map-section={section.number} data-map-seat={seat.id} className="stadium-seat"
                  transform={`rotate(${section.rotation} ${section.x} ${section.y})`}
                  data-selected={seat.sectionId === selectedSection}>
                  <circle cx={section.x} cy={section.y + offset} r={seats.length > 1 ? 1.6 : 2.1} fill="transparent" />
                  <circle cx={section.x} cy={section.y + offset} r=".78" className="stadium-seat-marker" />
                </g>
              )
            })}
          </g>
        )
      })}
    </>
  )
})

const noSeats: SeatsBySection = new Map()

export function TicketLocationMap({ geometry, offer, assigned, pitchPhoto }: {
  geometry: StadiumGeometry; offer: SeatOffer; assigned: boolean; pitchPhoto?: PitchPhoto | null
}) {
  return (
    <div className="seat-map ticket-location-map">
      <svg viewBox={`0 0 ${geometry.width} ${geometry.height}`} role="img"
        aria-label={`Phân khu ${offer.stadiumSection}${assigned ? `, hàng ${offer.row}` : ''} trên sơ đồ MetLife`}>
        <StadiumDrawing geometry={geometry} detail={false} inventory={null} selectedSection=""
          inspected={null} previewSection={null} seatsBySection={noSeats} location={offer.stadiumSection} pitchPhoto={pitchPhoto} />
      </svg>
      {pitchPhoto && <PitchCredit photo={pitchPhoto} />}
    </div>
  )
}

const MinimapDrawing = memo(function MinimapDrawing({ geometry, inventory, seatsBySection, pitchPhoto }: {
  geometry: StadiumGeometry; inventory: Inventory | null; seatsBySection: SeatsBySection; pitchPhoto?: PitchPhoto | null
}) {
  const { width, height, sections } = geometry
  return (
    <g pointerEvents="none">
      <rect width={width} height={height} className="stadium-floor" />
      <PitchArt geometry={geometry} photo={pitchPhoto} />
      {sections.map(section => (
        <path key={section.number} d={section.outline} className="stadium-section" data-tier={section.number[0]}
          data-available={seatsBySection.get(section.number)?.some(seat => getAvailability(inventory, seat) > 0) ?? false} />
      ))}
    </g>
  )
})

function StadiumMinimap({ geometry, view, inventory, seatsBySection, onMove, pitchPhoto }: {
  geometry: StadiumGeometry
  view: Camera
  inventory: Inventory | null
  seatsBySection: SeatsBySection
  onMove: (position: Point) => void
  pitchPhoto?: PitchPhoto | null
}) {
  const { width, height } = geometry
  const drag = useRef<{ pointerId: number; offset: Point } | null>(null)
  const visibleWidth = width / view.zoom
  const visibleHeight = height / view.zoom
  const visibleRight = view.x + visibleWidth
  const visibleBottom = view.y + visibleHeight

  function minimapPoint(event: PointerEvent<SVGSVGElement>) {
    const bounds = event.currentTarget.getBoundingClientRect()
    return {
      x: (event.clientX - bounds.left) * width / bounds.width,
      y: (event.clientY - bounds.top) * height / bounds.height,
    }
  }

  function startDrag(event: PointerEvent<SVGSVGElement>) {
    if (event.button !== 0 || drag.current) return
    const point = minimapPoint(event)
    const inside = point.x >= view.x && point.x <= visibleRight && point.y >= view.y && point.y <= visibleBottom
    const offset = inside ? { x: point.x - view.x, y: point.y - view.y } : { x: visibleWidth / 2, y: visibleHeight / 2 }
    drag.current = { pointerId: event.pointerId, offset }
    event.currentTarget.setPointerCapture(event.pointerId)
    if (!inside) onMove({ x: point.x - offset.x, y: point.y - offset.y })
  }

  function moveDrag(event: PointerEvent<SVGSVGElement>) {
    const gesture = drag.current
    if (gesture?.pointerId !== event.pointerId) return
    const point = minimapPoint(event)
    onMove({ x: point.x - gesture.offset.x, y: point.y - gesture.offset.y })
  }

  function endDrag(event: PointerEvent<SVGSVGElement>) {
    if (drag.current?.pointerId === event.pointerId) drag.current = null
  }

  return (
    <svg className="stadium-minimap" viewBox={`0 0 ${width} ${height}`} role="group" tabIndex={0}
      aria-label="Bản đồ thu nhỏ" aria-description="Bấm, kéo hoặc dùng phím mũi tên để di chuyển vùng đang xem"
      onPointerDown={startDrag} onPointerMove={moveDrag} onLostPointerCapture={endDrag}
      onPointerUp={endDrag} onPointerCancel={endDrag}
      onKeyDown={event => {
        const direction = panDirections[event.key]
        if (!direction) return
        event.preventDefault()
        onMove({ x: view.x + direction.x * visibleWidth / 4, y: view.y + direction.y * visibleHeight / 4 })
      }}>
      <MinimapDrawing geometry={geometry} inventory={inventory} seatsBySection={seatsBySection} pitchPhoto={pitchPhoto} />
      <path className="minimap-shade" fillRule="evenodd"
        d={`M0 0H${width}V${height}H0Z M${view.x} ${view.y}H${visibleRight}V${visibleBottom}H${view.x}Z`} />
      <rect className="minimap-viewport" x={view.x} y={view.y} width={visibleWidth} height={visibleHeight}
        vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

export function StadiumSeatMap({ geometry, inventory, offers, selectedSection, previewSection, focusedOffer, disabled, onSelect, allowWaitlist, heldSection, pitchPhoto }: MapProps) {
  const { width, height, sections } = geometry
  const center = { x: width / 2, y: height / 2 }
  const sectionsByNumber = useMemo(() => new Map(sections.map(section => [section.number, section])), [sections])

  function place(zoom: number, x: number, y: number): Camera {
    return { zoom, x: clamp(x, 0, width - width / zoom), y: clamp(y, 0, height - height / zoom) }
  }

  function zoomAt(view: Camera, zoom: number, from = center, to = from) {
    const next = clamp(zoom, 1, maxZoom)
    return place(next, view.x + from.x / view.zoom - to.x / next, view.y + from.y / view.zoom - to.y / next)
  }

  const seatsBySection = useMemo(() => groupSeats(offers), [offers])
  const [view, setView] = useState<Camera>(fit)
  const [inspected, setInspected] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const svg = useRef<SVGSVGElement>(null)
  const pointers = useRef(new Map<number, Point>())
  const tap = useRef<{ position: Point; section?: string; seat?: string } | null>(null)
  const zoomLevel = useRef(view.zoom)
  const section = inspected ? sectionsByNumber.get(inspected) : undefined
  const inspectedSeats = inspected ? seatsBySection.get(inspected) ?? [] : []
  const seat = inspectedSeats.find(item => item.id === focusedOffer?.id)
    ?? inspectedSeats.find(item => getAvailability(inventory, item) > 0)
    ?? inspectedSeats[0]
  const seatsLeft = getAvailability(inventory, seat)
  const zone = zoneOf(inventory, seat?.sectionId)
  const preview = previewSection ? sectionsByNumber.get(previewSection) : undefined
  const previewOutsideView = preview && (preview.x < view.x || preview.x > view.x + width / view.zoom
    || preview.y < view.y || preview.y > view.y + height / view.zoom)
  const shownView = previewOutsideView ? fit : view
  const detail = shownView.zoom >= detailZoom
  const seatSelected = Boolean(seat && selectedSection === seat.sectionId)

  useEffect(() => { zoomLevel.current = view.zoom }, [view.zoom])

  useEffect(() => {
    if (focusedOffer) inspect(focusedOffer.stadiumSection)
    else {
      setInspected(null)
      setView(fit)
    }
  }, [focusedOffer])

  function inspect(number: string) {
    const target = sectionsByNumber.get(number)
    if (!target) return
    setInspected(number)
    setView(place(7.6, target.x - center.x / 7.6, target.y - center.y / 7.6))
  }

  function reset() {
    setInspected(null)
    setView(fit)
  }

  function choose(seat: DemoSeat) {
    if (!disabled && (getAvailability(inventory, seat) > 0 ||
      (allowWaitlist && inventory?.sections.some(section => section.section_id === seat.sectionId)))) {
      onSelect(seat.sectionId)
    }
  }

  useEffect(() => {
    const canvas = svg.current
    if (!canvas) return
    const target = canvas
    function onWheel(event: WheelEvent) {
      if (event.deltaY > 0 && zoomLevel.current <= 1) return
      const bounds = target.getBoundingClientRect()
      event.preventDefault()
      const anchor = { x: (event.clientX - bounds.left) * width / bounds.width, y: (event.clientY - bounds.top) * height / bounds.height }
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 120 : 1)
      const factor = Math.exp(clamp(-delta * .0023, -.5, .5))
      setView(current => zoomAt(current, current.zoom * factor, anchor))
    }
    canvas.addEventListener('wheel', onWheel, { passive: false })
    return () => canvas.removeEventListener('wheel', onWheel)
  }, [width, height])

  function viewPoint(event: PointerEvent<SVGSVGElement>) {
    const bounds = event.currentTarget.getBoundingClientRect()
    return { x: (event.clientX - bounds.left) * width / bounds.width, y: (event.clientY - bounds.top) * height / bounds.height }
  }

  function pointerDown(event: PointerEvent<SVGSVGElement>) {
    if (event.button !== 0) return
    const position = viewPoint(event)
    const target = event.target instanceof Element ? event.target.closest<SVGElement>('[data-map-section]') : null
    tap.current = pointers.current.size ? null : { position, section: target?.dataset.mapSection, seat: target?.dataset.mapSeat }
    pointers.current.set(event.pointerId, position)
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function pointerMove(event: PointerEvent<SVGSVGElement>) {
    const before = pointers.current.get(event.pointerId)
    if (!before) return
    const after = viewPoint(event)
    pointers.current.set(event.pointerId, after)
    const other = Array.from(pointers.current).find(([id]) => id !== event.pointerId)?.[1]
    if (other) {
      const ratio = distance(after, other) / Math.max(distance(before, other), 1)
      setView(current => zoomAt(current, current.zoom * ratio, midpoint(before, other), midpoint(after, other)))
      return
    }
    const pending = tap.current
    if (pending && distance(pending.position, after) < 4) return
    tap.current = null
    setDragging(true)
    const origin = pending?.position ?? before
    setView(current => place(current.zoom, current.x + (origin.x - after.x) / current.zoom, current.y + (origin.y - after.y) / current.zoom))
  }

  function pointerEnd(event: PointerEvent<SVGSVGElement>) {
    const pending = tap.current
    tap.current = null
    pointers.current.delete(event.pointerId)
    if (pointers.current.size === 0) setDragging(false)
    if (event.type === 'pointercancel' || !pending?.section) return
    setInspected(pending.section)
    const target = seatsBySection.get(pending.section)?.find(item => item.id === pending.seat)
    if (pending.seat && target) choose(target)
    else inspect(pending.section)
  }

  function mapKey(event: KeyboardEvent<SVGSVGElement>) {
    const arrow = panDirections[event.key]
    if (event.key === '+' || event.key === '=' || event.key === '-') {
      event.preventDefault()
      setView(current => zoomAt(current, current.zoom * (event.key === '-' ? 1 / 1.45 : 1.45)))
    } else if (event.key === '0') {
      event.preventDefault()
      reset()
    } else if (arrow && view.zoom > 1) {
      event.preventDefault()
      setView(current => place(current.zoom, current.x + arrow.x * 36 / current.zoom, current.y + arrow.y * 36 / current.zoom))
    }
  }

  return (
    <div className="seat-map">
      <div className="seat-map-toolbar">
        <div className="seat-map-tools" role="group" aria-label="Thu phóng sơ đồ">
          <Button variant="outline" size="icon" type="button" aria-label="Thu nhỏ" title="Thu nhỏ" disabled={view.zoom <= 1}
            onClick={() => setView(current => zoomAt(current, current.zoom / 1.45))}><Minus aria-hidden="true" /></Button>
          <Button variant="outline" size="icon" type="button" aria-label="Phóng to" title="Phóng to" disabled={view.zoom >= maxZoom}
            onClick={() => setView(current => zoomAt(current, current.zoom * 1.45))}><Plus aria-hidden="true" /></Button>
          <Button variant="outline" size="icon" type="button" aria-label="Về toàn sân" title="Về toàn sân"
            onClick={reset}><Scan aria-hidden="true" /></Button>
        </div>
      </div>
      <div className="stadium-viewport">
        <svg ref={svg} className="stadium-interactive" data-dragging={dragging} data-detail={detail} data-zoomed={shownView.zoom > 1}
          viewBox={`0 0 ${width} ${height}`} tabIndex={0} role="group" aria-label="Sơ đồ sân MetLife"
          onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerEnd} onPointerCancel={pointerEnd} onKeyDown={mapKey}>
          <g transform={`scale(${shownView.zoom}) translate(${-shownView.x} ${-shownView.y})`}>
            <StadiumDrawing geometry={geometry} detail={detail} inventory={inventory} selectedSection={selectedSection} inspected={inspected} previewSection={previewSection} seatsBySection={seatsBySection} heldSection={heldSection} pitchPhoto={pitchPhoto} />
          </g>
        </svg>
        {shownView.zoom > 1 && (
          <StadiumMinimap geometry={geometry} view={shownView} inventory={inventory} seatsBySection={seatsBySection} pitchPhoto={pitchPhoto}
            onMove={point => setView(current => place(current.zoom, point.x, point.y))} />
        )}
      </div>
      {section && detail && (
        <div className="seat-map-inspector">
          <div>
            <strong>Phân khu {section.number}{seat && (seat.sectionId === 'A' || seat.sectionId === 'B') && ` · Khu ${seat.sectionId}`}</strong>
            <p>{zone ? `Còn ${zone.available}/${zone.capacity} vé`
              : seat ? `Hàng ${seat.row} · Ghế ${seat.number} · ${inventory ? (seatsLeft ? 'Còn vé' : 'Hết vé') : 'Chưa có dữ liệu vé'}`
              : 'Khu này chỉ để xem sơ đồ.'}</p>
          </div>
          {seat && !seatSelected && (
            <Button size="sm" type="button" disabled={disabled || (!allowWaitlist && seatsLeft === 0)} onClick={() => choose(seat)}>
              Xem vé demo
            </Button>
          )}
        </div>
      )}
      <div className="seat-map-legend">
        <span><i data-available="true" /> Còn vé demo</span>
        <span><i /> Không có vé</span>
        <span><i data-selected="true" /> Đang chọn</span>
      </div>
      <p className="seat-map-note">Bấm vào phân khu để xem vé demo. Kéo để di chuyển, dùng hai ngón để phóng to trên màn hình cảm ứng.</p>
      {pitchPhoto && <PitchCredit photo={pitchPhoto} />}
    </div>
  )
}
