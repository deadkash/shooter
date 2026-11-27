// Предметы на полу (кампания): стволы, патроны, аптечки, броня. Висят над
// полом и медленно крутятся. Что делать при подборе, решает движок: take(item)
// вернёт true — предмет исчезает. Здесь же — маркер выхода (столб света).
import * as THREE from 'three'

function label(draw) {
  const c = document.createElement('canvas'); c.width = c.height = 64
  draw(c.getContext('2d'))
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}
const TEX = {}
function tex(kind) {
  return TEX[kind] ??= label(g => {
    if (kind === 'health') {
      g.fillStyle = '#e9e6df'; g.fillRect(0, 0, 64, 64)
      g.fillStyle = '#c8241c'; g.fillRect(24, 10, 16, 44); g.fillRect(10, 24, 44, 16)
    } else if (kind === 'ammo') {
      g.fillStyle = '#3d4a2c'; g.fillRect(0, 0, 64, 64)
      g.fillStyle = '#e0b43c'; g.fillRect(0, 26, 64, 12)
      g.fillStyle = '#1a1a1a'; g.font = 'bold 11px sans-serif'; g.fillText('AMMO', 17, 36)
    } else {
      g.fillStyle = '#2c3e5c'; g.fillRect(0, 0, 64, 64)
      g.strokeStyle = '#7fb0ff'; g.lineWidth = 4; g.strokeRect(10, 10, 44, 44)
    }
  })
}
// Бронежилет: силуэт жилета (лямки, вырез горловины, проймы), выдавленный в
// толщину, с подсумками спереди.
let VEST = null
function vestMesh() {
  if (!VEST) {
    const sh = new THREE.Shape()
    sh.moveTo(-0.22, 0); sh.lineTo(0.22, 0); sh.lineTo(0.23, 0.3)
    sh.quadraticCurveTo(0.14, 0.33, 0.14, 0.44); sh.lineTo(0.13, 0.55); sh.lineTo(0.07, 0.55)
    sh.quadraticCurveTo(0.06, 0.4, 0, 0.39); sh.quadraticCurveTo(-0.06, 0.4, -0.07, 0.55)
    sh.lineTo(-0.13, 0.55); sh.lineTo(-0.14, 0.44); sh.quadraticCurveTo(-0.14, 0.33, -0.23, 0.3); sh.closePath()
    const body = new THREE.ExtrudeGeometry(sh, { depth: 0.09, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.015, bevelSegments: 2, curveSegments: 8 })
    body.translate(0, -0.27, -0.045)
    const cloth = new THREE.MeshStandardMaterial({ color: '#3d4a3a', roughness: 0.85, emissive: '#3d4a3a', emissiveIntensity: 0.35 })
    const pouch = new THREE.MeshStandardMaterial({ color: '#2c3529', roughness: 0.9, emissive: '#2c3529', emissiveIntensity: 0.3 })
    const strap = new THREE.MeshStandardMaterial({ color: '#1d221c', roughness: 0.7 })
    VEST = { body, cloth, pouch, strap, pg: new THREE.BoxGeometry(0.1, 0.11, 0.05), sg: new THREE.BoxGeometry(0.47, 0.035, 0.13) }
  }
  const g = new THREE.Group()
  g.add(new THREE.Mesh(VEST.body, VEST.cloth))
  for (const x of [-0.12, 0, 0.12]) { const m = new THREE.Mesh(VEST.pg, VEST.pouch); m.position.set(x, -0.17, 0.075); g.add(m) }
  const st = new THREE.Mesh(VEST.sg, VEST.strap); st.position.set(0, -0.03, 0); g.add(st)
  return g
}

function itemMesh(kind, guns) {
  if (kind === 'armor') return vestMesh()
  if (guns[kind]) {
    const o = guns[kind].object.clone()
    o.position.set(0, 0, 0)
    const g = new THREE.Group(); g.add(o)
    g.scale.setScalar(1.25)
    return g
  }
  const size = kind === 'health' ? [0.5, 0.3, 0.38] : kind === 'ammo' ? [0.44, 0.26, 0.3] : [0.5, 0.5, 0.18]
  const m = new THREE.MeshStandardMaterial({ map: tex(kind), roughness: 0.6, emissive: '#ffffff', emissiveMap: tex(kind), emissiveIntensity: 0.25 })
  return new THREE.Mesh(new THREE.BoxGeometry(...size), m)
}

// list — [{ kind, x, y, z, mag?, reserve? }]; guns — assets.guns (по id ствола).
export function makePickups(scene, guns, list) {
  const group = new THREE.Group()
  scene.add(group)
  const items = []
  function add(it) {
    const mesh = itemMesh(it.kind, guns)
    mesh.position.set(it.x, it.y + 0.55, it.z)
    mesh.rotation.y = Math.random() * 6
    group.add(mesh)
    const item = { ...it, mesh, alive: true, phase: Math.random() * 6 }
    items.push(item)
    return item
  }
  for (const it of list) add(it)

  // near — предмет, у которого стоит игрок (для подсказки «E — взять»).
  function update(dt, pos, take) {
    let near = null
    for (const it of items) {
      if (!it.alive) continue
      it.phase += dt
      it.mesh.rotation.y += dt * 1.2
      it.mesh.position.y = it.y + 0.55 + Math.sin(it.phase * 2) * 0.06
      const d = Math.hypot(it.x - pos.x, it.z - pos.z)
      if (d < 1.1 && Math.abs(it.y - pos.y) < 1.2) {
        near = it
        if (take(it, false)) remove(it)
      }
    }
    return near
  }
  function remove(it) { it.alive = false; group.remove(it.mesh) }
  // Контрольная точка: что лежало на полу; load — вернуть как было (выпавшее
  // позже убрать, подобранное позже положить обратно).
  const save = () => items.map(it => it.alive)
  function load(snap) {
    items.forEach((it, i) => {
      const want = i < snap.length && snap[i]
      if (it.alive && !want) remove(it)
      else if (!it.alive && want) { it.alive = true; group.add(it.mesh) }
    })
  }

  return { add, update, remove, save, load, items, dispose() { scene.remove(group) } }
}

// Выход: зелёный столб света над зоной и рамка на полу. open(false) — красный.
export function exitMarker(scene, exit) {
  const w = exit.max[0] - exit.min[0], d = exit.max[2] - exit.min[2]
  const mat = new THREE.MeshBasicMaterial({ color: '#4dff88', transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
  const col = new THREE.Mesh(new THREE.BoxGeometry(w, 3, d), mat)
  col.position.set((exit.min[0] + exit.max[0]) / 2, exit.min[1] + 1.5, (exit.min[2] + exit.max[2]) / 2)
  scene.add(col)
  let t = 0
  return {
    update(dt, open) {
      t += dt
      mat.color.set(open ? '#4dff88' : '#ff5a4d')
      mat.opacity = 0.12 + Math.sin(t * 3) * 0.05
    },
    center: col.position,
    dispose() { scene.remove(col) }
  }
}
