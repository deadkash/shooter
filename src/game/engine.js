// Движок: рендерер, ввод, камера, звук, цикл кадра. Сам бой (движение,
// стрельба, боты, правила) считает battle.js — здесь его картинка: ввод
// кладётся в бойца игрока, события боя превращаются в эффекты и звук.
// Ассеты грузятся один раз; под каждую карту сцена собирается заново
// (startMatch). В hud (реактивный объект Vue) пишется то, что видно на экране.
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { mapById } from './maps/index.js'
import { levelById } from './campaign/index.js'
import { makePickups, exitMarker } from './pickups.js'
import { buildLevel } from './level.js'
import { makeArsenal } from './weapons.js'
import { WEAPONS } from './gun.js'
import { makeBattle } from './battle.js'
import { makeBotView } from './botview.js'
import { RULES, SHOP } from './match.js'
import { makeFx } from './fx.js'
import { loadAssets } from './assets.js'
import { sfxHit, sfxHurt, sfxStep, sfxImpact, sfxPickup, sfxEmpty, sfxEnemyShot, unlockAudio } from '../audio.js'

const FOV = 75
const SENS = 0.0022
const pixelRatio = (w, h) => Math.max(1, Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / Math.max(1, w * h))))

export async function createGame(container, hud) {
  hud.loading = 0
  const assets = await loadAssets(p => { hud.loading = p * 0.95 })
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(pixelRatio(innerWidth, innerHeight))
  renderer.setSize(container.clientWidth, container.clientHeight)
  // Neutral держит контраст и цвет в средних тонах (ACES глушил их — было мутно).
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.autoClear = false
  container.appendChild(renderer.domElement)

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 400)
  camera.rotation.order = 'YXZ'

  // Оружие в руках — своя сцена и камера, рисуется поверх мира. Свет на нём —
  // как вокруг: ключевой от ближайшей лампы или от солнца (если не в тени),
  // контровой — холодный сзади, чтобы край силуэта читался.
  const viewScene = new THREE.Scene()
  const viewCamera = new THREE.PerspectiveCamera(58, 1, 0.01, 5)
  const pmrem = new THREE.PMREMGenerator(renderer)
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  viewScene.environment = envTex
  viewScene.environmentIntensity = 0.35
  const viewHemi = new THREE.HemisphereLight('#9fb0c8', '#2a2420', 0.35); viewScene.add(viewHemi)
  const key = new THREE.DirectionalLight('#fff1dc', 1.6); key.position.set(0.3, 1, -0.6); viewScene.add(key)
  const rim = new THREE.DirectionalLight('#9fc0ff', 0.7); rim.position.set(-1, 0.4, 1); viewScene.add(rim)
  const viewFlash = new THREE.PointLight('#ffb050', 0, 2, 2); viewFlash.position.set(0.1, -0.05, -0.7); viewScene.add(viewFlash)
  const arsenal = makeArsenal(viewScene, assets.guns, assets.fps)

  // ——— ввод ———
  const keys = new Set()
  const mouse = { left: false, right: false }
  const look = { x: 0, y: 0 }
  const locked = () => document.pointerLockElement === renderer.domElement
  let M = null                         // текущий матч: сцена, уровень, боты, правила
  let M_exposure = 1                   // экспозиция карты; на неё множится яркость из настроек

  function buy(item) {
    if (!M || !M.rules.canBuy(M.me)) return
    if (M.me.money < item.price) { sfxEmpty(); return }
    if (M.battle.buy(M.me, item)) sfxPickup(item.id === 'armor')
  }

  function onKey(e, down) {
    if (down) keys.add(e.code); else keys.delete(e.code)
    if (e.code === 'Tab') { e.preventDefault(); hud.board = down && hud.state === 'play' }
    if (!down || hud.state !== 'play' || !M) return
    // Чит: F9 — денег до максимума.
    if (e.code === 'F9') { e.preventDefault(); M.me.money = RULES.maxMoney; sfxPickup(false); return }
    if (e.code === 'KeyB') hud.buyOpen = !hud.buyOpen && M.rules.canBuy(M.me)
    if (hud.buyOpen) {
      const item = SHOP.find(s => 'Digit' + s.key === e.code)
      if (item) { buy(item); return }
      if (e.code === 'Escape') hud.buyOpen = false
    }
    const G = M.me.guns
    if (e.code === 'Digit1') G.selectSlot(1)
    if (e.code === 'Digit2') G.selectSlot(2)
    if (e.code === 'Digit3') G.selectSlot(3)
    if (e.code === 'KeyR') G.reload()
    if (e.code === 'KeyE' && M.near) M.takeNear()
    if (e.code === 'KeyQ') G.select(hud.lastWeapon)
    if (['Space', 'ControlLeft', 'KeyC'].includes(e.code)) e.preventDefault()
  }
  const kd = e => onKey(e, true), ku = e => onKey(e, false)
  const md = e => { if (!locked()) return; if (e.button === 0) mouse.left = true; if (e.button === 2) mouse.right = true }
  const mu = e => { if (e.button === 0) mouse.left = false; if (e.button === 2) mouse.right = false }
  const mm = e => { if (!locked()) return; look.x += e.movementX; look.y += e.movementY }
  const wh = e => { if (!locked() || hud.buyOpen || !M) return; M.me.guns.cycle(e.deltaY > 0 ? 1 : -1) }
  const cm = e => e.preventDefault()
  const blur = () => { keys.clear(); mouse.left = mouse.right = false; hud.board = false }
  const plc = () => {
    if (locked()) { if (hud.state === 'pause' || hud.state === 'ready') hud.state = 'play' }
    else if (hud.state === 'play') { hud.state = 'pause'; hud.buyOpen = false; blur() }
  }
  const resize = () => {
    const w = container.clientWidth, h = container.clientHeight
    renderer.setPixelRatio(pixelRatio(w, h))
    renderer.setSize(w, h)
    camera.aspect = viewCamera.aspect = w / h
    camera.updateProjectionMatrix(); viewCamera.updateProjectionMatrix()
  }
  addEventListener('keydown', kd); addEventListener('keyup', ku)
  addEventListener('mousedown', md); addEventListener('mouseup', mu)
  addEventListener('mousemove', mm); addEventListener('wheel', wh, { passive: true })
  addEventListener('contextmenu', cm); addEventListener('blur', blur); addEventListener('resize', resize)
  document.addEventListener('pointerlockchange', plc)
  resize()

  // ——— матч ———
  function startMatch(mapId, opts = {}) {
    if (M) M.dispose()
    // Кампания: уровень-коридор, враги на постах, оружие и патроны — с пола.
    const camp = !!opts.campaign
    const def = camp ? levelById(mapId) : mapById(mapId)
    const battle = makeBattle(def, { campaign: camp, teamSize: opts.teamSize || 5, scoreLimit: opts.scoreLimit, timeLimit: opts.timeLimit, on: (ev, u, d) => event(ev, u, d) })
    const { data, world, nav, rules, bots } = battle
    const U = battle.units()
    const scene = new THREE.Scene()
    const level = buildLevel(scene, data, def.env, world)
    // Отражения «комнаты»: без них металл (перила, сталь, решётки) в
    // помещении выглядит чёрным, а тёмные углы — провалами.
    scene.environment = envTex
    scene.environmentIntensity = level.outdoor ? 0.25 : 0.45
    const fx = makeFx(scene)
    const muzzleLight = new THREE.PointLight('#ffb35a', 0, 9, 2)
    scene.add(muzzleLight)
    M_exposure = level.exposure
    const me = battle.humans[0], player = me.body, G = me.guns
    const botView = makeBotView(scene, assets, bots.list, me.team)
    const recoil = { pitch: 0, yaw: 0 }
    arsenal.bind(G, (p, y) => { recoil.pitch += p; recoil.yaw += y })
    const elapsed = () => battle.now
    const dist = u => Math.hypot(u.pos.x - player.pos.x, u.pos.y - player.pos.y, u.pos.z - player.pos.z)
    const tmp = new THREE.Vector3()

    // ——— события боя → эффекты, звук, экран ———
    function event(ev, u, d) {
      if (ev === 'shot') {
        // Выстрел бота: вспышка у ствола в руке, трассер, звук по дальности.
        const from = botView.muzzle(u, tmp).toArray()
        fx.flash(from)
        sfxEnemyShot(dist(u), u.gun)
        fx.tracer(from, d.to)
        if (d.wall) fx.impact(d.to, d.wall.normal, d.wall.box?.kind)
      } else if (ev === 'hit') {
        const o = d.from, dir = d.dir
        const hp = o.map((v, k) => v + dir[k] * d.t)
        if (d.unit) {
          fx.blood(hp, dir)
          // Пятна: на стене за спиной (если близко) и на полу под ногами.
          if (!d.def.melee) {
            const back = world.raycast(hp, dir, 2.2)
            if (back) fx.splat(hp.map((v, k) => v + dir[k] * back.t), back.normal, 1 - back.t / 3.5)
          }
          if (Math.random() < 0.6) {
            const down = world.raycast([hp[0] + dir[0] * 0.4, hp[1], hp[2] + dir[2] * 0.4], [0, -1, 0], 2.5)
            if (down) fx.splat([hp[0] + dir[0] * 0.4, hp[1] - down.t, hp[2] + dir[2] * 0.4], down.normal, 0.8)
          }
          if (u === me) { hud.hitT = elapsed(); hud.hitHead = d.head; sfxHit(d.head) }
        } else if (d.wall) {
          fx.impact(hp, d.wall.normal, d.wall.box?.kind)
          if (d.i === 0) sfxImpact()
        }
      } else if (ev === 'hurt') {
        if (u === me) {
          hud.hurtT = elapsed()
          const a = d.attacker
          if (a) hud.hurtDir = Math.atan2(-Math.sin(player.yaw), -Math.cos(player.yaw)) - Math.atan2(a.pos.x - player.pos.x, a.pos.z - player.pos.z)
          sfxHurt()
        } else botView.on('hurt', u, d)
      } else if (ev === 'die') {
        if (u === me) {
          hud.dead = true
          hud.killer = d.attacker ? d.attacker.name : ''
          hud.killerGun = d.attacker ? battle.weaponName(d.attacker) : ''
          hud.buyOpen = false
          M.deathPos = camera.position.clone()
        } else {
          botView.on('die', u)
          // Кампания: из убитого выпадает его ствол с магазином патронов.
          if (camp) { const w = WEAPONS.find(x => x.id === u.gun); pickups.add({ kind: u.gun, x: u.pos.x, y: u.pos.y, z: u.pos.z, mag: w.mag, reserve: w.mag }) }
          if (d?.attacker === me) hud.killT = elapsed()
        }
      } else if (ev === 'spawn') {
        if (u === me) hud.dead = false
        else botView.on('spawn', u)
      } else if (ev === 'cp') {
        // Контрольная точка: запомнить стволы, здоровье, предметы на полу, кто жив.
        cpSnap = { cp: d.cp, guns: G.save(), health: Math.max(player.health, 50), armor: me.armor, pickups: pickups.save(), alive: bots.list.map(b => b.alive), kills: rules.st.kills }
        hud.cpT = elapsed()
        sfxPickup(true)
      }
    }

    let cpSnap = null
    // После гибели — с контрольной точки: всё, что было после неё, как было.
    // Враги, живые на тот момент, — снова на постах и без тревоги.
    function fromCheckpoint() {
      if (!cpSnap) return false
      const c = cpSnap
      rules.restart(); overT = 0; M.deathPos = null
      player.pos.set(c.cp.x, c.cp.y, c.cp.z); player.vel.set(0, 0, 0)
      player.yaw = c.cp.yaw; player.pitch = 0
      player.health = c.health; me.armor = c.armor; me.alive = true
      G.load(c.guns)
      pickups.load(c.pickups)
      bots.list.forEach((b, i) => { if (c.alive[i]) { bots.spawn(b, b.post, b.post.gun); b.guard = true } })
      rules.st.kills = c.kills; rules.st.feed.length = 0
      Object.assign(hud, { dead: false, failed: false, hurtT: -10, cpT: -10 })
      camera.position.set(player.pos.x, player.eyeY, player.pos.z)
      camera.rotation.set(0, player.yaw, 0)
      return true
    }

    // ——— предметы и выход (кампания) ———
    const pickups = camp ? makePickups(scene, assets.guns, data.pickups) : null
    const exit = camp ? exitMarker(scene, data.exit) : null
    // Подобрать предмет. force — по E: ствол взамен того, что в том же слое.
    // Без force ствол берётся сам, только если слот свободен или такой уже есть
    // (тогда — его патроны).
    function take(it, force) {
      const w = G.slots.find(x => x.def.id === it.kind)
      if (w) {
        if (w.owned) {
          if (G.addAmmo(w.def.id, (it.mag ?? w.def.mag) + (it.reserve ?? w.def.mag)) <= 0) return false
        } else {
          const busy = G.slots.some(o => o.owned && o.def.slot === w.def.slot)
          if (busy && !force) return false
          const dropped = G.take(w.def.id, it.mag ?? w.def.mag, it.reserve ?? w.def.mag * 2)
          if (dropped) pickups.add({ kind: dropped.id, x: player.pos.x, y: player.pos.y, z: player.pos.z, mag: dropped.mag, reserve: dropped.reserve })
        }
      } else if (it.kind === 'ammo') {
        let got = 0
        for (const o of G.slots) if (o.owned && !o.def.melee) got += G.addAmmo(o.def.id, Math.ceil(o.def.mag * 1.5))
        if (!got) return false
      } else if (it.kind === 'health') {
        if (player.health >= 100) return false
        player.health = Math.min(100, player.health + 50)
      } else if (it.kind === 'armor') {
        if (me.armor >= 100) return false
        me.armor = 100
      }
      sfxPickup(it.kind === 'health' || it.kind === 'armor')
      return true
    }

    const fwd = new THREE.Vector3()
    let prevWeapon = 0, lightT = 0, sunLit = 1
    let overT = 0, pathT = 0, exitDist = 0, eyeSm = 0
    function update(dt) {
      // Ввод — в бойца игрока; бой сам двигает его и стреляет.
      if (me.alive) {
        const zoom = camera.fov / FOV
        player.yaw -= look.x * SENS * zoom
        player.pitch = THREE.MathUtils.clamp(player.pitch - look.y * SENS * zoom, -1.5, 1.5)
        recoil.pitch -= recoil.pitch * Math.min(1, dt * 7)
        recoil.yaw -= recoil.yaw * Math.min(1, dt * 7)
        Object.assign(me.input, {
          f: keys.has('KeyW'), b: keys.has('KeyS'), l: keys.has('KeyA'), r: keys.has('KeyD'),
          run: keys.has('ShiftLeft') || keys.has('ShiftRight'),
          crouch: keys.has('ControlLeft') || keys.has('KeyC'),
          jump: keys.has('Space'), aiming: mouse.right, trigger: mouse.left && !hud.buyOpen,
          yaw: player.yaw, pitch: player.pitch,
          aimYaw: player.yaw + recoil.yaw, aimPitch: player.pitch + recoil.pitch
        })
      }
      battle.update(dt)
      // Конец: погиб в кампании — ещё полторы секунды смотрим, кто убил.
      if (rules.st.over && hud.state === 'play' && (overT += dt) >= (camp && rules.st.failed ? 1.5 : 0)) { hud.state = 'over'; blur(); document.exitPointerLock?.() }

      if (me.alive) {
        const def = G.def
        player.stepDist += me.stepped || 0
        if (player.stepDist > (player.crouch ? 3 : 2.1)) { player.stepDist = 0; if (!player.crouch) sfxStep() }
        if (player.landed > 0.5) { sfxStep(); player.landed = 0.49 }
        // Глаза догоняют тело плавно: на лестнице и с бордюров тело шагает
        // ступенями по 0.25 м — без сглаживания камера дёргается. В прыжке
        // вверх — сразу, отставание не больше 0.4 м.
        const eye = player.eyeY
        if (Math.abs(eye - eyeSm) > 2 || (player.vel.y > 0 && !player.onGround)) eyeSm = eye
        else eyeSm = THREE.MathUtils.clamp(eyeSm + (eye - eyeSm) * Math.min(1, dt * 12), eye - 0.4, eye + 0.4)
        camera.position.set(player.pos.x, eyeSm - player.landed * 0.12, player.pos.z)
        camera.rotation.set(player.pitch + recoil.pitch, player.yaw + recoil.yaw, 0)
        camera.fov = THREE.MathUtils.lerp(FOV, def.fov ?? FOV, G.aimK) + (keys.has('ShiftLeft') && player.speed > 5 ? 4 : 0)
        camera.updateProjectionMatrix()
        camera.updateMatrixWorld()
        arsenal.update(dt, { moveK: Math.min(1, player.speed / 7), air: !player.onGround, look })
        if (G.cur !== prevWeapon) { hud.lastWeapon = prevWeapon; prevWeapon = G.cur }
        if (hud.buyOpen && !rules.canBuy(me)) hud.buyOpen = false
        if (pickups) M.near = pickups.update(dt, player.pos, take)
      } else if (M.deathPos) {
        // Мёртв: камера опускается и смотрит на убийцу.
        camera.position.lerp(M.deathPos.clone().setY(player.pos.y + 0.45), Math.min(1, dt * 3))   // как лёг на пол — не ниже
        const k = U.find(u => u.name === hud.killer)
        if (k) {
          const yaw = Math.atan2(-(k.pos.x - camera.position.x), -(k.pos.z - camera.position.z))
          let dy = yaw - camera.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy))
          camera.rotation.y += dy * Math.min(1, dt * 3)
        }
        camera.updateMatrixWorld()
      }

      botView.update(dt, player.pos)
      fx.update(dt)
      exit?.update(dt, rules.exitOpen())
      // До выхода — по пути, а не по прямой (этажи, повороты); раз в полсекунды.
      if (camp && me.alive && (pathT -= dt) <= 0) {
        pathT = 0.5
        const c = exit.center, path = nav.path([player.pos.x, player.pos.y, player.pos.z], [c.x, data.exit.min[1], c.z])
        if (path) { let d = 0, a = player.pos.toArray(); for (const q of path) { d += Math.hypot(q[0] - a[0], q[2] - a[2]); a = q } exitDist = d }
      }
      if ((lightT -= dt) <= 0) {
        lightT = 0.12
        level.updateLights(camera.position.x, camera.position.y, camera.position.z)
        if (level.outdoor) {
          const sd = level.group.children.find(o => o.isDirectionalLight)
          const dir = sd.position.clone().sub(sd.target.position).normalize().toArray()
          sunLit = world.raycast(camera.position.toArray(), dir, 120) ? 0.25 : 1
        }
      }
      level.updateSun(camera.position.x, camera.position.y, camera.position.z)

      // Свет на оружии.
      const fl = arsenal.flashing
      muzzleLight.intensity = fl ? 14 : 0
      camera.getWorldDirection(fwd)
      muzzleLight.position.copy(camera.position).addScaledVector(fwd, 0.8)
      viewFlash.intensity = fl ? 0.6 : 0
      const inv = camera.quaternion.clone().invert()
      const L = level.nearestLamp(camera.position.x, camera.position.y, camera.position.z)
      if (level.outdoor) {
        const sd = level.group.children.find(o => o.isDirectionalLight)
        key.position.copy(sd.position).sub(sd.target.position).normalize().applyQuaternion(inv)
        key.color.copy(sd.color)
        key.intensity = sd.intensity * 0.8 * sunLit
        viewHemi.intensity = 0.6 * (0.5 + sunLit * 0.5)
        if (sunLit < 1 && L && L.dist < 10) { key.position.set(L.x, L.y, L.z).sub(camera.position).normalize().applyQuaternion(inv); key.color.copy(L.color); key.intensity = 2.4 * (1 - L.dist / 14) }
      } else if (L) {
        key.position.set(L.x, L.y, L.z).sub(camera.position).normalize().applyQuaternion(inv)
        key.color.copy(L.color)
        key.intensity = 2.4 * THREE.MathUtils.clamp(1 - L.dist / 14, 0.15, 1)
        viewHemi.intensity = 0.35
      }
      viewCamera.fov = THREE.MathUtils.lerp(58, 46, G.aimK)
      viewCamera.updateProjectionMatrix()
    }

    function writeHud() {
      const s = G.slots[G.cur], st = rules.st
      hud.health = Math.ceil(player.health)
      hud.armor = Math.ceil(me.armor)
      hud.money = me.money
      hud.weapon = G.cur
      hud.mag = s.mag
      hud.reserve = s.reserve
      hud.reloading = G.reloading
      hud.ammo = G.slots.map((w, i) => ({ i, name: w.def.name, mag: w.mag, reserve: w.reserve, owned: w.owned, slot: w.def.slot, melee: !!w.def.melee }))
      hud.melee = !!s.def.melee
      hud.scope = arsenal.scoped
      hud.scores = { ...st.scores }
      hud.timeLeft = Math.max(0, (opts.timeLimit || 600) - st.time)
      hud.respawnIn = me.alive ? 0 : Math.max(0, me.respawnT)
      hud.canBuy = rules.canBuy(me)
      hud.buyLeft = Math.max(0, RULES.buyTime - me.spawnT)
      hud.now = elapsed()
      hud.aim = G.aimK
      hud.winner = st.winner
      hud.feed = st.feed.filter(f => st.time - f.t < 6)
      if (camp) {
        hud.left = rules.left(); hud.total = rules.total(); hud.kills = st.kills; hud.time = st.time
        hud.exitOpen = rules.exitOpen(); hud.failed = st.failed; hud.done = st.done
        hud.exitDist = exitDist
        hud.checkpoint = !!cpSnap; hud.cpShow = elapsed() - (hud.cpT ?? -10) < 2.5
        const n = M.near, w = n && G.slots.find(x => x.def.id === n.kind)
        hud.pickHint = w && !w.owned ? `E — взять ${w.def.name.toLowerCase()}` : ''
      }
      if (hud.board || hud.state === 'over') hud.units = U.map(u => ({ name: u.name, team: u.team, kills: u.kills, deaths: u.deaths, alive: u.alive, me: u === me })).sort((a, b) => b.kills - a.kills || a.deaths - b.deaths)
      const spread = G.spreadNow(Math.min(1, player.speed / 7), !player.onGround)
      hud.spread = spread / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * (container.clientHeight / 2)
    }

    M = {
      scene, level, battle, bots, rules, me, update, writeHud, deathPos: null, near: null,
      fromCheckpoint,
      takeNear() { if (me.alive && M.near && take(M.near, true)) { pickups.remove(M.near); M.near = null } },
      dispose() {
        botView.dispose()
        level.dispose()
        pickups?.dispose(); exit?.dispose()
      }
    }
    hud.map = { id: def.id, name: def.name, desc: def.desc }
    hud.mode = camp ? 'campaign' : 'tdm'
    Object.assign(hud, { failed: false, done: false, pickHint: '', checkpoint: false, cpT: -10, cpShow: false })
    hud.scoreLimit = opts.scoreLimit || 40
    Object.assign(hud, { dead: false, buyOpen: false, feed: [], hurtT: -10, hitT: -10, killT: -10 })
    battle.start()
    // Первый кадр — с места игрока.
    camera.position.set(player.pos.x, player.eyeY, player.pos.z)
    camera.rotation.set(0, player.yaw, 0)
    if (import.meta.env.DEV) window.__game = { player, me, bots, botView, battle, arsenal, camera, hud, keys, mouse, rules, world, nav, data, scene, pickups, fx }
  }

  // ——— кадр ———
  let raf = 0, last = performance.now()
  function frame(now) {
    raf = requestAnimationFrame(frame)
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    if (!M) { renderer.clear(); return }
    // Ошибка в обновлении не должна останавливать отрисовку: кадр всё равно
    // рисуем, ошибку — в консоль один раз.
    if (hud.state === 'play') {
      try { M.update(dt) } catch (err) { if (!M.failed) { M.failed = true; console.error('[game] update', err) } }
    }
    look.x = look.y = 0
    M.writeHud()
    renderer.toneMappingExposure = M_exposure * (hud.brightness || 1)
    renderer.clear()
    renderer.render(M.scene, camera)
    if (M.me.alive) {
      renderer.clearDepth()
      renderer.render(viewScene, viewCamera)
    }
  }
  raf = requestAnimationFrame(frame)
  hud.loading = 1

  return {
    // Новый матч на карте mapId; игрок ещё в меню — захват мыши по клику.
    start(mapId, opts) { startMatch(mapId, opts); hud.state = 'ready' },
    // Кампания: после гибели — с последней контрольной точки.
    checkpoint() { if (M?.fromCheckpoint()) hud.state = 'ready' },
    lock() {
      unlockAudio()
      renderer.domElement.requestPointerLock()?.catch?.(() => {})
    },
    dispose() {
      cancelAnimationFrame(raf)
      M?.dispose()
      removeEventListener('keydown', kd); removeEventListener('keyup', ku)
      removeEventListener('mousedown', md); removeEventListener('mouseup', mu)
      removeEventListener('mousemove', mm); removeEventListener('wheel', wh)
      removeEventListener('contextmenu', cm); removeEventListener('blur', blur); removeEventListener('resize', resize)
      document.removeEventListener('pointerlockchange', plc)
      renderer.dispose()
      renderer.domElement.remove()
    }
  }
}
