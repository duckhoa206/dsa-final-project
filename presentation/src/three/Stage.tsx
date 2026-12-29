/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 29/12/2026
Nội dung: Đưa laptop từ ngoài khung vào, mở nắp khi vào trang rồi chiếu video theo mặt Screen của GLB. Mở xong thì ngừng dựng hình.
*/
import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { gsap } from 'gsap'
import { MathUtils, Matrix4, Mesh, PerspectiveCamera, Vector3, WebGLRenderer,
  HemisphereLight, DirectionalLight, Scene } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { Deck } from '../deck/useDeck'
import { useScreen } from './useScreen'

const cover = { yaw: 0, pitch: 7, distance: 2.02, x: 1304, y: 471 }
const demo = { yaw: -9, pitch: 9, distance: 2.255, x: 554, y: 527 }
type Pose = typeof demo
// Chỗ máy xuất phát: ngoài khung, gần ống kính hơn và xoay lệch. Bìa vào từ phải, demo vào từ trái.
const outside = (pose: Pose): Pose => {
  const side = pose === cover ? 1 : -1
  return { yaw: pose.yaw - side * 42, pitch: pose.pitch + 16, distance: pose.distance * 0.8,
    x: pose.x + side * (pose === cover ? 1500 : 1750), y: pose.y - 60 }
}

// Trình duyệt ghép video trực tiếp, không tải 1920 × 1200 điểm ảnh lên GPU mỗi khung.
// Dựng phép chiếu từ ba đỉnh UV để màn hình và vỏ dùng chính xác cùng camera.
function project(screen: Mesh, camera: PerspectiveCamera) {
  const { position, uv } = screen.geometry.attributes
  function corner(u: number, v: number) {
    for (let i = 0; i < uv.count; i++) {
      if (uv.getX(i) === u && uv.getY(i) === v)
        return new Vector3().fromBufferAttribute(position, i).applyMatrix4(screen.matrixWorld)
    }
    throw new Error('Thiếu góc màn hình')
  }
  const origin = corner(0, 0)
  const right = corner(1, 0).sub(origin).divideScalar(1920)
  const down = corner(0, 1).sub(origin).divideScalar(1200)
  const plane = new Matrix4().makeBasis(right, down, right.clone().cross(down).normalize()).setPosition(origin)
  const pixels = new Matrix4().set(960, 0, 0, 960, 0, -540, 0, 540, 0, 0, 1, 0, 0, 0, 0, 1)
  const m = pixels.multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse).multiply(plane)
  m.multiplyScalar(1 / m.elements[15])
  // Giữ phép chia phối cảnh, đưa ảnh về lớp z = 0 của trang.
  m.elements[2] = m.elements[6] = m.elements[14] = 0
  m.elements[10] = 1
  return `matrix3d(${m.elements.join(',')})`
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
  function draw(canvas: HTMLCanvasElement, pose: Pose, now: Pose, open: number) {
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
    const context = canvas.getContext('2d')!
    context.clearRect(0, 0, 1920, 1080)
    context.drawImage(renderer.domElement, 0, 0)
    return project(screen, camera)
  }
  // Biên dịch shader ngay khi tải, để khung đầu của lần mở nắp không bị khựng.
  renderer.compile(scene, camera)
  return draw
}
const laptop = loadLaptop().catch(() => {
  console.warn('Không dựng được laptop, chiếu clip phẳng.')
  return undefined
})

export function Stage({ deck, screen, leaving }: {
  deck: Deck; screen: RefObject<HTMLVideoElement | null>; leaving: boolean
}) {
  const { cue, state, stopped } = deck
  const [opened, setOpened] = useState(false)
  const { videos, front, poster } = useScreen(deck, screen, leaving || !opened)
  const stage = useRef<HTMLDivElement>(null)
  const shell = useRef<HTMLCanvasElement>(null)
  const surface = useRef<HTMLDivElement>(null)
  const pose = cue.page === 1 ? cover : demo
  // Đang tạm dừng hoặc giảm chuyển động thì hiện luôn máy đã mở.
  const still = useRef(false)
  still.current = stopped || state.reduced

  useLayoutEffect(() => {
    let motion: gsap.core.Timeline | undefined
    let alive = true
    laptop.then(draw => {
      if (!alive) return
      if (!draw) { stage.current!.dataset.flat = 'true'; setOpened(true); return }
      const now = { ...outside(pose), open: 0 }
      const render = () => { surface.current!.style.transform = draw(shell.current!, pose, now, now.open) }
      render()
      // Bay vào và xoay về đúng góc, nắp bắt đầu mở khi máy sắp tới chỗ để thành một chuyển động liền.
      motion = gsap.timeline({ delay: 0.15, onUpdate: render, onComplete: () => setOpened(true) })
        .to(now, { ...pose, duration: 1.5, ease: 'power3.out' }, 0)
        .to(now, { open: 1, duration: 1.4, ease: 'power2.inOut' }, 0.6)
        .fromTo(surface.current, { opacity: 0 }, { opacity: 1, duration: 0.4, ease: 'power1.out' }, 1.65)
      if (still.current) motion.progress(1)
    })
    return () => { alive = false; motion?.kill() }
  }, [pose])

  return <div className="stage" ref={stage} data-clip={cue.clip} data-opened={opened} aria-hidden="true">
    <canvas className="shell" ref={shell} width="1920" height="1080" />
    <div className="screen" ref={surface}>
      {[0, 1].map(i => <video key={i} muted playsInline preload="auto"
        ref={node => { if (node) videos.current[i] = node }}
        data-front={!!front && front === videos.current[i]} />)}
      {poster && <img alt="" src={poster} />}
    </div>
  </div>
}
