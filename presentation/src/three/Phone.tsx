/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 30/12/2026
Nội dung: iPhone trên bìa, bay vào sau khi laptop mở nắp rồi chiếu clip đặt vé trên app. Đứng yên thì ngừng dựng hình.
*/
import { useLayoutEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { BufferAttribute, CanvasTexture, DirectionalLight, ExtrudeGeometry, Group, MathUtils, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, Shape, WebGLRenderer } from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type { Deck } from '../deck/useDeck'
import { project } from './project'

// Khung vẽ chỉ phủ phần bên phải của slide, nơi điện thoại đi qua.
const left = 1120
const width = 1920 - left
// Bay vào thì xoay nhẹ, tới chỗ thì đứng thẳng, song song mặt slide.
const rest = { yaw: 0, pitch: 0, roll: 0, distance: 1.52, x: 1755, y: 704 }
type Pose = typeof rest
const outside: Pose = { yaw: -58, pitch: 14, roll: 14, distance: 1.2, x: 2130, y: 1010 }

// Kích thước thật của iPhone 16 Pro, đơn vị mét.
const body = { w: 0.0715, h: 0.1496, d: 0.0083, r: 0.0118 }

function rounded(w: number, h: number, r: number) {
  const shape = new Shape()
  shape.moveTo(-w / 2 + r, -h / 2)
  shape.lineTo(w / 2 - r, -h / 2).absarc(w / 2 - r, -h / 2 + r, r, -Math.PI / 2, 0, false)
  shape.lineTo(w / 2, h / 2 - r).absarc(w / 2 - r, h / 2 - r, r, 0, Math.PI / 2, false)
  shape.lineTo(-w / 2 + r, h / 2).absarc(-w / 2 + r, h / 2 - r, r, Math.PI / 2, Math.PI, false)
  shape.lineTo(-w / 2, -h / 2 + r).absarc(-w / 2 + r, -h / 2 + r, r, Math.PI, Math.PI * 1.5, false)
  return shape
}

function slab(w: number, h: number, r: number, depth: number, bevel: number) {
  const geometry = new ExtrudeGeometry(rounded(w - 2 * bevel, h - 2 * bevel, r - bevel), {
    depth: depth - 2 * bevel, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: 20,
  })
  return geometry.translate(0, 0, bevel - depth / 2)
}

// Bóng mềm đổ lên laptop, vẽ sẵn một lần thay cho bóng tính theo từng khung.
function shadow() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 512
  const context = canvas.getContext('2d')!
  context.filter = 'blur(20px)'
  context.fillStyle = '#000'
  context.beginPath()
  context.roundRect(52, 52, 152, 408, 34)
  context.fill()
  const material = new MeshBasicMaterial({ map: new CanvasTexture(canvas), transparent: true, opacity: 0.55, depthWrite: false })
  const plane = new Mesh(new PlaneGeometry(body.w * 256 / 152, body.h * 512 / 408), material)
  plane.position.set(-0.005, -0.006, -0.012)
  return plane
}

function loadPhone() {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true })
  renderer.setSize(width, 1080)
  const scene = new Scene()
  const room = new PMREMGenerator(renderer)
  scene.environment = room.fromScene(new RoomEnvironment(), 0.03).texture
  scene.environmentIntensity = 0.75
  room.dispose()
  const key = new DirectionalLight(undefined, 1.6)
  key.position.set(-2, 3, 3)
  scene.add(key)

  const titanium = new MeshStandardMaterial({ color: 0x8d8a86, metalness: 1, roughness: 0.32 })
  const glass = new MeshStandardMaterial({ color: 0x050506, metalness: 0.2, roughness: 0.12 })
  const phone = new Group()
  phone.add(new Mesh(slab(body.w, body.h, body.r, body.d, 0.0012), titanium))
  const front = new Mesh(slab(body.w - 0.0018, body.h - 0.0018, body.r - 0.0009, 0.001, 0.0003), glass)
  front.position.z = body.d / 2
  phone.add(front)
  // Nút tác vụ, hai nút âm lượng bên trái và nút nguồn bên phải.
  for (const [side, y, length] of [[-1, 0.0405, 0.0055], [-1, 0.0275, 0.0098], [-1, 0.0145, 0.0098], [1, 0.0235, 0.0165]] as const) {
    const button = new Mesh(slab(0.0026, length, 0.0012, 0.0012, 0.0003), titanium)
    button.rotation.y = side * Math.PI / 2
    button.position.set(side * (body.w / 2 + 0.00015), y, 0)
    phone.add(button)
  }
  // Màn hình 393 × 852 điểm. Góc UV (0, 0) là góc trên bên trái như mặt Screen của laptop.
  const w = body.w - 0.0052
  const plane = new PlaneGeometry(w, w * 852 / 393)
  plane.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), 2))
  const screen = new Mesh(plane)
  // Chỉ dùng để lấy vị trí cho video, còn mặt kính đen bo góc đã nằm phía sau.
  screen.visible = false
  screen.position.z = body.d / 2 + 0.00052
  phone.add(screen, shadow())
  scene.add(phone)

  const camera = new PerspectiveCamera(10, 16 / 9, 0.01, 8)
  function draw(canvas: HTMLCanvasElement, now: Pose) {
    const yaw = MathUtils.degToRad(now.yaw)
    const pitch = MathUtils.degToRad(now.pitch)
    const radius = now.distance * Math.cos(pitch)
    camera.position.set(radius * Math.sin(yaw), now.distance * Math.sin(pitch), radius * Math.cos(yaw))
    camera.lookAt(0, 0, 0)
    camera.setViewOffset(1920, 1080, 960 - now.x + left, 540 - now.y, width, 1080)
    phone.rotation.z = MathUtils.degToRad(now.roll)
    renderer.render(scene, camera)
    const context = canvas.getContext('2d')!
    context.clearRect(0, 0, width, 1080)
    context.drawImage(renderer.domElement, 0, 0)
    return project(screen, camera, 786, 1704, width, left)
  }
  // Dựng thử một lần để nạp sẵn hình khối và bóng, tránh khựng khi máy bay vào.
  draw(document.createElement('canvas'), rest)
  return draw
}
let phone: ReturnType<typeof loadPhone> | undefined
try { phone = loadPhone() } catch { console.warn('Không dựng được iPhone, bìa chỉ còn laptop.') }

export function Phone({ deck, leaving }: { deck: Deck; leaving: boolean }) {
  const { state, stopped } = deck
  const [landed, setLanded] = useState(false)
  const shell = useRef<HTMLCanvasElement>(null)
  const surface = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const [broken, setBroken] = useState(false)
  const poster = broken || state.reduced && !state.playMedia
  const still = useRef(false)
  still.current = stopped || state.reduced

  useLayoutEffect(() => {
    if (!phone) return
    const now = { ...outside }
    const render = () => { surface.current!.style.transform = phone!(shell.current!, now) }
    render()
    const motion = gsap.timeline({ delay: 1.35, onUpdate: render, onComplete: () => setLanded(true) })
      .to(now, { ...rest, duration: 1.45, ease: 'power3.out' }, 0)
      .fromTo(surface.current, { opacity: 0 }, { opacity: 1, duration: 0.4, ease: 'power1.out' }, 0.75)
    if (still.current) motion.progress(1)
    return () => { motion.kill() }
  }, [])

  useLayoutEffect(() => {
    const clip = video.current
    if (!clip || !landed || stopped || leaving || clip.ended) return
    clip.play().catch(() => {})
    return () => clip.pause()
  }, [landed, stopped, leaving, poster])

  if (!phone) return null
  return <>
    <canvas className="phone-shell" ref={shell} width={width} height="1080" style={{ left }} />
    <div className="phone-screen" ref={surface}>
      {poster ? <img alt="" src="/clips/P0.jpg" /> : <video ref={video} src="/clips/P0.mp4" muted playsInline preload="auto"
        onError={() => setBroken(true)} />}
    </div>
  </>
}
