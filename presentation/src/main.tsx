/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 29/12/2026
Nội dung: Chuyển trang trong 350 ms bằng độ đục, luôn giữ một lớp nền kín.
*/
import { useLayoutEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { gsap } from 'gsap'
import '@fontsource-variable/inter'
import '@fontsource/jetbrains-mono/latin-700.css'
import './tokens.css'
import './deck.css'
import { notesWidth, useDeck, type Deck } from './deck/useDeck'
import { Brand, Footer, Menu, Notes, Taskbar } from './deck/Frame'
import { Content } from './slides/Content'
import { Stage } from './three/Stage'

function Page({ deck, leaving = false }: { deck: Deck; leaving?: boolean }) {
  const { cue, state } = deck
  const screen = useRef<HTMLVideoElement>(null)
  return <div className={`page ${cue.slide.theme ?? 'white'}`} aria-hidden={leaving}>
    <Brand cue={cue} />
    <div className="page-body">
      {cue.clip && <Stage deck={deck} screen={screen} leaving={leaving} />}
      <Content cue={cue} reduced={state.reduced && !state.playMedia} screen={screen} />
    </div>
  </div>
}

function App() {
  const deck = useDeck()
  const { cue, state, stopped } = deck
  const main = useRef<HTMLElement>(null)
  const last = useRef(deck)
  const [old, setOld] = useState<Deck>()
  useLayoutEffect(() => {
    const previous = last.current
    last.current = deck
    if (previous.cue.page !== cue.page) setOld(stopped || state.reduced ? undefined : previous)
  }, [deck, cue.page, state.reduced, stopped])

  useLayoutEffect(() => {
    if (!old || old.cue.page === cue.page) return
    const layer = main.current!.querySelector('.page[aria-hidden=true]')!
    const incoming = main.current!.firstElementChild!
    const fade = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'none' }, onComplete: () => setOld(undefined) })
      tl.fromTo(layer, { opacity: 1 }, { opacity: 0, duration: 0.35 })
      // Khi đổi màu nền, tách nhịp chữ để hai tiêu đề không đè lên nhau.
      if (old.cue.slide.theme !== cue.slide.theme) {
        tl.to(layer.querySelector('.page-body'), { opacity: 0, duration: 0.19 }, 0)
          .fromTo(incoming.querySelector('.page-body'), { opacity: 0 }, { opacity: 1, duration: 0.22 }, 0.13)
      }
    })
    return () => fade.revert()
  }, [old, cue.slide.theme])

  // Đang dừng hoặc giảm chuyển động thì không có nhịp mờ để gỡ trang cũ, nên đổi thẳng.
  const cut = stopped || state.reduced
  const outgoing = last.current.cue.page === cue.page ? old : cut ? undefined : last.current
  return <div className="viewer" style={{ paddingRight: state.notes ? notesWidth() : 0 }}>
    <main ref={main} style={{ transform: `scale(${deck.scale})` }} data-page={cue.page} data-step={cue.step}>
      <Page key={cue.page} deck={deck} />
      {outgoing && outgoing.cue.page !== cue.page && <Page key={outgoing.cue.page} deck={outgoing} leaving />}
      <Footer cue={cue} />
    </main>
    <Taskbar deck={deck} />
    {state.notes && <Notes deck={deck} />}
    {state.menu && <Menu deck={deck} />}
  </div>
}

createRoot(document.getElementById('root')!).render(<App />)
