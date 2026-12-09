'use client'

import { useEffect, useRef } from 'react'
import type { FlightHub, FlightRoute } from './flightRoutes'

const THREE_URL = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'

const EARTH_CSS = `
.hero-earth-bg{position:absolute;inset:0;overflow:hidden;background:#050711}
.hero-earth-bg canvas{position:absolute;inset:0;width:100%!important;height:100%!important;display:block}
.hero-earth-bg::after{content:'';position:absolute;inset:0;pointer-events:none;background:radial-gradient(circle at center,rgba(5,7,17,.08) 0%,rgba(5,7,17,.34) 42%,rgba(5,7,17,.9) 100%),linear-gradient(to bottom,rgba(5,7,17,.05) 0%,rgba(5,7,17,.22) 56%,#050711 100%)}
.hero-earth-bg--failed{background:radial-gradient(circle at 50% 42%,rgba(0,229,255,.16),rgba(5,7,17,.92) 68%)}
`

type Vector3 = {
  x: number
  y: number
  z: number
  set(x: number, y: number, z: number): Vector3
  clone(): Vector3
  copy(source: Vector3): Vector3
  addVectors(a: Vector3, b: Vector3): Vector3
  multiplyScalar(scalar: number): Vector3
  normalize(): Vector3
  distanceTo(other: Vector3): number
  project(camera: object): Vector3
}

type Quaternion = {
  slerp(target: Quaternion, t: number): void
  setFromUnitVectors(from: Vector3, to: Vector3): Quaternion
}

type SceneObject = {
  add(...objects: SceneObject[]): SceneObject
  rotation: { y: number }
  quaternion: Quaternion
  position: Vector3
  scale: { set(x: number, y: number, z: number): void }
  material: { rotation: number }
  renderOrder: number
  localToWorld(vector: Vector3): Vector3
}

type Texture = object
type Material = { rotation: number }
type Geometry = { setFromPoints(points: Vector3[]): Geometry }
type Curve = {
  getPoint(t: number): Vector3
  getPoints(divisions: number): Vector3[]
}

type Camera = {
  position: Vector3
  aspect: number
  updateProjectionMatrix(): void
  lookAt(x: number, y: number, z: number): void
}

type Renderer = {
  setSize(width: number, height: number): void
  setPixelRatio(ratio: number): void
  domElement: HTMLCanvasElement
  render(scene: SceneObject, camera: Camera): void
  dispose(): void
}

type ThreeNamespace = {
  Scene: new () => SceneObject
  PerspectiveCamera: new (fov: number, aspect: number, near: number, far: number) => Camera
  WebGLRenderer: new (params: { antialias: boolean; alpha: boolean }) => Renderer
  AmbientLight: new (color: number, intensity: number) => SceneObject
  DirectionalLight: new (color: number, intensity: number) => SceneObject
  Group: new () => SceneObject
  TextureLoader: new () => { setCrossOrigin?(value: string): void; load(url: string): Texture }
  SphereGeometry: new (radius: number, widthSegments: number, heightSegments: number) => Geometry
  MeshPhongMaterial: new (params: object) => Material
  MeshBasicMaterial: new (params: object) => Material
  Mesh: new (geometry: Geometry, material: Material) => SceneObject
  Color: new (color: string) => object
  Vector3: new (x?: number, y?: number, z?: number) => Vector3
  QuadraticBezierCurve3: new (start: Vector3, control: Vector3, end: Vector3) => Curve
  BufferGeometry: new () => Geometry
  LineBasicMaterial: new (params: object) => Material
  Line: new (geometry: Geometry, material: Material) => SceneObject
  CanvasTexture: new (canvas: HTMLCanvasElement) => Texture
  SpriteMaterial: new (params: object) => Material
  Sprite: new (material: Material) => SceneObject
  Quaternion: new () => Quaternion
  MathUtils: { smoothstep(value: number, min: number, max: number): number }
  AdditiveBlending: number
  BackSide: number
}

declare global {
  interface Window {
    THREE?: ThreeNamespace
  }
}

type GlobeFlightProps = {
  hubs: FlightHub[]
  routes: FlightRoute[]
}

function loadThree(callback: () => void) {
  if (window.THREE) {
    callback()
    return
  }

  const existing = document.querySelector('script[data-cielo-three]')
  if (existing) {
    existing.addEventListener('load', callback, { once: true })
    return
  }

  const script = document.createElement('script')
  script.src = THREE_URL
  script.async = true
  script.dataset.cieloThree = 'true'
  script.onload = callback
  document.head.appendChild(script)
}

function mountGlobe(
  container: HTMLDivElement,
  hubs: FlightHub[],
  routes: FlightRoute[],
  isStopped: () => boolean,
) {
  if (isStopped() || container.dataset.threeMounted === 'true' || !window.THREE) return () => {}

  const THREE = window.THREE
  container.dataset.threeMounted = 'true'

  const width = container.clientWidth || window.innerWidth
  const height = container.clientHeight || window.innerHeight
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000)
  camera.position.z = 6

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setSize(width, height)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  container.appendChild(renderer.domElement)

  scene.add(new THREE.AmbientLight(0xffffff, 0.12))
  const sunLight = new THREE.DirectionalLight(0xffffff, 1.25)
  sunLight.position.set(5, 3, 5)
  scene.add(sunLight)

  const worldGroup = new THREE.Group()
  scene.add(worldGroup)

  const loader = new THREE.TextureLoader()
  if (loader.setCrossOrigin) loader.setCrossOrigin('anonymous')
  const earthGeom = new THREE.SphereGeometry(2, 64, 64)
  const dayTexture = loader.load('https://threejs.org/examples/textures/planets/earth_atmos_2048.jpg')
  const nightTexture = loader.load('https://threejs.org/examples/textures/planets/earth_lights_2048.png')
  const specTexture = loader.load('https://threejs.org/examples/textures/planets/earth_specular_2048.jpg')
  const cloudTexture = loader.load('https://threejs.org/examples/textures/planets/earth_clouds_1024.png')

  const earth = new THREE.Mesh(earthGeom, new THREE.MeshPhongMaterial({
    map: dayTexture,
    specularMap: specTexture,
    specular: new THREE.Color('grey'),
    shininess: 5,
  }))
  const nightEarth = new THREE.Mesh(earthGeom, new THREE.MeshBasicMaterial({
    map: nightTexture,
    transparent: true,
    blending: THREE.AdditiveBlending,
    opacity: 0.58,
  }))
  nightEarth.scale.set(1.001, 1.001, 1.001)
  worldGroup.add(earth, nightEarth)

  const clouds = new THREE.Mesh(
    new THREE.SphereGeometry(2.03, 64, 64),
    new THREE.MeshPhongMaterial({
      map: cloudTexture,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
    }),
  )
  worldGroup.add(clouds)

  worldGroup.add(new THREE.Mesh(
    new THREE.SphereGeometry(2.1, 64, 64),
    new THREE.MeshBasicMaterial({
      color: 0x92d9ff,
      transparent: true,
      opacity: 0.12,
      side: THREE.BackSide,
    }),
  ))

  function latLonToVec3(lat: number, lon: number, radius: number) {
    const phi = (90 - lat) * Math.PI / 180
    const theta = (lon + 180) * Math.PI / 180
    return new THREE.Vector3(
      -radius * Math.sin(phi) * Math.cos(theta),
      radius * Math.cos(phi),
      radius * Math.sin(phi) * Math.sin(theta),
    )
  }

  const flightPaths: { curve: Curve; localDest: Vector3 }[] = []
  routes.forEach(({ from, to }) => {
    const origin = hubs[from]
    const destination = hubs[to]
    if (!origin || !destination) return
    const p1 = latLonToVec3(origin.lat, origin.lon, 2.05)
    const p2 = latLonToVec3(destination.lat, destination.lon, 2.05)
    const dist = p1.distanceTo(p2)
    const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5).normalize().multiplyScalar(2.05 + dist * 0.5)
    const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2)
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(curve.getPoints(50)),
      new THREE.LineBasicMaterial({
        color: 0x92d9ff,
        transparent: true,
        opacity: 0.3,
        blending: THREE.AdditiveBlending,
      }),
    )
    worldGroup.add(line)
    flightPaths.push({ curve, localDest: p2.clone() })
  })

  function createJet() {
    const canvas = document.createElement('canvas')
    canvas.width = 160
    canvas.height = 160
    const ctx = canvas.getContext('2d')
    if (!ctx) return new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true }))

    ctx.clearRect(0, 0, 160, 160)
    ctx.shadowColor = 'rgba(0, 194, 255, 0.7)'
    ctx.shadowBlur = 14
    ctx.fillStyle = '#f8fbff'
    ctx.strokeStyle = 'rgba(120, 220, 255, 0.85)'
    ctx.lineWidth = 2
    ctx.lineJoin = 'round'

    // Top-view airplane silhouette. Nose points up; rotation is updated every frame.
    ctx.beginPath()
    ctx.moveTo(80, 16)
    ctx.lineTo(92, 70)
    ctx.lineTo(142, 96)
    ctx.lineTo(139, 111)
    ctx.lineTo(93, 100)
    ctx.lineTo(90, 126)
    ctx.lineTo(112, 143)
    ctx.lineTo(108, 151)
    ctx.lineTo(80, 139)
    ctx.lineTo(52, 151)
    ctx.lineTo(48, 143)
    ctx.lineTo(70, 126)
    ctx.lineTo(67, 100)
    ctx.lineTo(21, 111)
    ctx.lineTo(18, 96)
    ctx.lineTo(68, 70)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    ctx.shadowBlur = 0
    ctx.fillStyle = 'rgba(0, 194, 255, 0.65)'
    ctx.beginPath()
    ctx.ellipse(80, 55, 7, 13, 0, 0, Math.PI * 2)
    ctx.fill()

    const texture = new THREE.CanvasTexture(canvas)
    const material = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    })
    const sprite = new THREE.Sprite(material)
    sprite.scale.set(0.24, 0.24, 1)
    sprite.renderOrder = 20
    return sprite
  }

  const jet = createJet()
  worldGroup.add(jet)
  const trailPoints: Vector3[] = []
  const trailGeom = new THREE.BufferGeometry()
  const trailLine = new THREE.Line(
    trailGeom,
    new THREE.LineBasicMaterial({
      color: 0x00c2ff,
      transparent: true,
      opacity: 0.46,
      blending: THREE.AdditiveBlending,
    }),
  )
  worldGroup.add(trailLine)

  let flightIndex = 0
  let progress = 0
  let targetCamZ = 6
  let currentCamZ = 6
  let frame = 0

  function resize() {
    const nextWidth = container.clientWidth || window.innerWidth
    const nextHeight = container.clientHeight || window.innerHeight
    camera.aspect = nextWidth / nextHeight
    camera.updateProjectionMatrix()
    renderer.setSize(nextWidth, nextHeight)
  }

  function animate() {
    if (isStopped() || flightPaths.length === 0) return
    frame = requestAnimationFrame(animate)
    progress += 0.0025
    if (progress > 1) {
      progress = 0
      flightIndex = (flightIndex + 1) % flightPaths.length
      trailPoints.length = 0
    }

    const activePath = flightPaths[flightIndex]
    const pos = activePath.curve.getPoint(progress)
    const look = activePath.curve.getPoint(Math.min(progress + 0.01, 1))
    jet.position.copy(pos)

    trailPoints.unshift(pos.clone())
    if (trailPoints.length > 30) trailPoints.pop()
    trailGeom.setFromPoints(trailPoints)

    const destDir = activePath.localDest.clone().normalize()
    const targetQuat = new THREE.Quaternion().setFromUnitVectors(destDir, new THREE.Vector3(0, 0, 1))
    if (progress > 0.6) {
      const centerFactor = THREE.MathUtils.smoothstep((progress - 0.6) / 0.4, 0, 1)
      worldGroup.quaternion.slerp(targetQuat, 0.04 * centerFactor)
      targetCamZ = progress > 0.85 ? 3.4 : 6
    } else {
      targetCamZ = 6
      worldGroup.rotation.y += 0.0004
    }

    currentCamZ += (targetCamZ - currentCamZ) * 0.02
    camera.position.z = currentCamZ
    camera.lookAt(0, 0, 0)

    const screenPos = worldGroup.localToWorld(pos.clone()).project(camera)
    const screenLook = worldGroup.localToWorld(look.clone()).project(camera)
    jet.material.rotation = Math.atan2(screenLook.y - screenPos.y, screenLook.x - screenPos.x) - Math.PI / 2

    clouds.rotation.y += 0.00015
    renderer.render(scene, camera)
  }

  window.addEventListener('resize', resize)
  animate()

  return () => {
    cancelAnimationFrame(frame)
    window.removeEventListener('resize', resize)
    renderer.dispose()
    renderer.domElement.remove()
    delete container.dataset.threeMounted
  }
}

export function GlobeFlight({ hubs, routes }: GlobeFlightProps) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    let stopped = false
    let bootTimer = 0
    let retryTimer = 0
    let release: () => void = () => {}
    const isStopped = () => stopped

    const boot = () => {
      if (stopped) return
      const start = () => {
        if (stopped || container.dataset.threeMounted === 'true') return
        release = mountGlobe(container, hubs, routes, isStopped)
      }
      loadThree(start)
      let ticks = 0
      retryTimer = window.setInterval(() => {
        loadThree(start)
        ticks += 1
        if (ticks > 40 || container.dataset.threeMounted === 'true') {
          window.clearInterval(retryTimer)
        }
      }, 250)
    }

    const schedule = () => {
      bootTimer = window.setTimeout(boot, 1800)
    }

    if (document.readyState === 'complete') {
      schedule()
    } else {
      window.addEventListener('load', schedule, { once: true })
    }

    return () => {
      stopped = true
      window.clearTimeout(bootTimer)
      window.clearInterval(retryTimer)
      window.removeEventListener('load', schedule)
      release()
    }
  }, [hubs, routes])

  return (
    <div ref={containerRef} className="hero-earth-bg" aria-hidden="true">
      <style dangerouslySetInnerHTML={{ __html: EARTH_CSS }} />
    </div>
  )
}
