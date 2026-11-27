// Оружие в руках — только вид: модели, анимации, отдача, гильзы, звук.
// Магазины, темп и разброс — в gun.js (makeGuns), их считает бой; арсенал
// привязывается к стволам бойца (bind) и показывает их состояние и события.
// Модель рисуется отдельной сценой поверх мира (не влезает в стены).
import * as THREE from 'three'
import { sfxShot, sfxEmpty, sfxReload, sfxSwitch } from '../audio.js'

export { WEAPONS } from './gun.js'
import { WEAPONS } from './gun.js'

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
  const views = WEAPONS.map(def => {
    const model = gunModel(def.id, guns[def.id], fps)
    model.g.visible = false
    const flash = new THREE.Mesh(new THREE.PlaneGeometry(def.flash || 0.2, def.flash || 0.2), flashMat)
    flash.position.copy(model.muzzle); flash.position.z -= 0.03
    flash.visible = false
    model.g.add(flash)
    holder.add(model.g)
    return { def, model, flash }
  })
  // Вид: отдача модели, вспышка, покачивание; shown — какой ствол на экране.
  const v = { kick: 0, flashT: 0, bobT: 0, sway: new THREE.Vector2(), pumped: true, shown: -1 }
  let G = null                         // стволы бойца (gun.js)
  let kickCam = () => {}               // подброс камеры от выстрела

  // События стволов → анимация и звук.
  function on(ev, w) {
    const m = views[G.slots.indexOf(w)]?.model, s = G.s, d = w.def
    if (ev === 'switch') { if (m?.anim) m.play('idle'); sfxSwitch() }
    else if (ev === 'reload') {
      if (m.anim) { const n = w.mag === 0 && m.duration('reloadEmpty') ? 'reloadEmpty' : 'reload'; m.play(n, m.duration(n) / d.reload) }
      sfxReload(d.reload)
    } else if (ev === 'empty') sfxEmpty()
    else if (ev === 'swing') {
      if (m.anim) { const n = s.stab ? 'stab' : s.swingSide > 0 ? 'slashA' : 'slashB'; m.play(n, m.duration(n) / s.swingDur) }
      kickCam(d.recoil, 0)
      sfxShot('knife')
    } else if (ev === 'fire') {
      v.kick = Math.min(1, v.kick + d.kick)
      v.flashT = 0.05
      views[G.cur].flash.rotation.z = Math.random() * Math.PI
      const k = 1 - s.aimK * 0.4
      kickCam(d.recoil * k, (Math.random() - 0.5) * d.recoil * 0.6 * k)
      sfxShot(d.id)
      if (m.anim) m.play('fire', Math.max(1, m.duration('fire') / d.rate))
      if (d.id === 'shotgun') v.pumped = false
      else if (VIEW[d.id].shell) shells.eject(ejectAt(views[G.cur]), VIEW[d.id].shell)
    }
  }

  // Показать стволы бойца guns (makeGuns); kick(pitch, yaw) — отдача камеры.
  function bind(g, kick) {
    G = g; kickCam = kick || (() => {})
    g.on = on
    show(true)
  }
  // На экране — текущий ствол; сменился (купил, подобрал, смерть) — с idle.
  function show(force) {
    if (!force && v.shown === G.cur) return
    for (const w of views) w.model.g.visible = false
    const w = views[G.cur]
    w.model.g.visible = true
    if (w.model.anim) w.model.play('idle')
    v.shown = G.cur
    v.kick = 0
  }

  // ctx: { moveK (0..1 скорость), air, look }
  function update(dt, ctx) {
    if (!G) return
    show(false)
    const s = G.s, w = views[G.cur], def = w.def, m = w.model
    v.flashT -= dt
    v.kick = Math.max(0, v.kick - dt * 6 * (1 + v.kick * 4))
    v.bobT += dt * (ctx.moveK > 0.05 && !ctx.air ? 6 + ctx.moveK * 5 : 0)
    const bobA = ctx.moveK * (1 - s.aimK * 0.85)
    v.sway.x += (-ctx.look.x * 0.0006 - v.sway.x) * Math.min(1, dt * 8)
    v.sway.y += (ctx.look.y * 0.0006 - v.sway.y) * Math.min(1, dt * 8)
    v.sway.clampScalar(-0.06, 0.06)

    const hip = m.hip.clone()
    const aim = new THREE.Vector3(m.aimX || 0, -m.aimY, m.aimZ)
    const p = hip.lerp(aim, s.aimK)
    p.x += Math.sin(v.bobT) * 0.012 * bobA + v.sway.x * (1 - s.aimK * 0.7)
    p.y += -Math.abs(Math.cos(v.bobT)) * 0.012 * bobA + v.sway.y * (1 - s.aimK * 0.7) - (1 - s.raise) * 0.3
    const heavy = def.kick >= 0.8
    p.z += v.kick * (heavy ? 0.09 : 0.045)
    let rx = v.kick * (heavy ? 0.35 : 0.12), rz = 0, ry = 0
    // Нож: взмах слева направо (и обратно), удар — выпад вперёд.
    if (def.melee && s.cooldown > 0 && !m.anim) {
      const u = Math.min(1, (1 - s.cooldown / s.swingDur) * 1.6), e = Math.sin(Math.PI * u)
      if (s.stab) { p.z -= e * 0.28; p.x -= e * 0.1; p.y += e * 0.03; rx -= e * 0.3 }
      else { const a = (u - 0.5) * 2 * s.swingSide; p.x += -a * 0.18 - e * 0.08; p.y += e * 0.04; ry += a * 0.8; rz -= a * 0.5; rx -= e * 0.25 }
    }
    // Перезарядка: ствол уходит вниз и набок, к концу возвращается.
    if (s.reloadT > 0 && !m.anim) {
      const t = 1 - s.reloadT / def.reload, k = Math.sin(Math.PI * Math.min(1, t * 1.1))
      p.y -= k * 0.12; rx -= k * 0.5; rz = k * 0.6
    }
    // Дробовик: после выстрела ствол вздёргивается и возвращается — передёрнули
    // цевьё; на середине движения вылетает стреляная гильза.
    if (def.id === 'shotgun' && s.cooldown > 0) {
      const t = 1 - s.cooldown / def.rate
      if (t > 0.5 && !v.pumped) { v.pumped = true; shells.eject(ejectAt(w), VIEW.shotgun.shell) }
      const k = m.anim ? 0 : Math.max(0, Math.sin(Math.PI * THREE.MathUtils.clamp((t - 0.3) / 0.45, 0, 1)))
      rx += k * 0.12; p.z += k * 0.03; rz -= k * 0.08
    }
    if (m.anim) m.mixer.update(dt)
    holder.position.copy(p)
    holder.rotation.set(rx + v.sway.y * 2, ry - v.sway.x * 2, rz)
    w.flash.visible = v.flashT > 0
    // Оптика: в прицеле модель прячем — вместо неё рамка прицела (App.vue).
    holder.visible = !(def.scope && s.aimK > 0.85)
    holder.updateMatrixWorld(true)
    shells.update(dt)
  }

  return {
    bind, update,
    // Вспышка у дула для света в мире.
    get flashing() { return v.flashT > 0 },
    // Смотрим в оптику (рамка прицела вместо модели).
    get scoped() { return !!G && !!G.def.scope && G.s.aimK > 0.85 }
  }
}
