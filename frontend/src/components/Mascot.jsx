import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import * as THREE from 'three'
import { mascot } from '../lib/mascot.js'

/*
 * «Бит» — воксельный 3D-робот, AI-помощник FreeTeach.
 * Ходит и прыгает по экрану: к новым сообщениям чата и на строки с ошибками.
 * Позиция — fixed-координаты viewport; 3D рисуется в маленьком canvas, который ездит вместе с ним.
 */
const SIZE = 104 // px, размер canvas
const FOOT = 10 // px, отступ от низа canvas до «ступней»

const TIPS = [
  'Нажми Ctrl + Enter, чтобы запустить код',
  'Ошибки — это нормально. Я помогу',
  'Застрял? Жми «Исправить», покажу что поменять.',
  'Читай сообщение об ошибке снизу вверх.',
  'Маленькие шаги: запускай код почаще',
]

function buildRobot() {
  const group = new THREE.Group()
  const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.1, ...extra })
  const box = (w, h, d, material) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material)

  const blue = mat('#3a6ae0')
  const blueDark = mat('#1b4fab')
  const screen = mat('#0b1220', { roughness: 0.3 })
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#5ef2ff', emissive: '#22d3ee', emissiveIntensity: 1.4 })
  const bulbMat = new THREE.MeshStandardMaterial({ color: '#ffd84a', emissive: '#f5c400', emissiveIntensity: 1.2 })

  // тело + голова — один «кубик»
  const body = new THREE.Group()
  group.add(body)
  const torso = box(1.3, 1.1, 1, blue)
  torso.position.y = 0.95
  body.add(torso)
  const face = box(1.05, 0.62, 0.06, screen)
  face.position.set(0, 1.05, 0.52)
  body.add(face)
  const eyeL = box(0.18, 0.26, 0.04, eyeMat)
  const eyeR = eyeL.clone()
  eyeL.position.set(-0.24, 1.07, 0.56)
  eyeR.position.set(0.24, 1.07, 0.56)
  body.add(eyeL, eyeR)
  const belt = box(1.34, 0.12, 1.04, blueDark)
  belt.position.y = 0.5
  body.add(belt)

  // антенна
  const antenna = new THREE.Group()
  antenna.position.set(0, 1.5, 0)
  const stick = box(0.08, 0.35, 0.08, blueDark)
  stick.position.y = 0.17
  const bulb = box(0.2, 0.2, 0.2, bulbMat)
  bulb.position.y = 0.42
  antenna.add(stick, bulb)
  body.add(antenna)

  // руки (pivot в плече)
  const arm = (side) => {
    const pivot = new THREE.Group()
    pivot.position.set(side * 0.75, 1.15, 0)
    const a = box(0.22, 0.6, 0.26, blueDark)
    a.position.y = -0.28
    pivot.add(a)
    body.add(pivot)
    return pivot
  }
  const armL = arm(-1)
  const armR = arm(1)

  // ноги (pivot в бедре)
  const leg = (side) => {
    const pivot = new THREE.Group()
    pivot.position.set(side * 0.32, 0.42, 0)
    const l = box(0.3, 0.42, 0.34, blueDark)
    l.position.y = -0.21
    pivot.add(l)
    group.add(pivot)
    return pivot
  }
  const legL = leg(-1)
  const legR = leg(1)

  return { group, body, antenna, armL, armR, legL, legR, eyeL, eyeR, eyeMat, bulbMat }
}

export default function Mascot() {
  const wrapRef = useRef(null)
  const canvasRef = useRef(null)
  const [speech, setSpeech] = useState('')
  const [visible, setVisible] = useState(() => window.innerWidth >= 768)
  const clickRef = useRef(0)

  useEffect(() => {
    const onResize = () => setVisible(window.innerWidth >= 768)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  // речь — из шины
  useEffect(() => {
    let timer
    const unsub = mascot.subscribe((s) => {
      setSpeech(s.speech)
      clearTimeout(timer)
      if (s.speech) {
        timer = setTimeout(() => {
          if (performance.now() >= mascot.state.speechUntil) setSpeech('')
        }, Math.max(0, s.speechUntil - performance.now()) + 20)
      }
    })
    return () => {
      unsub()
      clearTimeout(timer)
    }
  }, [])

  useEffect(() => {
    if (!visible) return
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    // --- three.js ---
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(SIZE, SIZE, false)
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50)
    camera.position.set(0, 2.4, 7.2)
    camera.lookAt(0, 1.05, 0)
    scene.add(new THREE.HemisphereLight('#dbeafe', '#1e293b', 1.6))
    const sun = new THREE.DirectionalLight('#ffffff', 1.6)
    sun.position.set(3, 5, 4)
    scene.add(sun)
    const robot = buildRobot()
    scene.add(robot.group)
    // тень-эллипс
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.75, 24),
      new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.35 }),
    )
    shadow.rotation.x = -Math.PI / 2
    shadow.position.y = 0.01
    scene.add(shadow)

    // --- движение по экрану ---
    const pos = { x: window.innerWidth - 120, y: window.innerHeight - 40 } // ноги, viewport
    let move = null // { type: 'jump'|'walk', from, to, t, dur, height }
    let lastVersion = -1
    let lastHops = mascot.state.hops ?? 0
    let facing = 0
    let blinkAt = performance.now() + 2500
    let nextIdleHop = performance.now() + 6000
    let lastJumpLand = 0
    let raf = 0
    let last = performance.now()

    const anchorNow = () => {
      const s = mascot.state
      const a = s.getAnchor?.() ?? null
      const valid = a && a.y > 60 && a.y < window.innerHeight - 4 && a.x > 20 && a.x < window.innerWidth - 20
      if (valid) return a
      return s.home?.() ?? { x: window.innerWidth - 120, y: window.innerHeight - 40 }
    }

    const startMove = (to) => {
      const dx = to.x - pos.x
      const dy = to.y - pos.y
      const dist = Math.hypot(dx, dy)
      if (dist < 6) return
      if (reduced) {
        pos.x = to.x
        pos.y = to.y
        return
      }
      if (Math.abs(dy) < 14 && Math.abs(dx) < 220) {
        move = { type: 'walk', from: { ...pos }, to, t: 0, dur: Math.max(0.25, Math.abs(dx) / 170) }
      } else {
        move = {
          type: 'jump',
          from: { ...pos },
          to,
          t: 0,
          dur: Math.min(0.95, Math.max(0.45, dist / 950)),
          height: Math.min(170, 50 + dist * 0.22) + Math.max(0, -dy * 0.25),
        }
      }
    }

    const tick = (now) => {
      raf = requestAnimationFrame(tick)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const s = mascot.state
      const target = anchorNow()

      if (s.version !== lastVersion) {
        lastVersion = s.version
        startMove(target)
      }
      if ((s.hops ?? 0) !== lastHops) {
        lastHops = s.hops ?? 0
        if (!move && !reduced) move = { type: 'jump', from: { ...pos }, to: target, t: 0, dur: 0.6, height: 60 }
      }

      let lift = 0 // высота прыжка в px
      let walkAmt = 0
      let squash = 1

      if (move) {
        move.t += dt / move.dur
        const k = Math.min(1, move.t)
        // цель может «уехать» при скролле — тянем конечную точку за ней
        move.to = target
        if (move.type === 'jump') {
          const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2
          pos.x = move.from.x + (move.to.x - move.from.x) * e
          pos.y = move.from.y + (move.to.y - move.from.y) * k
          lift = Math.sin(Math.PI * k) * move.height
          squash = k < 0.12 ? 1 - k * 1.5 : 1 + Math.sin(Math.PI * k) * 0.12
        } else {
          pos.x = move.from.x + (move.to.x - move.from.x) * k
          pos.y = move.from.y + (move.to.y - move.from.y) * k
          walkAmt = 1
        }
        const vx = move.to.x - move.from.x
        facing += ((vx > 4 ? 0.75 : vx < -4 ? -0.75 : 0) - facing) * Math.min(1, dt * 10)
        if (k >= 1) {
          if (move.type === 'jump') lastJumpLand = now
          move = null
        }
      } else {
        // стоим на цели и «едем» за ней при скролле
        if (Math.hypot(target.x - pos.x, target.y - pos.y) > 60) startMove(target)
        else {
          pos.x += (target.x - pos.x) * Math.min(1, dt * 14)
          pos.y += (target.y - pos.y) * Math.min(1, dt * 14)
        }
        facing += (0 - facing) * Math.min(1, dt * 5)
        // иногда подпрыгивает сам
        if (!reduced && s.mood === 'idle' && now > nextIdleHop) {
          nextIdleHop = now + 7000 + Math.random() * 6000
          move = { type: 'jump', from: { ...pos }, to: target, t: 0, dur: 0.45, height: 26 }
        }
      }

      // приземление — короткое «сплющивание»
      const sinceLand = (now - lastJumpLand) / 1000
      if (sinceLand < 0.25) squash = 1 - Math.sin((sinceLand / 0.25) * Math.PI) * 0.18

      // --- позиция canvas ---
      wrap.style.transform = `translate3d(${pos.x - SIZE / 2}px, ${pos.y - SIZE + FOOT - lift}px, 0)`

      // --- анимация модели ---
      const t = now / 1000
      const r = robot
      r.group.rotation.y = facing
      r.group.scale.set(1 + (1 - squash) * 0.6, squash, 1 + (1 - squash) * 0.6)
      shadow.scale.setScalar(Math.max(0.35, 1 - lift / 220))
      shadow.position.y = 0.01

      const swing = walkAmt ? Math.sin(t * 16) * 0.7 : 0
      r.legL.rotation.x = swing
      r.legR.rotation.x = -swing
      r.body.position.y = walkAmt ? Math.abs(Math.sin(t * 16)) * 0.08 : Math.sin(t * 2.2) * 0.04

      let armL = -swing * 0.8
      let armR = swing * 0.8
      let armZ = 0
      if (lift > 2) {
        armL = armR = -2.6 // руки вверх в прыжке
      } else if (s.mood === 'alert') {
        armR = -1.6 + Math.sin(t * 8) * 0.25 // машет / показывает
        armZ = 0.3
      } else if (s.mood === 'happy') {
        armL = armR = -2.8 + Math.sin(t * 10) * 0.3
      } else if (s.mood === 'thinking') {
        armR = -2.2
        armZ = 0.6
      }
      r.armL.rotation.x = armL
      r.armR.rotation.x = armR
      r.armR.rotation.z = armZ

      // антенна и глаза
      r.antenna.rotation.z = s.mood === 'thinking' ? Math.sin(t * 9) * 0.35 : Math.sin(t * 2) * 0.08
      r.antenna.rotation.y = s.mood === 'thinking' ? t * 6 : 0
      const eyeColor = s.mood === 'alert' ? '#ff6b6b' : s.mood === 'happy' ? '#6ee7b7' : '#5ef2ff'
      r.eyeMat.color.set(eyeColor)
      r.eyeMat.emissive.set(eyeColor)
      r.bulbMat.emissiveIntensity = s.mood === 'thinking' ? 0.6 + Math.abs(Math.sin(t * 6)) * 1.6 : 1.2
      if (now > blinkAt) {
        const b = (now - blinkAt) / 140
        const sy = b < 1 ? 0.15 : 1
        r.eyeL.scale.y = r.eyeR.scale.y = sy
        if (b > 1) blinkAt = now + 2500 + Math.random() * 3000
      }
      if (s.mood === 'happy') r.group.rotation.y = facing + (lift > 2 ? t * 10 : 0)

      renderer.render(scene, camera)
    }
    raf = requestAnimationFrame(tick)

    const onVis = () => {
      if (document.hidden) cancelAnimationFrame(raf)
      else {
        last = performance.now()
        raf = requestAnimationFrame(tick)
      }
    }
    document.addEventListener('visibilitychange', onVis)

    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener('visibilitychange', onVis)
      renderer.dispose()
      scene.traverse((o) => {
        o.geometry?.dispose()
        o.material?.dispose?.()
      })
    }
  }, [visible])

  function onClick() {
    clickRef.current = (clickRef.current + 1) % TIPS.length
    mascot.say(TIPS[clickRef.current])
    mascot.setMood('happy')
    mascot.hop()
    setTimeout(() => mascot.state.mood === 'happy' && mascot.setMood('idle'), 1200)
  }

  if (!visible) return null

  // портал в body: анимация смены страниц (transform) не должна сдвигать fixed-маскота
  return createPortal(
    <div ref={wrapRef} className="pointer-events-none fixed left-0 top-0 z-40" style={{ width: SIZE, height: SIZE }}>
      {speech && (
        <div className="fade-in pointer-events-none absolute bottom-full left-1/2 mb-1 w-max max-w-[240px] -translate-x-1/2 rounded-lg bg-brand-600 px-3 py-1.5 text-center text-xs font-medium leading-snug text-white">
          {speech}
          <span className="absolute left-1/2 top-full -mt-px h-0 w-0 -translate-x-1/2 border-x-[6px] border-t-[6px] border-x-transparent border-t-brand-600" />
        </div>
      )}
      <canvas ref={canvasRef} width={SIZE} height={SIZE} className="h-full w-full" style={{ width: SIZE, height: SIZE }} />
      {/* кликабельна только фигурка, а не весь квадрат — чтобы не мешать кликам по коду */}
      <button
        type="button"
        onClick={onClick}
        title="Бит — AI-помощник. Нажми, чтобы получить совет"
        aria-label="Маскот Бит: показать подсказку"
        className="pointer-events-auto absolute bottom-[12px] left-1/2 h-[62px] w-[46px] -translate-x-1/2 cursor-pointer rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-400"
      />
    </div>,
    document.body,
  )
}
