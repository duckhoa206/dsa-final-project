// Lucian UX/UI Prompt #086 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#086
// Lucian UX/UI Prompt #215 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#215
// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 21/12/2026
// Nội dung: Bong bóng trợ lý tư vấn vé

import { useEffect, useRef, useState } from 'react'
import { ArrowUp, RotateCcw, Square } from 'lucide-react'
import { askAdvisor, createSupportTicket, errorMessage } from '../api/tickets'
import type { AdvisorResult } from '../api/tickets'
import { formatOfferPrice, type SeatOffer } from '../data/demo-seats'
import { useChatLauncher } from './useChatLauncher'
import type { CSSProperties } from 'react'
import './TicketChat.css'
import './StreamingAnswer.css'

type Exchange = { question: string; result?: AdvisorResult; error?: string; stopped?: boolean; partial?: string; ticket?: string; supportError?: string }
const advisorName = 'Trợ lý tư vấn'
const prompts = ['Cách đặt vé', 'Khu nào còn chỗ?', 'Khu đầy thì làm gì?', 'Khi nào hết hạn?']

// Remove contact and payment details before reflecting or forwarding chat text.
function redact(text: string) {
  return text.replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, '[email ẩn]')
    .replace(/(?:\+?\d[\s().-]*){8,19}\d/g, '[số ẩn]')
    .replace(/\b(?:cvv|cvc|otp|mã bảo mật)\s*[:=-]?\s*\d{3,8}\b/gi, '[mã ẩn]')
}

export function TicketChat({ offers, onHelp, onMap, onSchedule, transactionId }: {
  offers: readonly SeatOffer[]
  onHelp: () => void
  onMap: (section?: string) => void
  onSchedule: () => void
  transactionId?: string
}) {
  const movement = useChatLauncher()
  const [supportPending, setSupportPending] = useState<number | null>(null)
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [history, setHistory] = useState<Exchange[]>([])
  const [busy, setBusy] = useState(false)
  const [answerWords, setAnswerWords] = useState<string[]>([])
  const pending = useRef<AbortController | null>(null)
  const animationTimer = useRef<number | undefined>(undefined)
  const launcher = useRef<HTMLButtonElement>(null)
  const firstPrompt = useRef<HTMLButtonElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const messages = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer = window.setTimeout(() => {
      (pending.current ? input.current : firstPrompt.current)?.focus({ preventScroll: true })
    }, reduced ? 0 : 350)
    return () => window.clearTimeout(timer)
  }, [open])

  useEffect(() => {
    if (open && messages.current) messages.current.scrollTop = messages.current.scrollHeight
  }, [history, busy, open, answerWords])

  useEffect(() => () => { pending.current?.abort(); window.clearTimeout(animationTimer.current) }, [])

  function close() {
    setOpen(false)
    launcher.current?.focus()
  }

  function stop() {
    const request = pending.current
    if (!request) return
    request.abort()
    pending.current = null
    window.clearTimeout(animationTimer.current)
    setHistory(previous => [...previous.slice(0, -1), {
      ...previous[previous.length - 1], stopped: true, partial: answerWords.join(''),
    }])
    setBusy(false)
    input.current?.focus({ preventScroll: true })
  }

  async function send(raw: string, regenerate = false) {
    const question = redact(raw.trim()).slice(0, 300)
    if (pending.current || supportPending !== null || !question) return
    const request = new AbortController()
    pending.current = request
    input.current?.focus({ preventScroll: true })
    setBusy(true)
    setAnswerWords([])
    setDraft('')
    setHistory(previous => [...(regenerate ? previous.slice(0, -1) : previous.slice(-19)), { question }])

    function finish(result?: AdvisorResult, error?: string) {
      if (request.signal.aborted) return
      setHistory(previous => [...previous.slice(0, -1), { question, result, error }])
      pending.current = null
      setBusy(false)
    }

    try {
      const start = performance.now()
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
      const result = await askAdvisor(question, request.signal)
      if (request.signal.aborted) return
      if (reduced) { finish(result); return }
      const words = result.answer.match(/\S+\s*/g) ?? []
      let visible = 0
      function tick() {
        visible = Math.min(words.length, visible + (Math.random() < .5 ? 1 : 2))
        setAnswerWords(words.slice(0, visible))
        animationTimer.current = window.setTimeout(
          visible < words.length ? tick : () => finish(result),
          visible < words.length ? 45 + Math.random() * 60 : 600,
        )
      }
      animationTimer.current = window.setTimeout(tick, Math.max(0, 1200 - (performance.now() - start)))
    } catch (error) {
      finish(undefined, errorMessage(error))
    }
  }

  async function handoff(index: number) {
    const topic = history[index]?.result?.support_topic
    if (!topic || supportPending !== null || pending.current) return
    setSupportPending(index)
    try {
      const ticket = await createSupportTicket(topic, transactionId)
      setHistory(previous => previous.map((item, i) => i === index ? { ...item, ticket: ticket.code } : item))
    } catch (error) {
      setHistory(previous => previous.map((item, i) => i === index ? { ...item, supportError: errorMessage(error) } : item))
    } finally {
      setSupportPending(null)
    }
  }

  const last = history.at(-1)
  const position = movement.position
  const style = position ? {
    left: position.x, top: position.y, right: 'auto', bottom: 'auto',
    '--bubble-x': `${position.x}px`, '--bubble-y': `${position.y}px`,
  } as CSSProperties : undefined

  return <div className={`u215${open ? ' is-open' : ''}`} style={style} data-placed={Boolean(position)} onKeyDown={event => {
    if (open && event.key === 'Escape') { event.stopPropagation(); close() }
  }}>
    <button ref={launcher} type="button" className="u215-ln" {...movement.pointer}
      onClick={event => { if (movement.canToggle(event.detail === 0)) open ? close() : setOpen(true) }}
      aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight Alt+ArrowUp Alt+ArrowDown"
      aria-controls="ticket-chat-window" aria-expanded={open} aria-label={open ? 'Đóng trợ lý vé' : 'Mở trợ lý vé'}>
      <svg className="c" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h16v10.5H10l-5 3.5V16H4z" fill="currentColor" /></svg>
      <svg className="x" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
    </button>
    <section id="ticket-chat-window" className={`u215-wg u086${busy ? ' is-gen' : ''}`} role="dialog" aria-labelledby="ticket-chat-title"
      aria-hidden={!open} inert={!open}>
      <header className="u215-wh">
        <b id="ticket-chat-title">{advisorName}</b>
        <small>Tư vấn chọn khu và giữ vé</small>
      </header>
      <div className="u086-log" ref={messages} role="log" aria-label="Hội thoại">
        {history.length === 0 && <div className="u086-body u086-welcome">
          <strong>Xin chào bạn!</strong>
          <p>Mình là trợ lý tư vấn vé. Mình có thể hướng dẫn bạn đặt vé, tìm chỗ còn trống hoặc giải thích cách giữ chỗ.</p>
          <p>Bạn muốn làm gì hôm nay? Chọn một mục bên dưới hoặc nhắn câu hỏi cho mình nhé.</p>
        </div>}
        {history.map(({ question, result, error, stopped, partial, ticket, supportError }, index) => {
          const active = index === history.length - 1
          return <div className="u086-exchange" key={index}>
            <div className="u086-q">{question}</div>
            <div className="u086-a">
              <span className="u086-av" aria-hidden="true" />
              <div className="u086-body">
                {error && <p role="alert">{error}</p>}
                {active && busy && (
                  <>
                    {answerWords.length > 0 && <p aria-hidden="true">
                      {answerWords.map((word, i) => <span className="u086-w" key={i}>{word}</span>)}
                      <span className="u086-caret" aria-hidden="true" />
                    </p>}
                    {!answerWords.length && <span className="u086-dots" role="status" aria-label="Trợ lý đang trả lời"><i /><i /><i /></span>}
                  </>
                )}
                {stopped && <>{partial && <p>{partial}</p>}<span className="u086-stop" role="status">Đã dừng câu trả lời.</span></>}
                {result && <>
                  <strong>{advisorName}</strong>
                  <p>{result.answer}</p>
                  {!!result.steps?.length && <ol className="u086-guide">
                    {result.steps.map(step => <li key={step}>{step}</li>)}
                  </ol>}
                  {result.gemini_note && <p>{result.gemini_note}</p>}
                  {result.sections.length > 0 && <ul className="u215-options">{result.sections.map(section => {
                    const offer = offers.find(item => item.sectionId === section.section_id)
                    return <li key={section.section_id}>
                      <span>Khu {section.stadium_section ?? offer?.stadiumSection ?? section.section_id}
                        {section.row && ` · Hàng ${section.row}`} · {section.available} chỗ</span>
                      {section.price_cents != null && <small>{section.tier ?? 'Tiêu chuẩn'} · {formatOfferPrice(section.price_cents)}</small>}
                      {offer && <button type="button" className="u215-ar"
                      onClick={() => { close(); onMap(offer.stadiumSection) }}>Xem khu {offer.stadiumSection}</button>}
                    </li>
                  })}</ul>}
                  {result.reference?.url && <a href={result.reference.url} target="_blank" rel="noreferrer">{result.reference.title}</a>}
                  {result.reference?.action && <button type="button" className="u215-ar" onClick={() => {
                    close()
                    if (result.reference?.action === 'schedule') onSchedule()
                    else onMap()
                  }}>{result.reference.action === 'schedule' ? 'Mở lịch thi đấu' : 'Mở sơ đồ'}</button>}
                  {result.support_topic ? (
                    ticket ? <p role="status">Mã phiếu hỗ trợ: <code>{ticket}</code></p> :
                      <>
                        {supportError && <p role="alert">{supportError}</p>}
                        <button className="u215-ar" type="button" disabled={busy || supportPending !== null}
                          onClick={() => void handoff(index)}>{supportPending === index ? 'Đang tạo phiếu…' : 'Tạo phiếu hỗ trợ'}</button>
                      </>
                  ) : !result.reference && !result.sections.length && (
                    <button className="u215-ar" type="button" onClick={() => { close(); onHelp() }}>Hướng dẫn giữ vé</button>
                  )}
                </>}
              </div>
            </div>
          </div>
        })}
      </div>
      <div className="u086-sug" role="group" aria-label="Câu hỏi gợi ý">{prompts.map((prompt, index) =>
        <button key={prompt} ref={index === 0 ? firstPrompt : undefined} type="button"
          disabled={busy || supportPending !== null} onClick={() => void send(prompt)}>{prompt}</button>)}</div>
      <form className="u086-bar" onSubmit={event => {
        event.preventDefault()
        if (busy) stop()
        else if (draft.trim()) void send(draft)
        else if (last && !last.ticket) void send(last.question, true)
      }}>
        <input ref={input} value={draft} readOnly={busy} onChange={event => setDraft(event.target.value)} maxLength={300}
          autoComplete="off" placeholder="Nhập câu hỏi" aria-label="Câu hỏi về vé" />
        {busy ? <button className="u086-ctl" type="button" onClick={event => { event.preventDefault(); stop() }}><Square size={12} fill="currentColor" aria-hidden="true" />Dừng</button>
          : draft.trim() || !last || last.ticket ? (
            <button className="u086-ctl" type="submit" aria-label="Gửi câu hỏi" disabled={!draft.trim() || supportPending !== null}>
              <ArrowUp size={14} aria-hidden="true" />Gửi
            </button>
          ) : (
            <button className="u086-ctl" type="submit" disabled={supportPending !== null}>
              <RotateCcw size={14} aria-hidden="true" />Tạo lại
            </button>
          )}
      </form>
    </section>
  </div>
}
