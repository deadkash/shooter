// Эффекты в мире: дырки от пуль, искры, пыль и сколы, кровь (облачко, капли,
// пятна на стене и полу), трассеры. Всё из заранее созданных пулов — в бою
// ничего не создаётся и не удаляется. Частицы — мягкие круглые спрайты своего
// размера и прозрачности (свой шейдер), а не квадратные точки.
import * as THREE from 'three'

function canvasTex(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size
  draw(c.getContext('2d'), size)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}
const rnd = (a, b) => a + Math.random() * (b - a)

// Дырка: тёмная середина, рваный край, светлый ободок сколотой краски.
function holeTex() {
  return canvasTex(128, (g, S) => {
    const c = S / 2
    let gr = g.createRadialGradient(c, c, 0, c, c, c)
    gr.addColorStop(0, 'rgba(70,66,60,0)'); gr.addColorStop(0.3, 'rgba(70,66,60,0.35)'); gr.addColorStop(0.55, 'rgba(70,66,60,0.12)'); gr.addColorStop(1, 'rgba(70,66,60,0)')
    g.fillStyle = gr; g.fillRect(0, 0, S, S)
    g.fillStyle = 'rgba(200,195,185,0.35)'
    g.beginPath()
    for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2, r = S * rnd(0.17, 0.24); g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r) }
    g.fill()
    g.fillStyle = 'rgba(8,8,8,1)'
    g.beginPath()
    for (let i = 0; i <= 18; i++) { const a = i / 18 * Math.PI * 2, r = S * rnd(0.09, 0.14); g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r) }
    g.fill()
    g.strokeStyle = 'rgba(15,15,15,0.6)'; g.lineWidth = 1.5
    for (let i = 0; i < 6; i++) {            // трещинки
      const a = Math.random() * Math.PI * 2
      g.beginPath(); g.moveTo(c + Math.cos(a) * S * 0.12, c + Math.sin(a) * S * 0.12)
      g.lineTo(c + Math.cos(a + rnd(-0.3, 0.3)) * S * rnd(0.25, 0.4), c + Math.sin(a + rnd(-0.3, 0.3)) * S * rnd(0.25, 0.4)); g.stroke()
    }
  })
}
// Пятно крови: клякса из кругов, брызги вокруг.
function splatTex() {
  return canvasTex(256, (g, S) => {
    const c = S / 2
    g.fillStyle = 'rgba(95,6,6,0.92)'
    for (let i = 0; i < 14; i++) { const a = Math.random() * 6.28, r = rnd(0, S * 0.14); g.beginPath(); g.arc(c + Math.cos(a) * r, c + Math.sin(a) * r, rnd(S * 0.05, S * 0.12), 0, 6.28); g.fill() }
    for (let i = 0; i < 40; i++) { const a = Math.random() * 6.28, r = rnd(S * 0.15, S * 0.46); g.beginPath(); g.arc(c + Math.cos(a) * r, c + Math.sin(a) * r, rnd(1.5, S * 0.025), 0, 6.28); g.fill() }
    g.fillStyle = 'rgba(60,2,2,0.5)'
    for (let i = 0; i < 6; i++) { const a = Math.random() * 6.28, r = rnd(0, S * 0.1); g.beginPath(); g.arc(c + Math.cos(a) * r, c + Math.sin(a) * r, rnd(S * 0.03, S * 0.07), 0, 6.28); g.fill() }
  })
}
// Мягкий круг (белый — цвет задаёт частица).
function softTex() {
  return canvasTex(64, (g, S) => {
    const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2)
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = gr; g.fillRect(0, 0, S, S)
  })
}
// Клуб дыма/пыли: несколько мягких кругов — неровный край.
function puffTex() {
  return canvasTex(128, (g, S) => {
    for (let i = 0; i < 9; i++) {
      const x = S / 2 + rnd(-S * 0.15, S * 0.15), y = S / 2 + rnd(-S * 0.15, S * 0.15), r = rnd(S * 0.2, S * 0.32)
      const gr = g.createRadialGradient(x, y, 0, x, y, r)
      gr.addColorStop(0, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)')
      g.fillStyle = gr; g.fillRect(0, 0, S, S)
    }
  })
}
// Вспышка выстрела врага: звезда с ярким центром.
function starTex() {
  return canvasTex(64, (g, S) => {
    const c = S / 2
    const gr = g.createRadialGradient(c, c, 0, c, c, c)
    gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(0.25, 'rgba(255,200,90,0.8)'); gr.addColorStop(1, 'rgba(255,140,40,0)')
    g.fillStyle = gr
    g.beginPath()
    for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI * 2, r = i % 2 ? S * 0.18 : S * 0.5; g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r) }
    g.fill()
  })
}

const VERT = /* glsl */`
  attribute vec2 corner;
  attribute float size;
  attribute float alpha;
  attribute vec3 color;
  varying vec3 vColor;
  varying float vAlpha;
  varying vec2 vUv;
  #include <fog_pars_vertex>
  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    mvPosition.xy += corner * size * 0.5;
    gl_Position = projectionMatrix * mvPosition;
    vColor = color; vAlpha = alpha; vUv = corner * 0.5 + 0.5;
    #include <fog_vertex>
  }`
const FRAG = /* glsl */`
  uniform sampler2D map;
  varying vec3 vColor;
  varying float vAlpha;
  varying vec2 vUv;
  #include <fog_pars_fragment>
  void main() {
    float a = texture2D(map, vUv).a * vAlpha;            // из текстуры — только форма
    if (a < 0.004) discard;
    gl_FragColor = vec4(vColor, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`

// Частицы — квадратики лицом к камере (4 вершины на частицу): позиция,
// скорость, жизнь, цвет, размер от/до, прозрачность, сопротивление воздуха,
// тяжесть. Точки (gl_PointSize) не годятся — их размер ограничен видеокартой.
function particles(scene, n, map, blending) {
  const P = new Float32Array(n * 3), C = new Float32Array(n * 3)
  const pos = new Float32Array(n * 12).fill(-1000), col = new Float32Array(n * 12), size = new Float32Array(n * 4), alpha = new Float32Array(n * 4)
  const corner = new Float32Array(n * 8), index = new Uint32Array(n * 6)
  for (let i = 0; i < n; i++) {
    corner.set([-1, -1, 1, -1, 1, 1, -1, 1], i * 8)
    index.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  geo.setAttribute('size', new THREE.BufferAttribute(size, 1))
  geo.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1))
  geo.setAttribute('corner', new THREE.BufferAttribute(corner, 2))
  geo.setIndex(new THREE.BufferAttribute(index, 1))
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: null } }]),
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending, fog: true
  })
  mat.uniforms.map.value = map
  const mesh = new THREE.Mesh(geo, mat)
  mesh.frustumCulled = false
  mesh.renderOrder = 2
  scene.add(mesh)
  const vel = new Float32Array(n * 3), life = new Float32Array(n), max = new Float32Array(n), grav = new Float32Array(n)
  const s0 = new Float32Array(n), s1 = new Float32Array(n), a0 = new Float32Array(n), drag = new Float32Array(n), floor = new Float32Array(n)
  let next = 0
  const hide = i => { for (let v = 0; v < 4; v++) { pos[(i * 4 + v) * 3 + 1] = -1000; alpha[i * 4 + v] = 0 } }
  return {
    // o: { g, size: [от, до], alpha, drag, floor }
    emit(p, v, color, t, o = {}) {
      const i = next; next = (next + 1) % n
      P.set(p, i * 3); vel.set(v, i * 3); C.set(color, i * 3)
      for (let k = 0; k < 4; k++) col.set(color, (i * 4 + k) * 3)
      life[i] = max[i] = t; grav[i] = o.g ?? 9
      const sz = o.size || [0.05, 0.05]; s0[i] = sz[0]; s1[i] = sz[1]
      a0[i] = o.alpha ?? 1; drag[i] = o.drag ?? 0; floor[i] = o.floor ?? -1e9
    },
    update(dt) {
      for (let i = 0; i < n; i++) {
        if (life[i] <= 0) continue
        life[i] -= dt
        if (life[i] <= 0) { hide(i); continue }
        const k = Math.exp(-drag[i] * dt)
        vel[i * 3] *= k; vel[i * 3 + 1] = vel[i * 3 + 1] * k - grav[i] * dt; vel[i * 3 + 2] *= k
        for (let a = 0; a < 3; a++) P[i * 3 + a] += vel[i * 3 + a] * dt
        if (P[i * 3 + 1] < floor[i]) { P[i * 3 + 1] = floor[i]; vel[i * 3] *= 0.3; vel[i * 3 + 2] *= 0.3; vel[i * 3 + 1] = 0 }
        const f = 1 - life[i] / max[i]                     // 0 → 1 за жизнь
        const sz = s0[i] + (s1[i] - s0[i]) * Math.sqrt(f), al = a0[i] * Math.min(1, (1 - f) * 2.5)
        for (let v = 0; v < 4; v++) {
          const j = i * 4 + v
          pos[j * 3] = P[i * 3]; pos[j * 3 + 1] = P[i * 3 + 1]; pos[j * 3 + 2] = P[i * 3 + 2]
          size[j] = sz; alpha[j] = al
        }
      }
      geo.attributes.position.needsUpdate = true
      geo.attributes.size.needsUpdate = true
      geo.attributes.color.needsUpdate = true
      geo.attributes.alpha.needsUpdate = true
    }
  }
}

// Плоские пятна на поверхности по кругу из пула (дырки, кровь).
function decals(scene, n, mat, size) {
  const geo = new THREE.PlaneGeometry(size, size)
  const list = Array.from({ length: n }, () => { const m = new THREE.Mesh(geo, mat); m.visible = false; m.renderOrder = 1; scene.add(m); return m })
  let i = 0
  return {
    put(p, nrm, scale) {
      const m = list[i]; i = (i + 1) % n
      m.position.set(p[0] + nrm[0] * 0.006, p[1] + nrm[1] * 0.006, p[2] + nrm[2] * 0.006)
      m.lookAt(m.position.x + nrm[0], m.position.y + nrm[1], m.position.z + nrm[2])
      m.rotateZ(Math.random() * 6.28)
      m.scale.setScalar(scale)
      m.visible = true
    },
    clear() { list.forEach(m => { m.visible = false }) }
  }
}

export function makeFx(scene) {
  const holes = decals(scene, 140, new THREE.MeshStandardMaterial({ map: holeTex(), transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -4 }), 0.16)
  const splats = decals(scene, 60, new THREE.MeshStandardMaterial({ map: splatTex(), transparent: true, depthWrite: false, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -4 }), 0.9)

  const soft = softTex(), puff = puffTex()
  const sparks = particles(scene, 300, soft, THREE.AdditiveBlending)
  const smoke = particles(scene, 300, puff, THREE.NormalBlending)
  const bits = particles(scene, 400, soft, THREE.NormalBlending)

  // Трассеры врагов: тонкие линии, гаснут за 0.08 с.
  const tracers = Array.from({ length: 16 }, () => {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3))
    const l = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: '#ffd27a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))
    l.frustumCulled = false; l.visible = false; l.userData.t = 0
    scene.add(l)
    return l
  })
  let ti = 0

  // Вспышка у ствола врага.
  const star = starTex()
  const flashes = Array.from({ length: 8 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: star, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }))
    s.scale.setScalar(0.45); s.visible = false; s.userData.t = 0
    scene.add(s)
    return s
  })
  let fi = 0

  const rand = k => (Math.random() - 0.5) * k
  const DUST = { crate: [0.55, 0.42, 0.28], barrel: [0.3, 0.33, 0.36], metal: [0.35, 0.36, 0.38], ground: [0.5, 0.45, 0.36] }

  return {
    // Пуля в стену: дырка, искры, клуб пыли цвета материала и сколы.
    impact(p, n, kind) {
      holes.put(p, n, 0.7 + Math.random() * 0.5)
      const metal = kind === 'barrel' || kind === 'metal' || kind === 'railing'
      for (let i = 0; i < (metal ? 12 : 4); i++)
        sparks.emit(p, [n[0] * 3 + rand(5), n[1] * 3 + rand(5) + 1, n[2] * 3 + rand(5)], [1, 0.72, 0.35], rnd(0.08, 0.22), { size: [0.045, 0.02], g: 9, drag: 2 })
      const dc = DUST[kind] || [0.52, 0.5, 0.47]
      for (let i = 0; i < 4; i++)
        smoke.emit(p, [n[0] * rnd(0.6, 1.6) + rand(0.5), n[1] * rnd(0.6, 1.6) + rand(0.5) + 0.2, n[2] * rnd(0.6, 1.6) + rand(0.5)], dc, rnd(0.6, 1.1), { size: [0.08, rnd(0.4, 0.7)], alpha: 0.55, g: -0.15, drag: 3.5 })
      if (!metal) for (let i = 0; i < 6; i++)
        bits.emit(p, [n[0] * 2.5 + rand(3), n[1] * 2.5 + rand(3) + 1.2, n[2] * 2.5 + rand(3)], dc.map(v => v * 0.6), rnd(0.4, 0.7), { size: [0.022, 0.018], g: 12, drag: 0.5, floor: p[1] - 3 })
    },
    // Попадание в тело: облачко, капли; пятно — splat() по месту.
    blood(p, d) {
      for (let i = 0; i < 5; i++)
        smoke.emit(p, [d[0] * rnd(0.5, 1.5) + rand(0.8), rand(0.6) + 0.1, d[2] * rnd(0.5, 1.5) + rand(0.8)], [0.42, 0.03, 0.03], rnd(0.3, 0.55), { size: [0.08, rnd(0.35, 0.55)], alpha: 0.75, g: 0.6, drag: 5 })
      for (let i = 0; i < 16; i++)
        bits.emit(p, [d[0] * rnd(1, 3.5) + rand(2), rand(2) + 1, d[2] * rnd(1, 3.5) + rand(2)], [0.38 + Math.random() * 0.12, 0.015, 0.015], rnd(0.35, 0.7), { size: [rnd(0.025, 0.045), 0.02], g: 11, drag: 0.6, floor: p[1] - 2 })
    },
    splat(p, n, scale = 1) { splats.put(p, n, scale * (0.7 + Math.random() * 0.6)) },
    tracer(a, b) {
      const l = tracers[ti]; ti = (ti + 1) % tracers.length
      const arr = l.geometry.attributes.position.array
      arr.set(a, 0); arr.set(b, 3)
      l.geometry.attributes.position.needsUpdate = true
      l.visible = true; l.userData.t = 0.08
    },
    flash(p) {
      const s = flashes[fi]; fi = (fi + 1) % flashes.length
      s.position.set(...p); s.visible = true; s.userData.t = 0.05
      s.material.rotation = Math.random() * 6.28
    },
    update(dt) {
      sparks.update(dt); smoke.update(dt); bits.update(dt)
      for (const l of tracers) if (l.visible) { l.userData.t -= dt; l.material.opacity = l.userData.t / 0.08; if (l.userData.t <= 0) l.visible = false }
      for (const s of flashes) if (s.visible) { s.userData.t -= dt; if (s.userData.t <= 0) s.visible = false }
    },
    clear() { holes.clear(); splats.clear() }
  }
}
