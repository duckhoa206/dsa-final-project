/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 30/12/2026
Nội dung: Đưa laptop từ ngoài khung vào, mở nắp khi vào trang rồi chiếu video theo mặt Screen của GLB. Bìa có thêm iPhone. Giữa hai trang demo, máy trượt thẳng sang chỗ mới. Mở xong thì ngừng dựng hình.
*/
import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { gsap } from 'gsap'
import { MathUtils, Mesh, PerspectiveCamera, Vector3, WebGLRenderer,
  HemisphereLight, DirectionalLight, Scene } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Deck } from '../deck/useDeck'
import { Phone } from './Phone'
import { project } from './project'
import { useScreen } from './useScreen'

const cover = { yaw: 0, pitch: 7, distance: 2.2, x: 1258, y: 455 }
const demo = { yaw: -9, pitch: 9, distance: 2.255, x: 554, y: 527 }
// Demo 2 lấy đối xứng demo 1 qua giữa trang.
const demoRight = { ...demo, yaw: 9, x: 1920 - demo.x }
type Pose = typeof demo
// Nhịp trượt giữa hai trang demo, bảng lõi trong main.tsx dùng chung để đi cùng máy.
export const glide = { duration: 1.2, ease: 'power3.inOut' }
type View = { shell: HTMLCanvasElement; surface: HTMLDivElement }
const views = new Set<View>()
let live: (Pose & { open: number }) | undefined
// Chỗ máy xuất phát: ngoài khung, gần ống kính hơn và xoay lệch. Máy vào từ phía nó sẽ đứng.
const outside = (pose: Pose): Pose => {
  const side = pose === demo ? -1 : 1
  return { yaw: pose.yaw - side * 42, pitch: pose.pitch + 16, distance: pose.distance * 0.8,
    x: pose.x + side * (pose === cover ? 1500 : 1750), y: pose.y - 60 }
}

async function loadLaptop() {
  const { scene: model } = await new GLTFLoader().loadAsync('/models/laptop.glb')
  const lid = model.getObjectByName('Lid')!
  const screen = model.getObjectByName('Screen') as Mesh
  const scene = new Scene()
  const key = new DirectionalLight(undefined, 2.6)
  const rim = new DirectionalLight(undefined, 1.8)
  key.position.set(-2, 4, 4)
  rim.position.set(-4, 2, -2)
  scene.add(model, new HemisphereLight(undefined, undefined, 2), key, rim)
  const renderer = new WebGLRenderer({ alpha: true, antialias: true })
  renderer.setSize(1920, 1080)
  const camera = new PerspectiveCamera(10, 16 / 9, 0.01, 8)

  // now là góc nhìn hiện tại, pose là góc nhìn đích. open: 0 là gập kín, 1 là mở vuông góc với
  // hướng nhìn đích. Trả về phép chiếu cho lớp video.
  function draw(canvases: HTMLCanvasElement[], pose: Pose, now: Pose, open: number) {
    const yaw = MathUtils.degToRad(now.yaw)
    const pitch = MathUtils.degToRad(now.pitch)
    // Camera luôn ngắm tâm màn hình lúc đã mở, nên thân máy không bị nắp kéo lệch khi quay.
    lid.rotation.x = -Math.PI / 2 - MathUtils.degToRad(pose.pitch)
    const center = screen.geometry.boundingBox!.getCenter(new Vector3())
    screen.localToWorld(center)
    const radius = now.distance * Math.cos(pitch)
    camera.position.set(radius * Math.sin(yaw), now.distance * Math.sin(pitch), radius * Math.cos(yaw)).add(center)
    camera.lookAt(center)
    camera.setViewOffset(1920, 1080, 960 - now.x, 540 - now.y, 1920, 1080)
    lid.rotation.x *= open
    renderer.render(scene, camera)
    for (const canvas of canvases) {
      const context = canvas.getContext('2d')!
      context.clearRect(0, 0, 1920, 1080)
      context.drawImage(renderer.domElement, 0, 0)
    }
    return project(screen, camera, 1920, 1200)
  }
  // Biên dịch shader ngay khi tải, để khung đầu của lần mở nắp không bị khựng.
  renderer.compile(scene, camera)
  return draw
}
const laptop = loadLaptop().catch(() => {
  console.warn('Không dựng được laptop, chiếu clip phẳng.')
  return undefined
})

export function Stage({ deck, screen, leaving, morph }: {
  deck: Deck; screen: RefObject<HTMLVideoElement | null>; leaving: boolean; morph: boolean
}) {
  const { cue, state, stopped } = deck
  const [opened, setOpened] = useState(false)
  const { videos, front, poster } = useScreen(deck, screen, leaving || !opened)
  const stage = useRef<HTMLDivElement>(null)
  const shell = useRef<HTMLCanvasElement>(null)
  const surface = useRef<HTMLDivElement>(null)
  const pose = cue.page === 1 ? cover : cue.page === 10 ? demoRight : demo
  // Đang tạm dừng hoặc giảm chuyển động thì hiện luôn máy đã mở.
  const still = useRef(false)
  still.current = stopped || state.reduced

  useLayoutEffect(() => {
    const view = { shell: shell.current!, surface: surface.current! }
    views.add(view)
    // Trang đang rời đi không tự chuyển động, máy của nó đi theo trang mới.
    if (leaving) {
      // Trình duyệt có thể bỏ vẽ video đang dừng khi trang mờ dần, nên chụp lại khung đang hiện.
      const frozen = document.createElement('canvas')
      if (screen.current) {
        frozen.width = 1920
        frozen.height = 1200
        frozen.getContext('2d')!.drawImage(screen.current, 0, 0, 1920, 1200)
        view.surface.append(frozen)
      }
      return () => { views.delete(view); frozen.remove() }
    }
    setOpened(false)
    let motion: gsap.core.Timeline | undefined
    let alive = true
    laptop.then(draw => {
      if (!alive) return
      if (!draw) { stage.current!.dataset.flat = 'true'; setOpened(true); return }
      const now = live = morph && live ? { ...live } : { ...outside(pose), open: 0 }
      const render = () => {
        const shown = morph ? [...views] : [view]
        const transform = draw(shown.map(item => item.shell), pose, now, now.open)
        for (const item of shown) item.surface.style.transform = transform
      }
      render()
      if (morph) {
        gsap.set(view.surface, { opacity: 1 })
        motion = gsap.timeline({ onUpdate: render, onComplete: () => setOpened(true) }).to(now, { ...pose, open: 1, ...glide })
        return
      }
      // Bay vào và xoay về đúng góc, nắp bắt đầu mở khi máy sắp tới chỗ để thành một chuyển động liền.
      motion = gsap.timeline({ delay: 0.15, onUpdate: render, onComplete: () => setOpened(true) })
        .to(now, { ...pose, duration: 1.5, ease: 'power3.out' }, 0)
        .to(now, { open: 1, duration: 1.4, ease: 'power2.inOut' }, 0.6)
        .fromTo(surface.current, { opacity: 0 }, { opacity: 1, duration: 0.4, ease: 'power1.out' }, 1.65)
      if (still.current) motion.progress(1)
    })
    return () => { alive = false; motion?.kill(); views.delete(view) }
  }, [pose, leaving])

  return <div className="stage" ref={stage} data-clip={cue.clip} data-side={pose === demoRight ? 'right' : 'left'} data-opened={opened} aria-hidden="true">
    <canvas className="shell" ref={shell} width="1920" height="1080" />
    <div className="screen" ref={surface}>
      {[0, 1].map(i => <video key={i} muted playsInline preload="auto"
        ref={node => { if (node) videos.current[i] = node }}
        data-front={!!front && front === videos.current[i]} />)}
      {poster && <img alt="" src={poster} />}
    </div>
    {cue.page === 1 && <Phone deck={deck} leaving={leaving} />}
  </div>
}
