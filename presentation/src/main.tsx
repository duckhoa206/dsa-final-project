/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 30/12/2026
Nội dung: Chuyển trang trong 350 ms bằng độ đục, nội dung trang mới hiện dần từ trên xuống. Hai trang demo nối nhau bằng laptop và bảng lõi đổi chỗ. Luôn giữ một lớp nền kín.
*/
import { useLayoutEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { gsap } from 'gsap'
import '@fontsource-variable/inter'
import '@fontsource/jetbrains-mono/latin-700.css'
import './tokens.css'
import './deck.css'
import { notesWidth, useDeck, type Deck } from './deck/useDeck'
import { Goal } from './deck/Goal'
import { Brand, Footer, Menu, Notes, Taskbar } from './deck/Frame'
import { Content } from './slides/Content'
import { slides } from './slides/plan'
import { glide, Stage } from './three/Stage'

// Hai trang demo có cùng laptop và bảng lõi nên trượt sang nhau được.
const isDemo = (deck?: Deck) => !!deck?.cue.clip && deck.cue.page !== 1

function Page({ deck, leaving = false, morph }: { deck: Deck; leaving?: boolean; morph: boolean }) {
  const { cue, state } = deck
  const screen = useRef<HTMLVideoElement>(null)
  const page = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (deck.stopped || state.reduced) return
    // Chỉ bật lúc vào trang. Đổi bước trong cùng trang thì nội dung không nổi lên lại.
    const node = page.current!
    node.dataset.enter = morph ? 'morph' : ''
    const id = setTimeout(() => delete node.dataset.enter, 1400)
    return () => clearTimeout(id)
  }, [])
  return <div ref={page} className={`page ${cue.slide.theme ?? 'white'}`} aria-hidden={leaving}>
    <Brand cue={cue} />
    <div className="page-body">
      {cue.clip && <Stage deck={deck} screen={screen} leaving={leaving} morph={morph} />}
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
      if (isDemo(old) && cue.clip && cue.page !== 1) {
        // Hai lớp đi cùng nhau từng khung hình, lớp cũ mờ dần để màn hình và sơ đồ đổi nội dung giữa đường.
        const [from, to] = [layer, incoming].map(page => page.querySelector<HTMLElement>('.core')!)
        const shift = to.offsetLeft - from.offsetLeft
        tl.to(from, { x: shift, ...glide }, 0).fromTo(to, { x: -shift }, { x: 0, ...glide }, 0)
          .to(layer.querySelectorAll('h1, .demo-action'), { opacity: 0, duration: 0.2 }, 0)
          .to(layer, { opacity: 0, duration: 0.45 }, 0.2)
        return
      }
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
  const morph = !!outgoing && outgoing.cue.page !== cue.page && isDemo(outgoing) && isDemo(deck)
  return <div className="viewer" style={{ paddingRight: state.notes ? notesWidth() : 0 }}>
    <main ref={main} style={{ transform: `scale(${deck.scale})` }} data-page={cue.page} data-step={cue.step}>
      <Page key={cue.page} deck={deck} morph={morph} />
      {outgoing && outgoing.cue.page !== cue.page && <Page key={outgoing.cue.page} deck={outgoing} morph={morph} leaving />}
      <Footer cue={cue} />
      {cue.page === slides.length && <Goal still={cut} />}
    </main>
    <Taskbar deck={deck} />
    {state.notes && <Notes deck={deck} />}
    {state.menu && <Menu deck={deck} />}
  </div>
}

createRoot(document.getElementById('root')!).render(<App />)
