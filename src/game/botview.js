// Вид бойцов (модель и анимации с Mixamo): смотрит на состояние ботов из
// bots.js и на их события ('spawn', 'hurt', 'die'). Только в браузере.
import * as THREE from 'three'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { BOT_GUNS, ONE_HAND, SPEED } from './bots.js'

const BONE = n => 'mixamorig' + n
// Оттенок формы команды.
const TINT = { a: new THREE.Color(0.72, 0.85, 1.15), b: new THREE.Color(1.15, 0.82, 0.68) }
const PISTOL_CLIP = { idle: 'pIdle', aim: 'pIdle', fire: 'pFire', walk: 'pWalk', run: 'pRun', strafeL: 'pStrafeL', strafeR: 'pStrafeR' }

// Как держать ствол: в позе прицеливания он идёт от правой ладони к левой;
// пистолет — продолжает предплечье (ствол по линии руки).
function gunInHand(template, clips, grip, oneHand) {
  const mixer = new THREE.AnimationMixer(template)
  mixer.clipAction(oneHand ? clips.pIdle : clips.aim).play()
  mixer.update(0)
  template.updateMatrixWorld(true)
  const at = n => template.getObjectByName(BONE(n)).getWorldPosition(new THREE.Vector3())
  const palmR = at('RightHand').lerp(at('RightHandMiddle1'), 0.6)
  const palmL = at('LeftHand').lerp(at('LeftHandMiddle1'), 0.6)
  const fwd = oneHand ? at('RightHand').sub(at('RightForeArm')).normalize() : palmL.clone().sub(palmR).normalize()
  const z = fwd.clone().negate()
  const y = new THREE.Vector3(0, 1, 0).addScaledVector(fwd, -fwd.y).normalize()
  const x = new THREE.Vector3().crossVectors(y, z)
  const world = new THREE.Matrix4().makeBasis(x, y, z)
  world.setPosition(palmR.clone().sub(new THREE.Vector3(...grip).applyMatrix4(world)))
  const local = template.getObjectByName(BONE('RightHand')).matrixWorld.clone().invert().multiply(world)
  mixer.stopAllAction(); mixer.uncacheRoot(template)
  return local
}

// Синяя стрелка над своими — видна сквозь стены.
function allyMarker() {
  const c = document.createElement('canvas'); c.width = c.height = 64
  const g = c.getContext('2d')
  g.fillStyle = '#5fa8ff'; g.strokeStyle = '#0b1a33'; g.lineWidth = 4
  g.beginPath(); g.moveTo(12, 18); g.lineTo(52, 18); g.lineTo(32, 46); g.closePath(); g.stroke(); g.fill()
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true }))
  s.scale.setScalar(0.35); s.renderOrder = 10
  return s
}

// units — бойцы с видом (боты); allyTeam — над кем стрелка; focus() — где
// смотрящий (дальних часовых без тревоги не анимируем).
export function makeBotView(scene, assets, units, allyTeam) {
  const { enemy: template, clips } = assets
  const pistolAnims = !!clips.pIdle
  const holds = {}
  for (const [k, g] of Object.entries(BOT_GUNS)) holds[k] = gunInHand(template, clips, g.grip, pistolAnims && ONE_HAND[k])

  const views = new Map()
  for (const u of units) {
    const root = cloneSkinned(template)
    const mats = []
    root.traverse(o => {
      if (!o.isMesh) return
      o.frustumCulled = false
      o.castShadow = true
      o.material = o.material.clone()
      o.material.roughness = 0.65
      o.material.color.multiply(TINT[u.team])
      o.material.userData.base = o.material.color.clone()
      mats.push(o.material)
    })
    const hand = root.getObjectByName(BONE('RightHand'))
    const guns = {}
    for (const [k, g] of Object.entries(BOT_GUNS)) {
      const asset = assets.guns[g.model]
      const obj = asset.object.clone()
      obj.matrixAutoUpdate = false
      obj.matrix.copy(holds[k])
      obj.traverse(o => { if (o.isMesh) o.castShadow = true })
      const muzzle = new THREE.Object3D(); muzzle.position.copy(asset.muzzle); obj.add(muzzle)
      obj.visible = false
      hand.add(obj)
      guns[k] = { obj, muzzle }
    }
    if (u.team === allyTeam) { const m = allyMarker(); m.position.set(0, 2.15, 0); root.add(m) }
    root.visible = false
    scene.add(root)
    const mixer = new THREE.AnimationMixer(root)
    const actions = {}
    for (const [n, clip] of Object.entries(clips)) {
      const a = mixer.clipAction(clip)
      if (n.startsWith('death') || n === 'hit') { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true }
      actions[n] = a
    }
    views.set(u, { root, mixer, actions, mats, guns, clip: null, animSp: 0, flash: 0, deadT: 0, hitT: 0 })
  }

  // name — общее имя (idle, walk…); с пистолетом играет свой клип.
  const real = (u, name) => pistolAnims && ONE_HAND[u.gun] ? PISTOL_CLIP[name] || name : name
  function play(u, v, name, fade = 0.25) {
    if (v.clip === name) return v.actions[real(u, name)]
    const next = v.actions[real(u, name)], prev = v.clip && v.actions[real(u, v.clip)]
    // С пистолетом aim, fire и idle — один и тот же клип: не гасить его же
    // (иначе вес уходит в ноль и на полсекунды видна Т-поза).
    if (next === prev) { v.clip = name; return next }
    next.reset().setEffectiveWeight(1).fadeIn(fade).play()
    if (prev) prev.fadeOut(fade)
    v.clip = name
    return next
  }

  // События бойца из расчёта.
  function on(ev, u, data) {
    const v = views.get(u)
    if (!v) return
    if (ev === 'spawn') {
      for (const [k, g] of Object.entries(v.guns)) g.obj.visible = k === u.gun
      v.mixer.stopAllAction(); v.clip = null; v.animSp = 0; v.deadT = 0; v.hitT = 0
      play(u, v, 'idle', 0)
      v.mixer.update(0)                        // поза сразу — дальний часовой может не обновляться
      v.root.visible = true
      v.root.position.copy(u.pos)
      v.root.rotation.set(0, u.yaw, 0)
      v.root.updateMatrixWorld(true)
    } else if (ev === 'hurt') {
      v.flash = 0.08
      if (data?.flinch) {
        v.hitT = 0.4
        v.actions.hit.timeScale = 1.6
        if (v.clip === 'hit') v.actions.hit.reset().play(); else play(u, v, 'hit', 0.08)
      }
    } else if (ev === 'die') {
      v.flash = 0.08; v.deadT = 0
      play(u, v, u.death || 'deathFront', 0.1)
    }
  }

  function animate(u, v, dt) {
    // Скорость для анимации — сглаженная: толчки от стен и соседей не дёргают ноги.
    v.animSp += (Math.hypot(u.move.x, u.move.z) - v.animSp) * Math.min(1, dt * 6)
    const sp = v.animSp
    if (v.hitT > 0) { v.hitT -= dt; play(u, v, 'hit', 0.08); return }
    if (sp > (v.clip === 'idle' || v.clip === 'aim' || v.clip === 'fire' ? 0.6 : 0.35)) {
      const fx_ = Math.sin(u.yaw), fz = Math.cos(u.yaw)
      const fwd = (u.vel.x * fx_ + u.vel.z * fz) / Math.max(sp, 1e-3)
      const side = (u.vel.x * -fz + u.vel.z * fx_) / Math.max(sp, 1e-3)
      // Вбок — только в бою (вне боя бот смотрит, куда бежит); с запасом, чтобы не мигало.
      const strafing = v.clip === 'strafeL' || v.clip === 'strafeR'
      if (u.state === 'fight' && Math.abs(side) > Math.abs(fwd) * (strafing ? 0.7 : 1.4)) play(u, v, side > 0 ? 'strafeR' : 'strafeL', 0.25).timeScale = sp / SPEED.strafe
      else if (sp > (v.clip === 'run' ? 2.2 : 2.8)) play(u, v, 'run', 0.3).timeScale = THREE.MathUtils.clamp(sp / SPEED.run, 0.7, 1.3)
      else play(u, v, 'walk', 0.3).timeScale = (fwd < -0.3 ? -1 : 1) * THREE.MathUtils.clamp(sp / SPEED.walk, 0.6, 1.5)
      return
    }
    if (u.state === 'fight' && u.canSee) play(u, v, u.burst > 0 && u.reaction <= 0 ? 'fire' : 'aim', 0.15)
    else play(u, v, u.state === 'roam' ? 'idle' : 'aim', 0.3)
  }

  // Дуло ствола в руке — откуда рисовать трассер и вспышку.
  function muzzle(u, out) {
    const v = views.get(u)
    return v ? v.guns[u.gun].muzzle.getWorldPosition(out) : out.copy(u.head)
  }

  function update(dt, focus) {
    for (const [u, v] of views) {
      if (!u.alive) {
        if (v.root.visible) {
          v.deadT += dt
          v.mixer.update(dt)
          if (v.deadT > 2.5) v.root.position.y = u.pos.y - (v.deadT - 2.5) * 0.4
          if (v.deadT > 4) v.root.visible = false
        }
        continue
      }
      // Часовой без тревоги вдали: стоит на посту, анимацию не считаем.
      if (u.guard && !u.alerted && u.state === 'roam' && focus && (focus.x - u.pos.x) ** 2 + (focus.z - u.pos.z) ** 2 > 8100) continue
      animate(u, v, dt)
      v.mixer.update(dt)
      v.flash = Math.max(0, v.flash - dt)
      for (const m of v.mats) m.color.copy(m.userData.base).multiplyScalar(v.flash > 0 ? 3 : 1)
      // Модель по высоте догоняет тело плавно — по ступеням без подскоков.
      v.root.position.set(u.pos.x, v.root.position.y + (u.pos.y - v.root.position.y) * Math.min(1, dt * 14), u.pos.z)
      if (Math.abs(v.root.position.y - u.pos.y) > 1) v.root.position.y = u.pos.y
      v.root.rotation.y = u.yaw
      v.root.updateMatrixWorld(true)
    }
  }

  function dispose() { for (const v of views.values()) { scene.remove(v.root); v.mixer.stopAllAction() } }

  // Сколько живых без позы (ни одного клипа с весом) — для проверок.
  const posed = () => [...views].filter(([u, v]) => u.alive && !Object.values(v.actions).some(a => a.enabled && a.isScheduled() && a.getEffectiveWeight() > 0.01)).length
  return { on, update, muzzle, dispose, posed }
}
