'use client'

import Image, { type StaticImageData } from 'next/image'
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'

// A small water simulation the pointer stirs, used to bend and light the hero photo.
//
// What keeps it instant: the pointer's path since the last frame is pressed into the water on the very
// frame the pointer moved, with no easing or queue, and the first simulation step of that frame carries it.
//
// The photo itself is a plain responsive <Image> underneath, so it appears straight away and stays if
// WebGL is missing or fails, or the visitor asks for reduced motion. The water loads that same file
// (whatever size the browser picked, already cached) and fades in over it once it is ready.
//
// What keeps it crisp: the water runs at one texel per CSS pixel on every screen, the wave step stays
// well inside its stability limit (so no moiré), and time is measured, so 60 Hz and 120 Hz screens
// show the same wave speed.

const quadVertexShader = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

const simulationFragmentShader = `
uniform sampler2D uPrev;
uniform vec2 uRes;        // simulation size in texels (= CSS px)
uniform float uDelta;     // wave step, kept <= 1.0 (unstable past ~1.41)
uniform float uDecay;     // height decay this step
uniform float uDamp;      // velocity damping this step
uniform float uSmooth;    // a touch of viscosity: rounds off the finest, noisiest waves
uniform vec4 uSeg;        // pointer path this frame: from (x, y) to (z, w), in texels
uniform vec2 uBrush;      // radius in texels, strength (0 = no brush this step)

varying vec2 vUv;

void main() {
  vec2 t = 1.0 / uRes;
  vec4 d = texture2D(uPrev, vUv);
  float p = d.x;
  float v = d.y;

  float pr = texture2D(uPrev, vUv + vec2(t.x, 0.0)).x;
  float pl = texture2D(uPrev, vUv - vec2(t.x, 0.0)).x;
  float pu = texture2D(uPrev, vUv + vec2(0.0, t.y)).x;
  float pd = texture2D(uPrev, vUv - vec2(0.0, t.y)).x;

  // edges reflect
  if (vUv.x <= t.x) pl = pr;
  if (vUv.x >= 1.0 - t.x) pr = pl;
  if (vUv.y <= t.y) pd = pu;
  if (vUv.y >= 1.0 - t.y) pu = pd;

  float avg = 0.25 * (pr + pl + pu + pd);
  v += uDelta * (avg - p);
  p += uDelta * v;
  p = mix(p, avg, uSmooth);
  v *= uDamp;
  p *= uDecay;

  if (uBrush.y != 0.0) {
    // distance to the pointer's whole path this frame, so fast strokes leave a clean wake, not beads
    vec2 x = vUv * uRes;
    vec2 a = uSeg.xy;
    vec2 ab = uSeg.zw - a;
    float h = clamp(dot(x - a, ab) / max(dot(ab, ab), 1e-4), 0.0, 1.0);
    float dist = length(x - a - ab * h);
    float f = clamp(1.0 - dist / uBrush.x, 0.0, 1.0);
    p += uBrush.y * f * f * (3.0 - 2.0 * f); // smooth bump, no crease at the centre
  }

  gl_FragColor = vec4(p, v, (pr - pl) * 0.5, (pu - pd) * 0.5);
}
`

const renderFragmentShader = `
uniform sampler2D uSim;
uniform sampler2D uImage;

uniform float uImageAspect;
uniform float uPlaneAspect;
uniform vec2 uFocus;       // [0..1] like object-position
uniform vec2 uPlanePx;     // hero size in CSS px
uniform float uRefract;    // CSS px of bend per unit of slope
uniform float uChroma;     // how far red and blue part from green on a ring's edge
uniform float uTime;

varying vec2 vUv;

vec2 coverUv(vec2 uv) {
  vec2 o = uv;
  if (uPlaneAspect > uImageAspect) {
    float s = uPlaneAspect / uImageAspect;
    o.y = o.y / s + (1.0 - 1.0 / s) * uFocus.y;
  } else {
    float s = uImageAspect / uPlaneAspect;
    o.x = o.x / s + (1.0 - 1.0 / s) * uFocus.x;
  }
  return clamp(o, 0.0, 1.0);
}

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void main() {
  vec2 n = texture2D(uSim, vUv).zw;           // water slope
  vec2 off = n * uRefract / uPlanePx;         // bend, in hero UV

  // the channels bend by slightly different amounts: a fine, soft fringe on each ring, nothing more
  float r = texture2D(uImage, coverUv(vUv + off * (1.0 + uChroma))).r;
  float g = texture2D(uImage, coverUv(vUv + off)).g;
  float b = texture2D(uImage, coverUv(vUv + off * (1.0 - uChroma))).b;
  vec3 c = vec3(r, g, b);

  // light from the upper left: rings brighten on the near side and dim on the far side
  vec2 L = normalize(vec2(-0.55, 0.85));
  c *= 1.0 + clamp(dot(n, L) * 1.6, -0.14, 0.16);

  // a small, sharp glint, warmed toward the site's cream rather than pure white
  vec3 nrm = normalize(vec3(-n * 9.0, 1.0));
  float spec = pow(max(0.0, dot(nrm, normalize(vec3(-0.35, 0.55, 0.76)))), 90.0);
  c += spec * 0.55 * vec3(0.957, 0.925, 0.827);

  // very fine grain, just enough to keep the bent gradients from banding
  c += (hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) * 0.018;

  gl_FragColor = vec4(c, 1.0);
}
`

type Props = {
  image: StaticImageData
  className?: string

  focusY?: number
  focusX?: number

  /** how strongly the water bends the photo */
  distortionStrength?: number
  /** brush radius in CSS px */
  brushRadius?: number
  /** wave speed multiplier */
  waveSpeed?: number
}

const STEP_MS = 1000 / 60
const DELTA_PER_60HZ = 1.4 // wave travel per 60 Hz frame
const MAX_DELTA = 1.0 // per step; the scheme goes unstable at ~1.41

export default function WaterRippleBackground({
  image,
  className,
  focusY = 0.65,
  focusX = 0.5,
  distortionStrength = 0.28,
  brushRadius = 18,
  waveSpeed = 1.0,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [photoSrc, setPhotoSrc] = useState<string | null>(null) // the file the browser chose for the photo

  useEffect(() => {
    const container = containerRef.current
    if (!container || !photoSrc) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return // keep the still photo

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        alpha: false,
        depth: false,
        stencil: false,
        powerPreference: 'high-performance',
      })
    } catch {
      return // no WebGL: the still photo stays
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    renderer.setPixelRatio(dpr)
    Object.assign(renderer.domElement.style, {
      width: '100%',
      height: '100%',
      display: 'block',
      position: 'absolute',
      inset: '0',
      opacity: '0',
      transition: 'opacity 0.4s ease',
    })
    container.appendChild(renderer.domElement)
    const onContextLost = () => {
      renderer.domElement.style.opacity = '0' // fall back to the photo underneath
    }
    renderer.domElement.addEventListener('webglcontextlost', onContextLost)

    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    const plane = new THREE.PlaneGeometry(2, 2)

    const simMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uPrev: { value: null as THREE.Texture | null },
        uRes: { value: new THREE.Vector2(1, 1) },
        uDelta: { value: 1 },
        uDecay: { value: 1 },
        uDamp: { value: 1 },
        uSmooth: { value: 0 },
        uSeg: { value: new THREE.Vector4() },
        uBrush: { value: new THREE.Vector2() },
      },
      vertexShader: quadVertexShader,
      fragmentShader: simulationFragmentShader,
      depthTest: false,
      depthWrite: false,
    })

    const renderMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uSim: { value: null as THREE.Texture | null },
        uImage: { value: null as THREE.Texture | null },
        uImageAspect: { value: 1.0 },
        uPlaneAspect: { value: 1.0 },
        uFocus: { value: new THREE.Vector2(focusX, focusY) },
        uPlanePx: { value: new THREE.Vector2(1, 1) },
        uRefract: { value: distortionStrength * 650 },
        uChroma: { value: 0.035 },
        uTime: { value: 0 },
      },
      vertexShader: quadVertexShader,
      fragmentShader: renderFragmentShader,
      depthTest: false,
      depthWrite: false,
    })

    const imageTexture = new THREE.TextureLoader().load(photoSrc, (t) => {
      const i = t.image as HTMLImageElement
      if (i?.naturalWidth) renderMaterial.uniforms.uImageAspect.value = i.naturalWidth / i.naturalHeight
      requestAnimationFrame(() => {
        renderer.domElement.style.opacity = '1'
      })
    })
    imageTexture.minFilter = THREE.LinearMipmapLinearFilter
    imageTexture.magFilter = THREE.LinearFilter
    imageTexture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
    imageTexture.wrapS = THREE.ClampToEdgeWrapping
    imageTexture.wrapT = THREE.ClampToEdgeWrapping
    renderMaterial.uniforms.uImage.value = imageTexture

    const simScene = new THREE.Scene()
    simScene.add(new THREE.Mesh(plane, simMaterial))
    const scene = new THREE.Scene()
    scene.add(new THREE.Mesh(plane, renderMaterial))

    // half-float water: plenty of precision, filterable and renderable on phones too
    const rtOptions: THREE.RenderTargetOptions = {
      format: THREE.RGBAFormat,
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      stencilBuffer: false,
    }
    let rtA = new THREE.WebGLRenderTarget(1, 1, rtOptions)
    let rtB = new THREE.WebGLRenderTarget(1, 1, rtOptions)

    let W = 0
    let H = 0
    const clearWater = () => {
      renderer.setClearColor(0x000000, 0)
      for (const rt of [rtA, rtB]) {
        renderer.setRenderTarget(rt)
        renderer.clear()
      }
      renderer.setRenderTarget(null)
    }
    const setSizes = () => {
      const rect = container.getBoundingClientRect()
      const w = Math.max(2, Math.round(rect.width))
      const h = Math.max(2, Math.round(rect.height))
      if (w === W && h === H) return
      W = w
      H = h
      renderer.setSize(rect.width, rect.height, false)
      rtA.setSize(W, H)
      rtB.setSize(W, H)
      clearWater()
      simMaterial.uniforms.uRes.value.set(W, H)
      renderMaterial.uniforms.uPlanePx.value.set(W, H)
      renderMaterial.uniforms.uPlaneAspect.value = W / H
    }
    setSizes()
    const ro = new ResizeObserver(setSizes)
    ro.observe(container)

    // ---- pointer: the latest position is used on the next frame as-is ----
    let px = 0
    let py = 0 // CSS px, y up
    let down = false // pointer is over / touching the hero
    let lastX: number | null = null
    let lastY = 0
    let tap = 0 // extra push from a press or touch-down

    const place = (clientX: number, clientY: number) => {
      const rect = container.getBoundingClientRect()
      px = clientX - rect.left
      py = rect.height - (clientY - rect.top)
      down = true
    }
    const onPointerMove = (e: PointerEvent) => place(e.clientX, e.clientY)
    const onPointerDown = (e: PointerEvent) => {
      place(e.clientX, e.clientY)
      tap = 1
    }
    const onLeave = () => {
      down = false
      lastX = null
    }
    const onTouchStart = (e: TouchEvent) => {
      const t = e.touches[0]
      if (t) {
        place(t.clientX, t.clientY)
        tap = 1
      }
    }
    const onTouchMove = (e: TouchEvent) => {
      e.preventDefault() // drag paints water instead of scrolling
      const t = e.touches[0]
      if (t) place(t.clientX, t.clientY)
    }

    container.addEventListener('pointermove', onPointerMove, { passive: true })
    container.addEventListener('pointerdown', onPointerDown, { passive: true })
    container.addEventListener('pointerleave', onLeave, { passive: true })
    container.addEventListener('touchstart', onTouchStart, { passive: true })
    container.addEventListener('touchmove', onTouchMove, { passive: false })
    container.addEventListener('touchend', onLeave, { passive: true })
    container.addEventListener('touchcancel', onLeave, { passive: true })

    let onScreen = true
    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting
    })
    io.observe(container)

    const su = simMaterial.uniforms
    const uSeg = su.uSeg.value as THREE.Vector4
    const uBrush = su.uBrush.value as THREE.Vector2
    let raf = 0
    let last = performance.now()

    const animate = (now: number) => {
      raf = requestAnimationFrame(animate)
      const dt = Math.min(Math.max(now - last, 1), 50)
      last = now
      if (document.hidden || !onScreen) return

      // brush for this frame: the path from where the pointer was last frame to where it is now
      uBrush.y = 0
      if (down) {
        const fromX = lastX ?? px
        const fromY = lastX === null ? py : lastY
        const moved = Math.hypot(px - fromX, py - fromY)
        if (moved > 0.25 || tap) {
          const speed = moved * (STEP_MS / dt) // px per 60 Hz frame
          const strength = Math.min(0.45 + speed * 0.09, 2.2) + tap * 1.6
          uSeg.set(fromX, fromY, px, py)
          uBrush.set(Math.max(2, brushRadius * (tap ? 1.25 : 1)), strength)
        }
        lastX = px
        lastY = py
        tap = 0
      }

      // measured time, split into steps no larger than MAX_DELTA
      const total = DELTA_PER_60HZ * waveSpeed * (dt / STEP_MS)
      const steps = Math.max(1, Math.ceil(total / MAX_DELTA))
      const delta = total / steps
      su.uDelta.value = delta
      su.uDecay.value = Math.pow(0.9975, delta)
      su.uDamp.value = Math.pow(0.996, delta)
      su.uSmooth.value = 0.012 * delta

      for (let i = 0; i < steps; i++) {
        if (i === 1) uBrush.y = 0 // the brush rides the first step, on this very frame
        su.uPrev.value = rtA.texture
        renderer.setRenderTarget(rtB)
        renderer.render(simScene, camera)
        const tmp = rtA
        rtA = rtB
        rtB = tmp
      }

      renderMaterial.uniforms.uSim.value = rtA.texture
      renderMaterial.uniforms.uTime.value = now / 1000
      renderer.setRenderTarget(null)
      renderer.render(scene, camera)
    }
    raf = requestAnimationFrame(animate)

    return () => {
      cancelAnimationFrame(raf)
      container.removeEventListener('pointermove', onPointerMove)
      container.removeEventListener('pointerdown', onPointerDown)
      container.removeEventListener('pointerleave', onLeave)
      container.removeEventListener('touchstart', onTouchStart)
      container.removeEventListener('touchmove', onTouchMove)
      container.removeEventListener('touchend', onLeave)
      container.removeEventListener('touchcancel', onLeave)
      ro.disconnect()
      io.disconnect()
      plane.dispose()
      simMaterial.dispose()
      renderMaterial.dispose()
      imageTexture.dispose()
      rtA.dispose()
      rtB.dispose()
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost)
      renderer.dispose()
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement)
    }
  }, [photoSrc, focusX, focusY, distortionStrength, brushRadius, waveSpeed])

  return (
    <div
      ref={containerRef}
      className={className}
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        borderRadius: 0,
        pointerEvents: 'auto',
        touchAction: 'none', // drag paints water instead of scrolling
      }}
    >
      <Image
        src={image}
        alt=""
        fill
        priority
        // the photo is cropped to cover: on screens taller than the photo is wide (phones) it is drawn
        // about as wide as 1.5x the screen height, so ask for that, not just the screen width
        sizes={`(max-aspect-ratio: ${image.width}/${image.height}) ${Math.ceil((image.width / image.height) * 100)}vh, 100vw`}
        draggable={false}
        onLoad={(e) => setPhotoSrc(e.currentTarget.currentSrc || e.currentTarget.src)}
        // same crop as the water's cover maths (its focus is measured from the bottom)
        style={{ objectFit: 'cover', objectPosition: `${focusX * 100}% ${(1 - focusY) * 100}%` }}
      />
    </div>
  )
}
