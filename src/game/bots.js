// Боты двух команд (модель и анимации с Mixamo). Ищут ближайшего видимого
// противника — игрока или чужого бота. Бой: разворот, реакция, очереди, шаги
// вбок. Потерял из виду — идёт туда, где видел. Никого — бродит по карте,
// чаще в сторону чужой базы. Ходят по навигации (nav.js) по любым этажам.
// Укрытие честное: стреляет, только если видит голову или грудь цели.
import * as THREE from 'three'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { sfxEnemyShot } from '../audio.js'

const RADIUS = 0.35, HEAD_R = 0.15, STEP = 0.45, GRAVITY = 20
const SPEED = { strafe: 2, walk: 1.6, run: 3.6 }
const ACCEL = 7, LOOK = 1.2      // разгон (1/с) и на сколько метров вперёд по пути смотрит бот
const BONE = n => 'mixamorig' + n
export const BOT_NAMES = ['Волк', 'Сокол', 'Гром', 'Кедр', 'Лис', 'Беркут', 'Ястреб', 'Шторм', 'Рысь', 'Тайга', 'Барс', 'Филин', 'Клык', 'Дрозд', 'Вихрь']

// Оружие ботов: урон за попадание по дальности, очередь, пауза, точность.
export const BOT_GUNS = {
  pistol: { name: 'Пистолет', model: 'pistol', grip: [0, -0.06, 0.05], burst: [1, 2], gap: 0.3, pause: [0.35, 0.7], dmg: d => 19, acc: 0.6 },
  revolver: { name: 'Револьвер', model: 'revolver', grip: [0, -0.06, 0.07], burst: [1, 1], gap: 0, pause: [0.55, 0.9], dmg: d => 38, acc: 0.6 },
  smg: { name: 'ПП', model: 'smg', grip: [0, -0.06, 0.02], burst: [4, 7], gap: 0.08, pause: [0.7, 1.3], dmg: d => d < 12 ? 9 : 6, acc: 0.55, range: [4, 12] },
  shotgun: { name: 'Дробовик', model: 'shotgun', grip: [0, -0.05, 0.16], burst: [1, 1], gap: 0, pause: [0.85, 1.1], dmg: d => d < 6 ? 55 : d < 12 ? 30 : 12, acc: 0.8, range: [4, 8] },
  sawedoff: { name: 'Обрез', model: 'sawedoff', grip: [0, -0.05, 0.18], burst: [1, 2], gap: 0.25, pause: [1.4, 1.8], dmg: d => d < 5 ? 70 : d < 10 ? 30 : 6, acc: 0.8, range: [3, 6] },
  rifle: { name: 'Автомат', model: 'enemy_rifle', grip: [0, -0.06, 0.06], burst: [3, 5], gap: 0.11, pause: [0.8, 1.5], dmg: d => 10 + Math.floor(Math.random() * 4), acc: 0.62 },
  bullpup: { name: 'Буллпап', model: 'bullpup', grip: [0, -0.06, 0.05], burst: [3, 4], gap: 0.11, pause: [0.8, 1.4], dmg: d => 11 + Math.floor(Math.random() * 4), acc: 0.68, fall: 0.008, range: [8, 24] },
  sniper: { name: 'Снайперка', model: 'sniper', grip: [0, -0.05, 0.22], burst: [1, 1], gap: 0, pause: [1.6, 2.4], dmg: d => 80, acc: 0.72, fall: 0.003, range: [14, 45] }
}
// Оттенок формы команды.
const TINT = { a: new THREE.Color(0.72, 0.85, 1.15), b: new THREE.Color(1.15, 0.82, 0.68) }

// Пистолет и револьвер — в одной руке, свои анимации (pIdle, pWalk…).
const ONE_HAND = { pistol: true, revolver: true }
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

const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d }

// hooks: { units() — все участники, nav, world, fx, killed(victim, attacker, head, weapon),
//          hurtPlayer(dmg, from, attacker), playerTeam }
export function makeBots(scene, assets, hooks, roster) {
  const { enemy: template, clips } = assets
  const holds = {}
  const pistolAnims = !!clips.pIdle
  for (const [k, g] of Object.entries(BOT_GUNS)) holds[k] = gunInHand(template, clips, g.grip, pistolAnims && ONE_HAND[k])
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3()
  const { world, nav, fx } = hooks

  const list = roster.map(({ name, team }, i) => {
    const root = cloneSkinned(template)
    const mats = []
    root.traverse(o => {
      if (!o.isMesh) return
      o.frustumCulled = false
      o.castShadow = true
      o.material = o.material.clone()
      o.material.roughness = 0.65
      o.material.color.multiply(TINT[team])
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
    if (team === hooks.playerTeam) { const m = allyMarker(); m.position.set(0, 2.15, 0); root.add(m) }
    root.visible = false
    scene.add(root)

    const mixer = new THREE.AnimationMixer(root)
    const actions = {}
    for (const [n, clip] of Object.entries(clips)) {
      const a = mixer.clipAction(clip)
      if (n.startsWith('death') || n === 'hit') { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true }
      actions[n] = a
    }
    const bot = {
      id: 'bot' + i, name, team, isBot: true, root, mixer, actions, mats, guns, seed: i * 1.7,
      pos: new THREE.Vector3(), head: new THREE.Vector3(), move: new THREE.Vector3(), vel: new THREE.Vector3(), want: new THREE.Vector3(), animSp: 0,
      headBone: root.getObjectByName(BONE('Head')), topBone: root.getObjectByName(BONE('HeadTop_End')),
      alive: false, hp: 100, armor: 0, money: 800, kills: 0, deaths: 0, gun: 'pistol', vy: 0,
      get eyeY() { return this.head.y - 0.05 },
      get speed() { return this.move.length() },
      crouch: false,
      hurt: (dmg, attacker, head, dir) => damage(bot, dmg, attacker, head, dir)
    }
    return bot
  })

  // name — общее имя (idle, walk…); с пистолетом играет свой клип.
  const real = (e, name) => pistolAnims && ONE_HAND[e.gun] ? PISTOL_CLIP[name] || name : name
  function play(e, name, fade = 0.25) {
    if (e.clip === name) return e.actions[real(e, name)]
    const next = e.actions[real(e, name)], prev = e.clip && e.actions[real(e, e.clip)]
    // С пистолетом aim, fire и idle — один и тот же клип: не гасить его же
    // (иначе вес уходит в ноль и на полсекунды видна Т-поза).
    if (next === prev) { e.clip = name; return next }
    next.reset().setEffectiveWeight(1).fadeIn(fade).play()
    if (prev) prev.fadeOut(fade)
    e.clip = name
    return next
  }

  // Появиться на точке с купленным оружием.
  function spawn(e, p, gun) {
    e.pos.set(p.x, p.y, p.z)
    Object.assign(e, {
      alive: true, hp: 100, state: 'roam', yaw: p.yaw + Math.PI, target: null, reaction: 0, burst: 0, burstT: 0, pause: 0,
      path: null, pathT: 0, goal: null, last: null, lostT: 0, strafe: 0, strafeT: 0, seeT: Math.random() * 0.15,
      deadT: 0, flash: 0, hitT: 0, clip: null, vy: 0, stuckT: 0, attacker: null, attackedT: -9, gun, pathGoal: null, animSp: 0, alerted: false, guard: false
    })
    e.vel.set(0, 0, 0); e.want.set(0, 0, 0)
    for (const [k, g] of Object.entries(e.guns)) g.obj.visible = k === gun
    e.mixer.stopAllAction()
    play(e, 'idle', 0)
    e.mixer.update(0)                        // поза сразу — дальний часовой может не обновляться
    e.root.visible = true
    e.root.position.copy(e.pos)
    e.root.rotation.set(0, e.yaw, 0)
    e.root.updateMatrixWorld(true)
    e.head.copy(e.pos).setY(e.pos.y + 1.6)
  }

  // Желаемая скорость: в сторону (x, z) со скоростью v. Двигает бота не она
  // сама, а сглаженная e.vel (разгон и торможение) — без рывков на поворотах
  // и у точек пути.
  function want(e, x, z, v) {
    const dx = x - e.pos.x, dz = z - e.pos.z, d = Math.hypot(dx, dz)
    if (d < 1e-3) return
    e.want.set(dx / d * v, 0, dz / d * v)
  }
  function move(e, dt) {
    const k = Math.min(1, dt * ACCEL)
    e.vel.x += (e.want.x - e.vel.x) * k
    e.vel.z += (e.want.z - e.vel.z) * k
    e.pos.x += e.vel.x * dt; e.pos.z += e.vel.z * dt
    world.collide(e.pos, RADIUS, e.pos.y + STEP, e.pos.y + 1.8)
  }

  // Можно ли пройти по прямой от a до b: каждые 0.4 м есть опора (не яма и не
  // выше ступени) и над ней свободно на рост — нет стен и укрытий.
  function walkable(a, b) {
    const dx = b[0] - a[0], dz = b[2] - a[2], len = Math.hypot(dx, dz)
    const n = Math.ceil(len / 0.4)
    let y = a[1]
    for (let i = 1; i <= n; i++) {
      const x = a[0] + dx * i / n, z = a[2] + dz * i / n
      const g = world.ground(x, z, 0.3, y, STEP)
      if (g < y - 0.5) return false
      if (world.headroom(x, z, RADIUS + 0.05, g, STEP) < 1.75) return false
      y = g
    }
    return Math.abs(y - b[1]) < 0.3
  }
  // Выпрямить путь: точку пропускаем, если до следующей можно пройти напрямую.
  function smooth(from, path) {
    if (path.length < 3) return path
    const out = []
    let anchor = from, i = 0
    while (i < path.length) {
      let j = i
      while (j + 1 < path.length && j - i < 40 && walkable(anchor, path[j + 1])) j++
      out.push(path[j])
      anchor = path[j]; i = j + 1
    }
    return out
  }
  function fall(e, dt) {
    const g = world.ground(e.pos.x, e.pos.z, RADIUS, e.pos.y, STEP)
    if (e.pos.y - g < 0.06 && e.vy <= 0) { e.pos.y = g; e.vy = 0; return }
    e.vy -= GRAVITY * dt
    e.pos.y += e.vy * dt
    if (e.pos.y <= g) { e.pos.y = g; e.vy = 0 }
  }

  function shoot(e, t, dist) {
    const gun = BOT_GUNS[e.gun]
    const from = e.guns[e.gun].muzzle.getWorldPosition(tmp).toArray()
    const target = [t.pos.x, t.eyeY - 0.2, t.pos.z]
    let chance = gun.acc - dist * (gun.fall ?? 0.012)
    if (t.speed > 4) chance *= 0.6
    if (t.crouch) chance *= 0.8
    chance = THREE.MathUtils.clamp(chance, 0.06, 0.8)
    fx.flash(from)
    const P = hooks.player()
    sfxEnemyShot(Math.hypot(P.pos.x - e.pos.x, P.pos.y - e.pos.y, P.pos.z - e.pos.z), e.gun)
    if (Math.random() < chance) {
      t.hurt(gun.dmg(dist) * (hooks.dmgScale ?? 1), e, false, [target[0] - from[0], 0, target[2] - from[2]])
      fx.tracer(from, [target[0] + (Math.random() - 0.5) * 0.3, target[1] - 0.2, target[2] + (Math.random() - 0.5) * 0.3])
    } else {
      const miss = [target[0] + (Math.random() - 0.5) * 1.6, target[1] + (Math.random() - 0.3) * 1.2, target[2] + (Math.random() - 0.5) * 1.6]
      const d = miss.map((v, i) => v - from[i]), len = Math.hypot(...d), dir = d.map(v => v / len)
      const hit = world.raycast(from, dir, 80)
      const end = hit ? from.map((v, i) => v + dir[i] * hit.t) : from.map((v, i) => v + dir[i] * 80)
      fx.tracer(from, end)
      if (hit) fx.impact(end, hit.normal, hit.box?.kind)
    }
    hooks.heard(e, from)
  }

  // Куда бродить: случайная точка; в половине случаев — у чужой базы.
  function newGoal(e) {
    const enemySpawns = hooks.spawns(e.team === 'a' ? 'b' : 'a')
    if (Math.random() < 0.5 && enemySpawns.length) {
      const s = enemySpawns[Math.floor(Math.random() * enemySpawns.length)]
      e.goal = nav.randomNear ? nav.randomNear(s.x, s.y, s.z) : [s.x, s.y, s.z]
    } else e.goal = nav.randomFrom(e.pos.x, e.pos.y, e.pos.z)
    e.path = null; e.pathT = 0
  }

  // Идти по пути к цели goal. Путь пересчитывается, когда цель сдвинулась
  // больше чем на 1.5 м или раз в 2 с; следуем за точкой в LOOK м впереди.
  function walkTo(e, goal, v, dt) {
    if (!goal) return false
    e.pathT -= dt
    const moved = !e.pathGoal || Math.hypot(goal[0] - e.pathGoal[0], goal[2] - e.pathGoal[2]) > 1.5
    if (!e.path || e.pathT <= 0 || moved) {
      const from = [e.pos.x, e.pos.y, e.pos.z]
      e.path = smooth(from, nav.path(from, goal) || [])
      e.pathT = 2; e.pathGoal = goal.slice ? goal.slice() : [goal[0], goal[1], goal[2]]
    }
    // Точка пройдена — близко или уже позади (по направлению к следующей).
    while (e.path.length) {
      const p = e.path[0], q = e.path[1]
      const near = Math.hypot(p[0] - e.pos.x, p[2] - e.pos.z) < 0.6 && Math.abs(p[1] - e.pos.y) < 1
      const passed = q && Math.abs(p[1] - e.pos.y) < 0.3 && (q[0] - p[0]) * (e.pos.x - p[0]) + (q[2] - p[2]) * (e.pos.z - p[2]) > 0
      if (near || passed) e.path.shift(); else break
    }
    if (!e.path.length) return false
    // Морковка: точка на пути в LOOK м впереди (по отрезкам пути).
    let px = e.pos.x, pz = e.pos.z, left = LOOK, tx = e.path[0][0], tz = e.path[0][2]
    for (const p of e.path) {
      const d = Math.hypot(p[0] - px, p[2] - pz)
      if (d >= left || Math.abs(p[1] - e.pos.y) > 0.6) { const k = Math.min(1, left / Math.max(d, 1e-3)); tx = px + (p[0] - px) * k; tz = pz + (p[2] - pz) * k; break }
      left -= d; px = tx = p[0]; pz = tz = p[2]
    }
    want(e, tx, tz, v)
    return true
  }

  function animate(e, dt) {
    // Скорость для анимации — сглаженная: толчки от стен и соседей не дёргают ноги.
    e.animSp += (Math.hypot(e.move.x, e.move.z) - e.animSp) * Math.min(1, dt * 6)
    const sp = e.animSp
    if (e.hitT > 0) { e.hitT -= dt; play(e, 'hit', 0.08); return }
    if (sp > (e.clip === 'idle' || e.clip === 'aim' || e.clip === 'fire' ? 0.6 : 0.35)) {
      const fx_ = Math.sin(e.yaw), fz = Math.cos(e.yaw)
      const fwd = (e.vel.x * fx_ + e.vel.z * fz) / Math.max(sp, 1e-3)
      const side = (e.vel.x * -fz + e.vel.z * fx_) / Math.max(sp, 1e-3)
      // Вбок — только в бою (вне боя бот смотрит, куда бежит); с запасом, чтобы не мигало.
      const strafing = e.clip === 'strafeL' || e.clip === 'strafeR'
      if (e.state === 'fight' && Math.abs(side) > Math.abs(fwd) * (strafing ? 0.7 : 1.4)) play(e, side > 0 ? 'strafeR' : 'strafeL', 0.25).timeScale = sp / SPEED.strafe
      else if (sp > (e.clip === 'run' ? 2.2 : 2.8)) play(e, 'run', 0.3).timeScale = THREE.MathUtils.clamp(sp / SPEED.run, 0.7, 1.3)
      else play(e, 'walk', 0.3).timeScale = (fwd < -0.3 ? -1 : 1) * THREE.MathUtils.clamp(sp / SPEED.walk, 0.6, 1.5)
      return
    }
    if (e.state === 'fight' && e.canSee) play(e, e.burst > 0 && e.reaction <= 0 ? 'fire' : 'aim', 0.15)
    else play(e, e.state === 'roam' ? 'idle' : 'aim', 0.3)
  }

  // Ближайший видимый противник.
  function perceive(e, t) {
    const eye = [e.head.x, e.eyeY, e.head.z]
    let best = null, bd = Infinity
    for (const u of hooks.units()) {
      if (!u.alive || u.team === e.team) continue
      const dx = u.pos.x - e.pos.x, dz = u.pos.z - e.pos.z, dy = u.pos.y - e.pos.y
      const d = Math.hypot(dx, dy, dz)
      // Часовой без тревоги смотрит рассеянно — замечает только вблизи.
      const range = e.guard && !e.alerted ? (e.gun === 'sniper' ? 60 : 28) : e.gun === 'sniper' ? 120 : 60
      if (d > range || d > bd) continue
      const attackedBy = e.attacker === u && t - e.attackedT < 2.5
      const inView = e.state === 'fight' && e.target === u || attackedBy || d < 4 || Math.abs(angDiff(e.yaw, Math.atan2(dx, dz))) < 1.1
      if (!inView) continue
      if (!world.sees(eye, [u.pos.x, u.eyeY - 0.1, u.pos.z]) && !world.sees(eye, [u.pos.x, u.eyeY - 0.6, u.pos.z])) continue
      best = u; bd = d
    }
    return best
  }

  function update(dt, t) {
    for (const e of list) {
      if (!e.alive) {
        if (e.root.visible) {
          e.deadT += dt
          e.mixer.update(dt)
          if (e.deadT > 2.5) e.root.position.y = e.pos.y - (e.deadT - 2.5) * 0.4
          if (e.deadT > 4) e.root.visible = false
        }
        continue
      }
      // Часовой без тревоги дальше 90 м никого не заметит — не тратим на него кадр
      // (на длинных уровнях кампании врагов много).
      if (e.guard && !e.alerted && e.state === 'roam') { const p = hooks.player().pos; if ((p.x - e.pos.x) ** 2 + (p.z - e.pos.z) ** 2 > 8100) continue }
      const ox = e.pos.x, oz = e.pos.z
      e.want.set(0, 0, 0)
      e.seeT -= dt
      if (e.seeT <= 0) {
        e.seeT = 0.15
        const seen = perceive(e, t)
        e.canSee = !!seen
        if (seen) {
          if (e.target !== seen || e.state !== 'fight') e.reaction = 0.35 + Math.random() * 0.4
          e.target = seen; e.state = 'fight'; e.lostT = 0; e.alerted = true
          e.last = seen.pos.clone()
        }
      }
      const tg = e.target
      if (e.state === 'fight' && (!tg || !tg.alive)) { e.state = 'roam'; e.target = null; e.goal = null }

      if (e.state === 'fight') {
        const dx = tg.pos.x - e.pos.x, dz = tg.pos.z - e.pos.z, dist = Math.hypot(dx, tg.pos.y - e.pos.y, dz)
        const toT = Math.atan2(dx, dz)
        e.yaw += angDiff(e.yaw, toT) * Math.min(1, dt * 8)
        if (e.canSee) {
          e.last.copy(tg.pos)
          e.reaction -= dt
          const gun = BOT_GUNS[e.gun]
          if (e.reaction <= 0 && e.hitT <= 0) {
            if (e.burst > 0) {
              e.burstT -= dt
              if (e.burstT <= 0) {
                shoot(e, tg, dist); e.burst--; e.burstT = gun.gap
                if (!e.burst) e.pause = gun.pause[0] + Math.random() * (gun.pause[1] - gun.pause[0])
              }
            } else if ((e.pause -= dt) <= 0) e.burst = gun.burst[0] + Math.floor(Math.random() * (gun.burst[1] - gun.burst[0] + 1))
          }
          e.strafeT -= dt
          if (e.strafeT <= 0) { e.strafe = [-1, 0, 0, 1][Math.floor(Math.random() * 4)]; e.strafeT = 0.8 + Math.random() * 1.2 }
          const fx_ = Math.sin(toT), fz = Math.cos(toT)
          let mx = -fz * e.strafe, mz = fx_ * e.strafe
          const [close, far] = BOT_GUNS[e.gun].range || [6, 18]
          if (dist > far) { mx += fx_; mz += fz } else if (dist < close) { mx -= fx_; mz -= fz }
          // Не шагать с края: впереди должна быть опора.
          const nxp = e.pos.x + mx * 0.6, nzp = e.pos.z + mz * 0.6
          const safe = world.ground(nxp, nzp, 0.2, e.pos.y, STEP) > e.pos.y - 0.6
          if ((mx || mz) && safe && e.burst === 0 && e.hitT <= 0) want(e, e.pos.x + mx, e.pos.z + mz, dist > far && !e.strafe ? SPEED.walk : SPEED.strafe)
        } else if ((e.lostT += dt) > 0.6) { e.state = 'chase'; e.path = null }
      } else if (e.state === 'chase') {
        if (!walkTo(e, [e.last.x, e.last.y, e.last.z], SPEED.run, dt)) { e.state = 'roam'; e.goal = null }
      } else if (e.guard) {
        // Часовой (кампания): стоит на месте, пока не увидит или не услышит.
      } else {
        if (!e.goal) newGoal(e)
        // Цели может не найтись (бот у края сетки) — постоит и попробует снова.
        if (!e.goal || !walkTo(e, e.goal, SPEED.run, dt)) e.goal = null
      }

      move(e, dt)
      // Вне боя — лицом по ходу, плавно.
      if (e.state !== 'fight' && Math.hypot(e.vel.x, e.vel.z) > 0.5) e.yaw += angDiff(e.yaw, Math.atan2(e.vel.x, e.vel.z)) * Math.min(1, dt * 6)
      fall(e, dt)
      // Застрял (толкается в угол) — новая цель.
      const moved = Math.hypot(e.pos.x - ox, e.pos.z - oz)
      if (e.state !== 'fight' && moved < 0.3 * dt) { if ((e.stuckT += dt) > 1.5) { e.stuckT = 0; e.goal = null; e.path = null; if (e.state === 'chase') e.state = 'roam' } } else e.stuckT = 0
      if (e.pos.y < hooks.killY) { kill(e, null, false); continue }

      // Не стоять друг в друге.
      for (const o of list) {
        if (o === e || !o.alive || Math.abs(o.pos.y - e.pos.y) > 1) continue
        const sx = e.pos.x - o.pos.x, sz = e.pos.z - o.pos.z, d = Math.hypot(sx, sz)
        if (d < 0.8 && d > 1e-4) { e.pos.x += sx / d * (0.8 - d) * 0.5; e.pos.z += sz / d * (0.8 - d) * 0.5 }
      }

      e.move.set((e.pos.x - ox) / dt, 0, (e.pos.z - oz) / dt)
      animate(e, dt)
      e.mixer.update(dt)
      e.flash = Math.max(0, e.flash - dt)
      for (const m of e.mats) m.color.copy(m.userData.base).multiplyScalar(e.flash > 0 ? 3 : 1)
      // Модель по высоте догоняет тело плавно — по ступеням без подскоков.
      e.root.position.set(e.pos.x, e.root.position.y + (e.pos.y - e.root.position.y) * Math.min(1, dt * 14), e.pos.z)
      if (Math.abs(e.root.position.y - e.pos.y) > 1) e.root.position.y = e.pos.y
      e.root.rotation.y = e.yaw
      e.root.updateMatrixWorld(true)
      e.headBone.getWorldPosition(e.head).lerp(e.topBone.getWorldPosition(tmp2), 0.45)
    }
  }

  // Ближайшее попадание луча в бота из команды team (null — в любого).
  function hit(o, d, maxT, team = null) {
    let best = null
    for (const e of list) {
      if (!e.alive || (team && e.team !== team)) continue
      const cx = o[0] - e.head.x, cy = o[1] - e.head.y, cz = o[2] - e.head.z
      const b = cx * d[0] + cy * d[1] + cz * d[2], c = cx * cx + cy * cy + cz * cz - HEAD_R * HEAD_R
      const disc = b * b - c
      if (disc >= 0) {
        const tt = -b - Math.sqrt(disc)
        if (tt > 0 && tt < maxT && (!best || tt < best.t)) best = { e, t: tt, head: true }
      }
      const mx = (e.pos.x + e.head.x) / 2, mz = (e.pos.z + e.head.z) / 2
      const min = [mx - 0.26, e.pos.y, mz - 0.26], max = [mx + 0.26, e.head.y - HEAD_R, mz + 0.26]
      let t0 = 0, t1 = maxT, ok = true
      for (let a = 0; a < 3 && ok; a++) {
        if (Math.abs(d[a]) < 1e-9) { if (o[a] < min[a] || o[a] > max[a]) ok = false; continue }
        let ta = (min[a] - o[a]) / d[a], tb = (max[a] - o[a]) / d[a]
        if (ta > tb) [ta, tb] = [tb, ta]
        t0 = Math.max(t0, ta); t1 = Math.min(t1, tb)
        if (t0 > t1) ok = false
      }
      if (ok && (!best || t0 < best.t)) best = { e, t: t0, head: false }
    }
    return best
  }

  function kill(e, attacker, head, dir = [0, 0, 1]) {
    e.alive = false; e.deadT = 0; e.hp = 0
    const fromBehind = dir[0] * Math.sin(e.yaw) + dir[2] * Math.cos(e.yaw) > 0.3
    play(e, head ? 'deathHead' : fromBehind ? 'deathBack' : 'deathFront', 0.1)
    hooks.killed(e, attacker, head)
  }

  // Урон: броня съедает 40%. true — убит этим попаданием.
  function damage(e, dmg, attacker, head, dir) {
    if (!e.alive) return false
    if (e.armor > 0) { const absorbed = dmg * 0.4; e.armor = Math.max(0, e.armor - absorbed); dmg -= absorbed }
    e.hp -= dmg
    e.flash = 0.08
    e.attacker = attacker; e.attackedT = hooks.now(); e.alerted = true
    // Товарищи рядом слышат крик — тревога у них тоже.
    if (attacker) for (const o of list) if (o !== e && o.alive && o.team === e.team && o.pos.distanceTo(e.pos) < 15) o.alerted = true
    if (e.hp <= 0) { kill(e, attacker, head, dir); return true }
    // Повернуться к стрелку, если не занят боем.
    if (e.state !== 'fight' && attacker) { e.state = 'chase'; e.last = attacker.pos.clone(); e.path = null }
    e.reaction += 0.08
    if (dmg > 25 || Math.random() < 0.3) {
      e.hitT = 0.4
      e.actions.hit.timeScale = 1.6
      if (e.clip === 'hit') e.actions.hit.reset().play(); else play(e, 'hit', 0.08)
    }
    return false
  }

  // Выстрел слышно: кто бродит рядом — идёт на звук.
  function alert(pos, radius, team) {
    for (const e of list) {
      if (!e.alive || e.team === team || e.state === 'fight') continue
      if (e.pos.distanceTo(pos) > radius) continue
      e.state = 'chase'; e.last = pos.clone(); e.path = null; e.alerted = true
    }
  }

  function dispose() { for (const e of list) { scene.remove(e.root); e.mixer.stopAllAction() } }

  return { list, update, hit, alert, spawn, dispose }
}
