// Сцена из данных карты (maps/builder.js): коробки склеены по материалам
// (один меш на материал — мало вызовов отрисовки), UV из мировых координат,
// бочки, светильники. Закрытые карты — лампы (пул источников переезжает к
// ближайшим), открытые — небо и солнце с тенями, которые идут за игроком.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { makeWorld } from './world.js'
import { MATERIALS, material, barrelMaterial } from './textures.js'
import { makeSky } from './sky.js'
import { dressBoxes } from './dress.js'

const LIGHTS = 16
// Заполняющий свет поверх того, что задано в карте: без него тени в углах
// уходили в черноту и было плохо видно.
const AMBIENT = { indoor: 2.0, outdoor: 1.35 }

// Коробка с UV по миру: грани вдоль осей, текстура повторяется каждые scale м.
// Для стен v считается от низа стены (vy) — полоса цоколя всегда у пола.
// grow — на сколько вытянуть грани наружу: [[−x, +x], [−y, +y], [−z, +z]].
function boxGeometry(box, scale, grow) {
  const min = box.min.map((v, k) => v - grow[k][0]), max = box.max.map((v, k) => v + grow[k][1])
  const sx = max[0] - min[0], sy = max[1] - min[1], sz = max[2] - min[2]
  const geo = new THREE.BoxGeometry(sx, sy, sz)
  const cx = (min[0] + max[0]) / 2, cy = (min[1] + max[1]) / 2, cz = (min[2] + max[2]) / 2
  geo.translate(cx, cy, cz)
  if (scale !== 'box') {
    const pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv
    const vy = box.vy ?? box.min[1]
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
      const ax = Math.abs(nor.getX(i)), ay = Math.abs(nor.getY(i))
      if (ay > 0.5) uv.setXY(i, x / scale, -z / scale)
      else if (ax > 0.5) uv.setXY(i, z * Math.sign(nor.getX(i)) / scale, (y - vy) / scale)
      else uv.setXY(i, -x * Math.sign(nor.getZ(i)) / scale, (y - vy) / scale)
    }
  }
  return geo
}

// Грани двух коробок в одной плоскости и смотрят в одну сторону (площадка
// вровень с асфальтом, ящик на плите) — видеокарта не может решить, какая
// ближе, и текстура мерцает. Меньшую по площади грань выдвигаем на 1 см.
const NUDGE = 0.01
function zFightGrow(boxes) {
  const grow = boxes.map(() => [[0, 0], [0, 0], [0, 0]])
  const order = boxes.map((b, i) => i).sort((i, j) => boxes[i].min[0] - boxes[j].min[0])
  for (let oi = 0; oi < order.length; oi++) {
    const a = boxes[order[oi]]
    for (let oj = oi + 1; oj < order.length; oj++) {
      const b = boxes[order[oj]]
      if (b.min[0] > a.max[0] + 0.01) break
      for (let ax = 0; ax < 3; ax++) {
        const o1 = (ax + 1) % 3, o2 = (ax + 2) % 3
        const ov = k => Math.min(a.max[k], b.max[k]) - Math.max(a.min[k], b.min[k])
        if (ov(o1) < 0.01 || ov(o2) < 0.01) continue
        const area = q => (q.max[o1] - q.min[o1]) * (q.max[o2] - q.min[o2])
        const si = area(a) <= area(b) ? order[oi] : order[oj]
        if (Math.abs(a.min[ax] - b.min[ax]) < 0.004) grow[si][ax][0] = NUDGE
        if (Math.abs(a.max[ax] - b.max[ax]) < 0.004) grow[si][ax][1] = NUDGE
      }
    }
  }
  return grow
}

export function buildLevel(scene, data, env) {
  const world = makeWorld(data.bounds)
  for (const b of data.boxes) world.add(b)
  const group = new THREE.Group()
  scene.add(group)
  const outdoor = !!env.sky
  const disposables = []

  // ——— геометрия по материалам ———
  const visible = data.boxes.filter(b => b.mat)
  const grow = zFightGrow(visible)
  const byMat = {}
  // На открытых картах стены одного материала красим в разные оттенки по
  // кварталам 12 м — чтобы дома не были одинаковыми.
  const VARIANTS = { brick: ['brick', 'brickRed', 'brickPale'], plasterWarm: ['plasterWarm', 'plasterSand', 'plasterOchre'], plaster: ['plaster', 'plasterGrey', 'plasterBlue'] }
  const variant = b => {
    const v = outdoor && b.kind === 'wall' && VARIANTS[b.mat]
    if (!v) return b.mat
    const q = Math.floor((b.min[0] + b.max[0]) / 24) * 7 + Math.floor((b.min[2] + b.max[2]) / 24) * 13
    return v[((q % 3) + 3) % 3]
  }
  visible.forEach((b, i) => {
    const m = variant(b)
    ;(byMat[m] ??= []).push(boxGeometry(b, (MATERIALS[m] || MATERIALS.concrete).scale, grow[i]))
  })
  // Отделка стен (только вид): карнизы, окна, цоколь, плинтусы.
  const none = [[0, 0], [0, 0], [0, 0]]
  for (const t of dressBoxes(data.boxes, world)) (byMat[t.mat] ??= []).push(boxGeometry(t, (MATERIALS[t.mat] || MATERIALS.concrete).scale, none))
  for (const [key, geos] of Object.entries(byMat)) {
    const geo = mergeGeometries(geos)
    geos.forEach(g => g.dispose())
    const mesh = new THREE.Mesh(geo, material(key))
    mesh.castShadow = mesh.receiveShadow = outdoor
    group.add(mesh)
    disposables.push(geo)
  }
  if (data.barrels.length) {
    const geo = new THREE.CylinderGeometry(0.4, 0.4, 1.05, 20)
    const inst = new THREE.InstancedMesh(geo, barrelMaterial(), data.barrels.length)
    const m4 = new THREE.Matrix4()
    data.barrels.forEach((b, i) => inst.setMatrixAt(i, m4.makeTranslation(b.x, b.y + 0.525, b.z)))
    inst.castShadow = inst.receiveShadow = outdoor
    group.add(inst)
    disposables.push(geo)
  }
  if (data.water != null) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), new THREE.MeshStandardMaterial({ color: '#1d3a46', roughness: 0.15, metalness: 0.3 }))
    w.rotation.x = -Math.PI / 2; w.position.y = data.water
    w.receiveShadow = outdoor
    group.add(w)
  }

  // ——— светильники ———
  const lamps = data.lamps.map(l => ({ ...l, color: new THREE.Color(l.color) }))
  if (lamps.length) {
    const lampMat = new THREE.MeshStandardMaterial({ color: '#fff4dc', emissive: '#ffe8b8', emissiveIntensity: 3 })
    const frameMat = new THREE.MeshStandardMaterial({ color: '#222', roughness: 0.6, metalness: 0.6 })
    const lampGeo = new THREE.BoxGeometry(1.2, 0.06, 0.3), frameGeo = new THREE.BoxGeometry(1.35, 0.08, 0.42)
    const li = new THREE.InstancedMesh(lampGeo, lampMat, lamps.length), fi = new THREE.InstancedMesh(frameGeo, frameMat, lamps.length)
    const m4 = new THREE.Matrix4()
    lamps.forEach((l, i) => { li.setMatrixAt(i, m4.makeTranslation(l.x, l.y - 0.09, l.z)); fi.setMatrixAt(i, m4.makeTranslation(l.x, l.y - 0.04, l.z)) })
    group.add(li, fi)
    disposables.push(lampGeo, frameGeo)
  }
  // Пул источников: к ближайшим лампам. Дальние и так тонут в тумане.
  const pool = lamps.length ? Array.from({ length: Math.min(LIGHTS, lamps.length) }, () => {
    const L = new THREE.PointLight('#fff', outdoor ? 28 : 50, 24, 1.3)
    L.userData.lamp = null
    group.add(L)
    return L
  }) : []
  function updateLights(px, py, pz) {
    if (!pool.length) return
    const want = lamps.map(l => [l, (l.x - px) ** 2 + ((l.y - py) * 2) ** 2 + (l.z - pz) ** 2]).sort((a, b) => a[1] - b[1]).slice(0, pool.length).map(e => e[0])
    const free = pool.filter(L => !want.includes(L.userData.lamp))
    for (const l of want) {
      if (pool.some(L => L.userData.lamp === l)) continue
      const L = free.pop()
      L.userData.lamp = l
      L.position.set(l.x, l.y - 0.35, l.z)
      L.color.copy(l.color)
    }
  }
  function nearestLamp(px, py, pz) {
    let best = null, bd = Infinity
    for (const l of lamps) { const d = (l.x - px) ** 2 + ((l.y - py) * 2) ** 2 + (l.z - pz) ** 2; if (d < bd) { bd = d; best = l } }
    return best && { x: best.x, y: best.y - 0.35, z: best.z, color: best.color, dist: Math.sqrt(bd) }
  }

  // ——— небо, солнце, туман ———
  let sun = null, sky = null
  if (outdoor) {
    sky = makeSky(env.sky)
    const p = sky.preset
    group.add(sky.mesh)
    sun = new THREE.DirectionalLight(p.sunColor, env.sunI ?? p.sunI)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    const sc = sun.shadow.camera
    sc.left = sc.bottom = -40; sc.right = sc.top = 40; sc.near = 1; sc.far = 200
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03
    group.add(sun, sun.target)
    const hemi = env.hemi || p.hemi
    group.add(new THREE.HemisphereLight(hemi[0], hemi[1], hemi[2] * AMBIENT.outdoor))
    const fog = env.fog || p.fog
    scene.fog = new THREE.Fog(fog[0], fog[1], fog[2])
    scene.background = new THREE.Color(fog[0])
  } else {
    const hemi = env.hemi || ['#8a9bb0', '#2a2622', 0.6]
    group.add(new THREE.HemisphereLight(hemi[0], hemi[1], hemi[2] * AMBIENT.indoor))
    // Туман в помещениях — не ближе 30/130 м: враг видит игрока на 60 м
    // (снайпер дальше), значит и игрок должен видеть его, а не темноту.
    const fog = env.fog || ['#0b0e11', 18, 70]
    scene.fog = new THREE.Fog(fog[0], Math.max(30, fog[1]), Math.max(130, fog[2]))
    scene.background = new THREE.Color(fog[0])
  }
  // Тень солнца — квадрат 80 м вокруг игрока; шаг привязан к текселю, чтобы
  // края теней не дрожали при ходьбе.
  const snap = 80 / 2048
  function updateSun(px, py, pz) {
    if (!sun) return
    const x = Math.round(px / snap) * snap, z = Math.round(pz / snap) * snap
    sun.target.position.set(x, py, z)
    sun.position.set(x + sky.sunDir.x * 80, py + sky.sunDir.y * 80, z + sky.sunDir.z * 80)
    sky.mesh.position.set(px, py, pz)
  }

  return {
    world, group, outdoor, updateLights, nearestLamp, updateSun,
    exposure: env.exposure ?? sky?.preset.exposure ?? 1.15,
    dispose() {
      scene.remove(group)
      disposables.forEach(g => g.dispose())
      group.traverse(o => { if (o.isLight && o.shadow?.map) o.shadow.map.dispose() })
    }
  }
}
