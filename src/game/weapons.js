// Арсенал: стволы и нож, у каждого ствола свой магазин и запас. Модель в руках рисуется
// отдельной сценой поверх мира (не влезает в стены). Куда попала пуля, решает
// движок: арсенал только зовёт fire(def, spread) столько раз, сколько дробин.
import * as THREE from 'three'
import { sfxShot, sfxEmpty, sfxReload, sfxSwitch } from '../audio.js'

// spread — разброс в радианах от бедра, aim — в прицеле, bloom — сколько
// добавляет каждый выстрел (очередь разлетается), recoil — подброс камеры,
// kick — отдача модели (≥0.8 — сильная, ствол бьёт назад), price — цена в
// меню покупки (0 — есть всегда), fov — угол в прицеле (null — без приближения),
// slot — 1 основное, 2 пистолет, 3 нож: в слоте один ствол, купил — заменил.
// scope — оптика: в прицеле вместо модели чёрная рамка. melee — нож: без
// патронов, левая кнопка — взмах dmg, правая — удар stab.
export const WEAPONS = [
  { id: 'pistol', name: 'Пистолет', slot: 2, dmg: 28, pellets: 1, rate: 0.2, auto: false, mag: 12, reload: 1.15, spread: 0.014, aim: 0.003, bloom: 0.012, recoil: 0.022, kick: 0.55, flash: 0.2, range: 90, start: 48, max: 120, price: 0, fov: 60 },
  { id: 'revolver', name: 'Револьвер', slot: 2, dmg: 55, pellets: 1, rate: 0.45, auto: false, mag: 6, reload: 2.0, spread: 0.012, aim: 0.002, bloom: 0.03, recoil: 0.05, kick: 0.8, flash: 0.26, range: 100, start: 24, max: 48, price: 700, fov: 55 },
  { id: 'smg', name: 'ПП', slot: 1, dmg: 15, pellets: 1, rate: 0.07, auto: true, mag: 30, reload: 1.6, spread: 0.03, aim: 0.012, bloom: 0.004, recoil: 0.009, kick: 0.25, flash: 0.18, range: 70, start: 90, max: 210, price: 1250, fov: 55 },
  { id: 'shotgun', name: 'Дробовик', slot: 1, dmg: 14, pellets: 9, rate: 0.85, auto: false, mag: 6, reload: 2.1, spread: 0.075, aim: 0.055, bloom: 0, recoil: 0.075, kick: 1, flash: 0.32, range: 40, start: 12, max: 36, price: 1200, fov: 65 },
  { id: 'sawedoff', name: 'Обрез', slot: 1, dmg: 16, pellets: 10, rate: 0.3, auto: false, mag: 2, reload: 1.8, spread: 0.11, aim: 0.095, bloom: 0, recoil: 0.1, kick: 1, flash: 0.38, range: 25, start: 12, max: 30, price: 900, fov: 68 },
  { id: 'rifle', name: 'Автомат', slot: 1, dmg: 20, pellets: 1, rate: 0.095, auto: true, mag: 30, reload: 1.9, spread: 0.022, aim: 0.006, bloom: 0.006, recoil: 0.014, kick: 0.32, flash: 0.2, range: 120, start: 60, max: 240, price: 2700, fov: 50 },
  { id: 'bullpup', name: 'Буллпап', slot: 1, dmg: 22, pellets: 1, rate: 0.1, auto: true, mag: 30, reload: 2.1, spread: 0.02, aim: 0.003, bloom: 0.005, recoil: 0.012, kick: 0.3, flash: 0.2, range: 140, start: 60, max: 180, price: 3100, fov: 32 },
  { id: 'sniper', name: 'Снайперка', slot: 1, dmg: 170, pellets: 1, rate: 1.5, auto: false, mag: 5, reload: 3.0, spread: 0.1, aim: 0, bloom: 0, recoil: 0.09, kick: 1, flash: 0.34, range: 250, start: 15, max: 30, price: 4750, fov: 14, scope: true },
  { id: 'knife', name: 'Нож', slot: 3, melee: true, dmg: 50, stab: 95, pellets: 1, rate: 0.45, stabRate: 1.0, auto: true, mag: 0, reload: 0, spread: 0, aim: 0, bloom: 0, recoil: 0.006, kick: 0, range: 2, start: 0, max: 0, price: 0, fov: null }
]

// ——— модели в руках ———
// Стволы — из guns.glb (пак Quaternius), центр модели в нуле, дуло к −Z.
// hip — где ствол у бедра, eye — на каком расстоянии мушка от глаза в прицеле,
// hands — кисти в координатах ствола: [x, y, z, наклон вниз, поворот];
// eject — окно выброса гильз, shell — гильза: [радиус, длина, цвет] (null —
// гильза при выстреле не вылетает: револьвер, обрез).
const VIEW = {
  pistol: { hip: [0.15, -0.16, -0.4], eye: 0.5, hands: [[0, -0.065, 0.055, 0.7, 0.1]], eject: [0.02, 0.05, 0], shell: [0.0045, 0.016, '#b8913f'] },
  revolver: { hip: [0.15, -0.16, -0.4], eye: 0.56, hands: [[0, -0.07, 0.085, 0.7, 0.1]], eject: [0, 0, 0], shell: null },
  smg: { hip: [0.16, -0.17, -0.32], eye: 0.5, hands: [[0, -0.085, 0.03, 0.7, 0.15], [-0.005, -0.04, -0.17, 0.35, -0.35]], eject: [0.03, 0.08, -0.05], shell: [0.0045, 0.016, '#b8913f'] },
  shotgun: { hip: [0.17, -0.19, -0.3], eye: 0.78, hands: [[0, -0.07, 0.15, 0.75, 0.15], [-0.005, -0.035, -0.2, 0.35, -0.35]], eject: [0.03, 0.05, 0.08], shell: [0.0095, 0.055, '#9e2a22'] },
  sawedoff: { hip: [0.17, -0.18, -0.32], eye: 0.62, hands: [[0, -0.06, 0.2, 0.75, 0.15], [-0.005, -0.035, -0.08, 0.35, -0.35]], eject: [0, 0, 0], shell: null },
  rifle: { hip: [0.17, -0.18, -0.26], eye: 0.55, hands: [[0, -0.085, 0.1, 0.7, 0.15], [-0.005, -0.03, -0.17, 0.35, -0.35]], eject: [0.03, 0.09, -0.02], shell: [0.005, 0.03, '#b8913f'] },
  bullpup: { hip: [0.17, -0.18, -0.3], eye: 0.78, hands: [[0, -0.09, 0.03, 0.7, 0.15], [-0.005, -0.04, -0.2, 0.35, -0.35]], eject: [0.03, 0.06, 0.15], shell: [0.005, 0.03, '#b8913f'] },
  sniper: { hip: [0.17, -0.19, -0.2], eye: 0.6, hands: [[0, -0.07, 0.22, 0.7, 0.15], [-0.005, -0.035, -0.12, 0.35, -0.35]], eject: [0.03, 0.07, 0.1], shell: [0.006, 0.045, '#b8913f'] },
  knife: { hip: [0.14, -0.15, -0.3], eye: 0, hands: [[0, 0, 0.055, 0.7, 0.1]], eject: [0, 0, 0], shell: null }
}
const M = {
  glove: new THREE.MeshStandardMaterial({ color: '#1f1c19', roughness: 0.9 }),
  sleeve: new THREE.MeshStandardMaterial({ color: '#3b4230', roughness: 0.95 })
}
function part(g, geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat)
  m.position.set(x, y, z)
  g.add(m)
  return m
}

// Рука: рукав и перчатка, от хвата назад и вниз к краю экрана.
function arm(g, x, y, z, rx, ry) {
  const a = new THREE.Group()
  part(a, new THREE.CylinderGeometry(0.032, 0.042, 0.42, 10).rotateX(Math.PI / 2), M.sleeve, 0, 0, 0.24)
  part(a, new THREE.BoxGeometry(0.06, 0.055, 0.1), M.glove, 0, 0, -0.01)
  a.position.set(x, y, z); a.rotation.set(rx, ry, 0)
  g.add(a)
}

// Верх модели перед глазом: выше этого ничего не торчит. Если мушка ниже
// коробки (дробовик, АК), линия прицела идёт по верху, иначе центр закрыт.
function topAhead(object, zEye) {
  let top = -Infinity
  const v = new THREE.Vector3()
  object.updateMatrixWorld(true)
  object.traverse(o => {
    if (!o.isMesh) return
    const pos = o.geometry.attributes.position
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld)
      if (v.z < zEye - 0.06 && v.y > top) top = v.y
    }
  })
  return top
}

// muzzle — дуло (там вспышка); aimY/aimZ — куда сдвинуть ствол, чтобы линия
// прицела (мушка или верх коробки) встала в центр экрана, мушка — в eye от глаза.
// Нож в пакете нет — собран из простых тел: клинок (профиль с подъёмом к
// острию), гарда, рукоять. Клинок к −Z, остриё чуть вверх и влево.
function knifeModel() {
  const v = VIEW.knife
  const g = new THREE.Group(), k = new THREE.Group()
  const sh = new THREE.Shape()
  sh.moveTo(0, -0.012); sh.lineTo(0.13, -0.012); sh.quadraticCurveTo(0.18, -0.008, 0.195, 0.014); sh.lineTo(0, 0.014); sh.closePath()
  const blade = new THREE.ExtrudeGeometry(sh, { depth: 0.003, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0012, bevelSegments: 1 })
  blade.translate(0, 0, -0.0015).rotateY(Math.PI / 2).translate(0, 0, -0.01)
  const steel = new THREE.MeshStandardMaterial({ color: '#c9ced4', metalness: 0.9, roughness: 0.32 })
  const dark = new THREE.MeshStandardMaterial({ color: '#2a2b2e', metalness: 0.7, roughness: 0.45 })
  const grip = new THREE.MeshStandardMaterial({ color: '#191919', roughness: 0.85 })
  part(k, blade, steel, 0, 0, 0)
  part(k, new THREE.BoxGeometry(0.014, 0.05, 0.012), dark, 0, 0.001, -0.004)
  part(k, new THREE.CylinderGeometry(0.012, 0.013, 0.105, 10).rotateX(Math.PI / 2), grip, 0, 0, 0.055)
  part(k, new THREE.BoxGeometry(0.02, 0.028, 0.012), dark, 0, 0, 0.112)
  k.rotation.set(0.25, 0.45, -0.1)
  for (const h of v.hands) arm(k, ...h)
  g.add(k)
  return { g, muzzle: new THREE.Vector3(0, 0, -0.2), aimY: 0, aimZ: -0.4, hip: new THREE.Vector3(...v.hip), eject: new THREE.Vector3() }
}

// Ствол с руками и своими анимациями (fps_*.glb): модель уже держат руки,
// наши руки-цилиндры не нужны. Ствол — самый крупный меш не на скелете; по
// нему в позе покоя — дуло (середина передних вершин), линия прицела, окно
// выброса. eye — где глаз вдоль ствола: от заднего торца (у приклада — минус,
// пистолет — плюс, глаз позади). play(клип, скорость); по окончании — покой.
const ANIM_VIEW = {
  rifle: { eye: -0.17, hip: [0.075, -0.095, 0.03] },
  smg: { eye: -0.12, hip: [0.08, -0.1, 0.03] },
  bullpup: { eye: 0.22, hip: [0.08, -0.05, 0.0] },              // SMG9 без приклада, с коллиматором
  shotgun: { eye: -0.2, hip: [0.08, -0.1, 0.03] },
  sawedoff: { eye: 0.05, hip: [0.08, -0.1, 0.0] },
  sniper: { eye: -0.25, hip: [0.08, -0.1, 0.03] },
  pistol: { eye: 0.38, hip: [0.08, -0.09, 0.0] },
  revolver: { eye: 0.38, hip: [0.08, -0.09, 0.0] },
  knife: { eye: 0.3, place: [0.06, -0.1, -0.52] }           // нож: середина клинка — справа внизу
}
function animatedModel(id, src) {
  const av = ANIM_VIEW[id]
  const g = new THREE.Group(), turn = new THREE.Group()
  turn.rotation.y = Math.PI                                  // дуло к −Z
  turn.add(src.scene); g.add(turn)
  src.scene.traverse(o => { if (o.isMesh) o.frustumCulled = false })
  const mixer = new THREE.AnimationMixer(src.scene), actions = {}
  for (const [k, c] of Object.entries(src.clips)) {
    const a = mixer.clipAction(c)
    if (k !== 'idle') { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true }
    actions[k] = a
  }
  let cur = actions.idle
  cur.play(); mixer.update(0); g.updateMatrixWorld(true)
  mixer.addEventListener('finished', e => { if (e.action === cur) { cur.stop(); cur = actions.idle; cur.reset().play() } })
  let gun = null, vol = 0
  src.scene.traverse(o => {
    if (!o.isMesh || o.isSkinnedMesh) return
    const b = new THREE.Box3().setFromObject(o), sz = b.getSize(new THREE.Vector3())
    if (sz.x * sz.y * sz.z > vol) { vol = sz.x * sz.y * sz.z; gun = o }
  })
  const box = new THREE.Box3().setFromObject(gun)
  // Дуло: середина вершин у переднего торца.
  const v = new THREE.Vector3(), front = new THREE.Vector3()
  let n = 0
  const pos = gun.geometry.attributes.position
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(gun.matrixWorld)
    if (v.z < box.min.z + 0.02) { front.add(v); n++ }
  }
  front.divideScalar(Math.max(1, n))
  const zEye = box.max.z + av.eye
  // Коллиматор: целимся через середину стекла, а не поверх корпуса.
  let lens = null
  src.scene.traverse(o => { if (o.isMesh && /lens/i.test(o.material?.name || '') && id !== 'sniper') lens = o })
  const aimY = lens ? new THREE.Box3().setFromObject(lens).getCenter(new THREE.Vector3()).y : topAhead(gun, zEye) + 0.004
  if (lens) {
    // Стекло — прозрачное с лёгким отливом, в середине — красная точка.
    lens.material = new THREE.MeshBasicMaterial({ color: '#9fd0ff', transparent: true, opacity: 0.12, depthWrite: false })
    const c = document.createElement('canvas'); c.width = c.height = 32
    const x = c.getContext('2d'), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16)
    gr.addColorStop(0, 'rgba(255,80,60,1)'); gr.addColorStop(0.25, 'rgba(255,40,30,0.9)'); gr.addColorStop(1, 'rgba(255,0,0,0)')
    x.fillStyle = gr; x.fillRect(0, 0, 32, 32)
    const dot = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true }))
    lens.geometry.computeBoundingBox()
    lens.geometry.boundingBox.getCenter(dot.position)
    const ws = lens.getWorldScale(new THREE.Vector3())
    dot.scale.setScalar(0.006 / ws.x)
    dot.renderOrder = 5
    lens.add(dot)
  }
  const cx = (box.min.x + box.max.x) / 2
  return {
    g, mixer, anim: true,
    muzzle: front,
    aimY, aimZ: -zEye, aimX: -cx,
    hip: av.place ? new THREE.Vector3(...av.place).sub(box.getCenter(new THREE.Vector3())) : new THREE.Vector3(av.hip[0] - cx, av.hip[1] - aimY, -zEye + av.hip[2]),
    eject: new THREE.Vector3(cx + 0.03, aimY - 0.05, Math.min(box.max.z - 0.1, front.z + (box.max.z - front.z) * 0.6)),
    play(name, speed = 1) {
      const a = actions[name]
      if (!a) return
      if (cur !== a) cur.stop()
      cur = a
      a.reset(); a.timeScale = speed; a.play()
    },
    duration: name => actions[name]?.getClip().duration || 0
  }
}

function gunModel(id, asset, fps) {
  if (fps?.[id]) return animatedModel(id, fps[id])
  if (id === 'knife') return knifeModel()
  const v = VIEW[id]
  const g = new THREE.Group()
  const mesh = asset.object.clone()
  mesh.position.set(0, 0, 0)
  g.add(mesh)
  const zEye = asset.sight.z + v.eye
  const aimY = Math.max(asset.sight.y, topAhead(mesh, zEye)) + 0.004
  for (const h of v.hands) arm(g, ...h)
  return { g, muzzle: asset.muzzle.clone(), aimY, aimZ: -v.eye - asset.sight.z, hip: new THREE.Vector3(...v.hip), eject: new THREE.Vector3(...v.eject) }
}

// Гильзы: вылетают вправо-вверх из окна выброса, кувыркаются и падают за край
// экрана. Живут в сцене оружия (рядом с камерой) — в мире их не видно.
function makeShells(scene) {
  const geos = {}, mats = {}
  const pool = Array.from({ length: 24 }, () => {
    const m = new THREE.Mesh(undefined, undefined)
    m.visible = false
    m.userData = { v: new THREE.Vector3(), spin: new THREE.Vector3(), life: 0 }
    scene.add(m)
    return m
  })
  let next = 0
  return {
    eject(at, [r, len, color]) {
      const key = r + ':' + len
      geos[key] ??= new THREE.CylinderGeometry(r, r, len, 10).rotateZ(Math.PI / 2)
      mats[color] ??= new THREE.MeshStandardMaterial({ color, metalness: color === '#9e2a22' ? 0.1 : 0.9, roughness: 0.35 })
      const m = pool[next]; next = (next + 1) % pool.length
      m.geometry = geos[key]; m.material = mats[color]
      m.position.copy(at)
      m.rotation.set(0, Math.random() * 0.5, 0)
      m.userData.v.set(0.9 + Math.random() * 0.5, 0.9 + Math.random() * 0.5, 0.15 + Math.random() * 0.2)
      m.userData.spin.set(Math.random() * 20 - 10, Math.random() * 6, 15 + Math.random() * 15)
      m.userData.life = 0.6
      m.visible = true
    },
    update(dt) {
      for (const m of pool) {
        if (!m.visible) continue
        const u = m.userData
        if ((u.life -= dt) <= 0) { m.visible = false; continue }
        u.v.y -= 6 * dt
        m.position.addScaledVector(u.v, dt)
        m.rotation.x += u.spin.x * dt; m.rotation.y += u.spin.y * dt; m.rotation.z += u.spin.z * dt
      }
    }
  }
}

// Звезда вспышки: светлая середина и лучи.
function flashTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d')
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  gr.addColorStop(0, 'rgba(255,255,230,1)'); gr.addColorStop(0.25, 'rgba(255,200,90,0.9)'); gr.addColorStop(1, 'rgba(255,120,20,0)')
  g.fillStyle = gr
  g.translate(64, 64)
  for (let i = 0; i < 7; i++) { g.rotate(Math.PI * 2 / 7); g.beginPath(); g.moveTo(-7, 0); g.lineTo(0, -62 + Math.random() * 20); g.lineTo(7, 0); g.fill() }
  g.beginPath(); g.arc(0, 0, 22, 0, 7); g.fill()
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}

export function makeArsenal(viewScene, guns, fps = {}) {
  const holder = new THREE.Group()
  viewScene.add(holder)
  const shells = makeShells(viewScene)
  const ejectAt = w => w.model.g.localToWorld(w.model.eject.clone())
  const flashMat = new THREE.MeshBasicMaterial({ map: flashTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
  const slots = WEAPONS.map(def => {
    const model = gunModel(def.id, guns[def.id], fps)
    model.g.visible = false
    const flash = new THREE.Mesh(new THREE.PlaneGeometry(def.flash || 0.2, def.flash || 0.2), flashMat)
    flash.position.copy(model.muzzle); flash.position.z -= 0.03
    flash.visible = false
    model.g.add(flash)
    holder.add(model.g)
    return { def, model, flash, mag: def.mag, reserve: def.start, owned: def.price === 0 }
  })

  const s = {
    cur: 0, next: -1,
    cooldown: 0, reloadT: 0, switchT: 0, raise: 1,
    bloom: 0, kick: 0, flashT: 0, released: true,
    bobT: 0, sway: new THREE.Vector2(), aimK: 0, pumped: true, autoReload: 0,
    swingDur: 1, stab: false, swingSide: 1
  }
  slots[0].model.g.visible = true

  const slot = () => slots[s.cur]

  // Клавиши 1–3: основное, пистолет, нож.
  function selectSlot(n) {
    const i = slots.findIndex(w => w.owned && w.def.slot === n)
    if (i >= 0) select(i)
  }
  function select(i) {
    if (i < 0 || i >= slots.length || i === s.cur || s.next >= 0 || !slots[i].owned) return
    s.next = i; s.switchT = 0.22; s.reloadT = 0
    if (slot().model.anim) slot().model.play('idle')          // перезарядка прервана
    sfxSwitch()
  }
  function reload() {
    const w = slot()
    if (w.def.melee || s.reloadT > 0 || s.next >= 0 || w.mag >= w.def.mag || w.reserve <= 0) return
    s.reloadT = w.def.reload
    if (w.model.anim) { const n = w.mag === 0 && w.model.duration('reloadEmpty') ? 'reloadEmpty' : 'reload'; w.model.play(n, w.model.duration(n) / w.def.reload) }
    sfxReload(w.def.reload)
  }
  // Куплен ствол: полный магазин и запас, сразу в руки. Прежний ствол того
  // же слота выбрасывается.
  function give(id) {
    const i = slots.findIndex(x => x.def.id === id), w = slots[i]
    for (const o of slots) if (o !== w && o.def.slot === w.def.slot) o.owned = false
    w.owned = true; w.mag = w.def.mag; w.reserve = w.def.start
    select(i)
  }
  // Подобрал ствол с земли (кампания): со своими патронами. Если в слоте
  // уже был другой — вернёт его { id, mag, reserve }, движок бросит его на пол.
  function take(id, mag, reserve) {
    const i = slots.findIndex(x => x.def.id === id), w = slots[i]
    const old = slots.find(o => o !== w && o.owned && o.def.slot === w.def.slot)
    const dropped = old && { id: old.def.id, mag: old.mag, reserve: old.reserve }
    if (old) old.owned = false
    w.owned = true; w.mag = Math.min(w.def.mag, mag); w.reserve = Math.min(w.def.max, reserve)
    if (old && s.cur === slots.indexOf(old)) { s.cur = i; old.model.g.visible = false; w.model.g.visible = true; s.raise = 0; s.reloadT = 0 }
    else select(i)
    return dropped
  }
  // Патроны к своему стволу id (n штук, не больше запаса). Вернёт, сколько взял.
  function addAmmo(id, n) {
    const w = slots.find(x => x.def.id === id)
    if (!w?.owned || w.def.melee) return 0
    const k = Math.max(0, Math.min(n, w.def.max - w.reserve))
    w.reserve += k
    return k
  }
  // Патроны: запас всех своих стволов до полного.
  function refill() { for (const w of slots) if (w.owned) w.reserve = w.def.max }
  // Следующий/предыдущий свой ствол (колесо мыши).
  function cycle(dir) {
    for (let k = 1; k <= slots.length; k++) {
      const i = (s.cur + dir * k + slots.length * 2) % slots.length
      if (slots[i].owned) return select(i)
    }
  }

  // ctx: { trigger, aiming, moveK (0..1 скорость), air, fire(def, spread, i), kick(pitch, yaw) }
  function update(dt, ctx) {
    const w = slot()
    s.cooldown = Math.max(0, s.cooldown - dt)
    s.flashT -= dt
    s.kick = Math.max(0, s.kick - dt * 6 * (1 + s.kick * 4))
    s.bloom = Math.max(0, s.bloom - dt * (ctx.trigger ? 0.04 : 0.12))

    // Смена ствола: опустить старый, поднять новый.
    if (s.next >= 0) {
      s.switchT -= dt
      s.raise = Math.max(0, s.switchT / 0.22)
      if (s.switchT <= 0) {
        w.model.g.visible = false
        s.cur = s.next; s.next = -1
        slot().model.g.visible = true
        s.raise = 0; s.cooldown = 0.25
      }
    } else s.raise = Math.min(1, s.raise + dt / 0.22)

    // Перезарядка: патроны появляются в конце.
    if (s.reloadT > 0) {
      s.reloadT -= dt
      if (s.reloadT <= 0) {
        const need = w.def.mag - w.mag, take = Math.min(need, w.reserve)
        w.mag += take; w.reserve -= take
        s.reloadT = 0
      }
    }

    if (s.autoReload > 0 && (s.autoReload -= dt) <= 0) reload()
    if (!ctx.trigger) s.released = true
    const ready = s.next < 0 && s.reloadT <= 0 && s.cooldown <= 0 && s.raise >= 1
    // Нож: левая — быстрый взмах, правая — сильный удар. Попадание сразу.
    if (w.def.melee) {
      if (ready && (ctx.trigger || ctx.aiming)) {
        const stab = !ctx.trigger
        s.cooldown = s.swingDur = stab ? w.def.stabRate : w.def.rate
        s.stab = stab; s.swingSide = -s.swingSide || 1
        ctx.fire({ ...w.def, dmg: stab ? w.def.stab : w.def.dmg }, 0, 0)
        if (w.model.anim) { const n = stab ? 'stab' : s.swingSide > 0 ? 'slashA' : 'slashB'; w.model.play(n, w.model.duration(n) / s.swingDur) }
        ctx.kick(w.def.recoil, 0)
        sfxShot('knife')
      }
    } else if (ctx.trigger && ready && (w.def.auto || s.released)) {
      if (w.mag <= 0) {
        if (s.released) sfxEmpty()
        s.released = false
        if (w.reserve > 0) reload()
      } else {
        s.released = false
        w.mag--
        s.cooldown = w.def.rate
        // Разброс: база (бедро или прицел) + очередь + бег + прыжок.
        const base = THREE.MathUtils.lerp(w.def.spread, w.def.aim, s.aimK)
        const spread = base + s.bloom + ctx.moveK * w.def.spread * 1.2 + (ctx.air ? 0.05 : 0)
        for (let i = 0; i < w.def.pellets; i++) ctx.fire(w.def, spread, i)
        s.bloom = Math.min(0.06, s.bloom + w.def.bloom)
        s.kick = Math.min(1, s.kick + w.def.kick)
        s.flashT = 0.05
        w.flash.rotation.z = Math.random() * Math.PI
        const k = 1 - s.aimK * 0.4
        ctx.kick(w.def.recoil * k, (Math.random() - 0.5) * w.def.recoil * 0.6 * k)
        sfxShot(w.def.id)
        if (w.model.anim) w.model.play('fire', Math.max(1, w.model.duration('fire') / w.def.rate))
        if (w.def.id === 'shotgun') s.pumped = false
        else if (VIEW[w.def.id].shell) shells.eject(ejectAt(w), VIEW[w.def.id].shell)
        if (w.mag === 0 && w.reserve > 0) s.autoReload = 0.25
      }
    }

    // ——— поза модели ———
    s.aimK += ((ctx.aiming && !w.def.melee && s.reloadT <= 0 && s.next < 0 ? 1 : 0) - s.aimK) * Math.min(1, dt * 12)
    s.bobT += dt * (ctx.moveK > 0.05 && !ctx.air ? 6 + ctx.moveK * 5 : 0)
    const bobA = ctx.moveK * (1 - s.aimK * 0.85)
    s.sway.x += (-ctx.look.x * 0.0006 - s.sway.x) * Math.min(1, dt * 8)
    s.sway.y += (ctx.look.y * 0.0006 - s.sway.y) * Math.min(1, dt * 8)
    s.sway.clampScalar(-0.06, 0.06)

    const m = w.model
    const hip = m.hip.clone()
    const aim = new THREE.Vector3(m.aimX || 0, -m.aimY, m.aimZ)
    const p = hip.lerp(aim, s.aimK)
    p.x += Math.sin(s.bobT) * 0.012 * bobA + s.sway.x * (1 - s.aimK * 0.7)
    p.y += -Math.abs(Math.cos(s.bobT)) * 0.012 * bobA + s.sway.y * (1 - s.aimK * 0.7) - (1 - s.raise) * 0.3
    const heavy = w.def.kick >= 0.8
    p.z += s.kick * (heavy ? 0.09 : 0.045)
    let rx = s.kick * (heavy ? 0.35 : 0.12), rz = 0, ry = 0
    // Нож: взмах слева направо (и обратно), удар — выпад вперёд.
    if (w.def.melee && s.cooldown > 0 && !m.anim) {
      const u = Math.min(1, (1 - s.cooldown / s.swingDur) * 1.6), e = Math.sin(Math.PI * u)
      if (s.stab) { p.z -= e * 0.28; p.x -= e * 0.1; p.y += e * 0.03; rx -= e * 0.3 }
      else { const a = (u - 0.5) * 2 * s.swingSide; p.x += -a * 0.18 - e * 0.08; p.y += e * 0.04; ry += a * 0.8; rz -= a * 0.5; rx -= e * 0.25 }
    }
    // Перезарядка: ствол уходит вниз и набок, к концу возвращается.
    if (s.reloadT > 0 && !m.anim) {
      const t = 1 - s.reloadT / w.def.reload, k = Math.sin(Math.PI * Math.min(1, t * 1.1))
      p.y -= k * 0.12; rx -= k * 0.5; rz = k * 0.6
    }
    // Дробовик: после выстрела ствол вздёргивается и возвращается — передёрнули
    // цевьё; на середине движения вылетает стреляная гильза.
    if (w.def.id === 'shotgun' && s.cooldown > 0) {
      const t = 1 - s.cooldown / w.def.rate
      if (t > 0.5 && !s.pumped) { s.pumped = true; shells.eject(ejectAt(w), VIEW.shotgun.shell) }
      const k = m.anim ? 0 : Math.max(0, Math.sin(Math.PI * THREE.MathUtils.clamp((t - 0.3) / 0.45, 0, 1)))
      rx += k * 0.12; p.z += k * 0.03; rz -= k * 0.08
    }
    if (m.anim) m.mixer.update(dt)
    holder.position.copy(p)
    holder.rotation.set(rx + s.sway.y * 2, ry - s.sway.x * 2, rz)
    w.flash.visible = s.flashT > 0
    // Оптика: в прицеле модель прячем — вместо неё рамка прицела (App.vue).
    holder.visible = !(w.def.scope && s.aimK > 0.85)
    holder.updateMatrixWorld(true)
    shells.update(dt)
  }

  return {
    slots, update, select, selectSlot, reload, give, take, addAmmo, refill, cycle,
    get cur() { return s.cur },
    get state() { return s },
    get reloading() { return s.reloadT > 0 },
    // Вспышка у дула для света в мире.
    get flashing() { return s.flashT > 0 },
    get aimK() { return s.aimK },
    // Смотрим в оптику (рамка прицела вместо модели).
    get scoped() { return !!slot().def.scope && s.aimK > 0.85 },
    // После смерти — снова только пистолет и нож. loadout — список id для
    // начала уровня кампании (нож есть всегда); в руки — лучший из них.
    // Снимок стволов и патронов (контрольная точка кампании) и возврат к нему.
    save() { return { cur: s.cur, slots: slots.map(w => ({ owned: w.owned, mag: w.mag, reserve: w.reserve })) } },
    load(snap) {
      slots.forEach((w, i) => { Object.assign(w, snap.slots[i]); w.model.g.visible = false })
      Object.assign(s, { cur: snap.cur, next: -1, cooldown: 0, reloadT: 0, raise: 0, bloom: 0, kick: 0, autoReload: 0, aimK: 0 })
      slots[s.cur].model.g.visible = true
    },
    reset(loadout = null) {
      slots.forEach(w => { w.mag = w.def.mag; w.reserve = w.def.start; w.owned = loadout ? w.def.melee || loadout.includes(w.def.id) : w.def.price === 0; w.model.g.visible = false })
      const first = [1, 2, 3].map(n => slots.findIndex(w => w.owned && w.def.slot === n)).find(i => i >= 0)
      Object.assign(s, { cur: first, next: -1, cooldown: 0, reloadT: 0, raise: 0, bloom: 0, kick: 0, autoReload: 0, aimK: 0 })
      slots[first].model.g.visible = true
    }
  }
}
