// Бой без графики: карта, навигация, люди и боты, правила (командный бой или
// миссия кампании), закупка, урон, кто кого убил. Один и тот же код считает
// одиночную игру в браузере и сетевой бой на сервере. Картинку и звук делает
// тот, кто слушает события on(ev, unit, data):
//   'spawn'  — боец появился;
//   'shot'   — выстрел бота { from, to, unit | wall };
//   'hit'    — выстрел человека { from, dir, t, unit, head, wall, def, i };
//   'hurt'   — бойцу больно { attacker, dmg, flinch };
//   'die'    — убит { attacker, head };
//   'cp'     — контрольная точка кампании { cp }.
// Человеку ввод кладут в u.input (что нажато и куда смотрит) — бой сам
// двигает его и стреляет.
import * as THREE from 'three'
import { buildMap } from './maps/builder.js'
import { buildWorld } from './world.js'
import { buildNav } from './nav.js'
import { makePlayer } from './player.js'
import { makeGuns, WEAPONS } from './gun.js'
import { makeBots, BOT_NAMES, BOT_GUNS, rayUnit } from './bots.js'
import { makeMatch, RULES } from './match.js'
import { makeMission } from './mission.js'

export const ARMOR = 650
const PRICE = id => WEAPONS.find(w => w.id === id).price

// Пустой ввод: стоит, не стреляет, смотрит прямо.
export const idleInput = () => ({ f: false, b: false, l: false, r: false, run: false, crouch: false, jump: false, trigger: false, aiming: false, yaw: 0, pitch: 0 })

// Направление взгляда по углам (как у камеры: сначала yaw, потом pitch).
export function viewDir(yaw, pitch) {
  const cp = Math.cos(pitch)
  return {
    fwd: [-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp],
    right: [Math.cos(yaw), 0, -Math.sin(yaw)],
    up: [Math.sin(pitch) * Math.sin(yaw), cp, Math.sin(pitch) * Math.cos(yaw)]
  }
}

// def — карта (maps/*.js) или уровень (campaign/*.js); opts:
//   campaign — миссия; humans — [{ id, name, team }] (в одиночной — один);
//   teamSize, scoreLimit, timeLimit; on(ev, unit, data) — события.
export function makeBattle(def, opts = {}) {
  const camp = !!opts.campaign
  const on = opts.on || (() => {})
  const data = buildMap(def)
  const world = buildWorld(data)
  const nav = buildNav(world, data.bounds, data.killY)
  const HEAR = camp ? 15 : 24              // на сколько метров слышен выстрел
  let elapsed = 0

  // ——— люди ———
  function makeHuman({ id, name, team }) {
    const mover = makePlayer(world)
    const p = mover.p
    const u = {
      id, name, team, isPlayer: true, human: true, pos: p.pos, body: p, mover,
      guns: makeGuns(), input: idleInput(), head: new THREE.Vector3(),
      alive: false, armor: 0, money: RULES.startMoney, kills: 0, deaths: 0, respawnT: 0, spawnT: 0,
      get hp() { return p.health },
      get eyeY() { return p.eyeY },
      get speed() { return p.speed },
      get crouch() { return p.crouch },
      get yaw() { return p.yaw },
      get gun() { return u.guns.def.id },
      hurt(dmg, attacker, head, dir) {
        if (!u.alive) return false
        if (u.armor > 0) { const a = dmg * 0.4; u.armor = Math.max(0, u.armor - a); dmg -= a }
        p.health = Math.max(0, p.health - dmg)
        on('hurt', u, { attacker, dmg })
        if (p.health <= 0) { kill(u, attacker, head); return true }
        return false
      }
    }
    return u
  }
  const humans = (opts.humans || [{ id: 'me', name: 'Вы', team: 'a' }]).map(makeHuman)

  // ——— боты ———
  // Состав: в кампании — враги на постах; в бою — дополняем людей ботами до teamSize.
  const teamSize = opts.teamSize || 5
  const names = [...BOT_NAMES].sort(() => Math.random() - 0.5)
  const roster = []
  if (camp) for (const p of data.enemies) roster.push({ name: 'Враг', team: 'b', post: p })
  else for (const team of ['a', 'b']) {
    const n = teamSize - humans.filter(h => h.team === team).length
    for (let i = 0; i < n; i++) roster.push({ name: names.pop() || 'Бот', team })
  }
  let U = []
  const units = () => U
  const weaponName = u => u ? (u.human ? u.guns.def.name : BOT_GUNS[u.gun].name) : ''
  const bots = makeBots({
    world, nav, killY: data.killY, dmgScale: camp ? 0.55 : 1,
    units, now: () => elapsed,
    spawns: team => data.spawns[team],
    heard: (shooter, from) => bots.alert(new THREE.Vector3(...from), HEAR, shooter.team),
    killed: (victim, attacker, head) => rules.killed(victim, attacker, head, weaponName(attacker)),
    on: (ev, e, d) => on(ev, e, d)
  }, roster)
  // Роли закупки: в каждой команде один снайпер (если ботов ≥ 4), каждый
  // третий — ближний бой (дробовик/ПП), остальные — штурмовики (автомат).
  const perTeam = { a: 0, b: 0 }
  bots.list.forEach((b, i) => {
    b.money = RULES.startMoney; b.post = roster[i].post
    const k = perTeam[b.team]++, n = roster.filter(r => r.team === b.team).length
    b.role = k === 0 && n >= 4 ? 'sniper' : k % 3 === 2 ? 'close' : 'rifle'
  })
  U = [...humans, ...bots.list]

  // Закупка бота при появлении — как в CS:
  //  1) хватает на ствол своей роли и броню — берёт оба;
  //  2) хватает только на ствол — берёт ствол;
  //  3) не хватает, но до него 1–2 убийства — копит (пистолет, без брони);
  //  4) иначе «форс»: ПП/дробовик + броня, ПП или обрез без брони; на совсем
  //     малые деньги (меньше 1000) — ничего, копит.
  // Снайпер без денег на винтовку ведёт себя как штурмовик.
  const NEAR = RULES.killReward * 2
  function botLoadout(b) {
    let m = b.money, gun = 'pistol', armor = false
    const take = id => { gun = id; m -= PRICE(id) }
    const wish = b.role === 'sniper' && m >= PRICE('sniper') ? ['sniper']
      : b.role === 'close' ? ['shotgun', 'smg']
        : m >= PRICE('bullpup') + ARMOR && Math.random() < 0.4 ? ['bullpup'] : ['rifle']
    const main = wish.find(id => m >= PRICE(id))
    if (main) take(main)
    else if (m + NEAR >= PRICE(wish[0])) { /* копит */ }
    else if (m >= 1000) take(m >= PRICE('smg') + ARMOR ? (b.role === 'close' || Math.random() < 0.5 ? 'smg' : 'shotgun') : m >= PRICE('smg') ? 'smg' : 'sawedoff')
    if (gun !== 'pistol' && m >= ARMOR) { armor = true; m -= ARMOR }
    b.money = m; b.armor = armor ? 100 : 0
    return gun
  }

  const rules = camp
    ? makeMission(data, { killAll: !!def.killAll }, { units, spawnUnit, checkpoint: cp => on('cp', humans[0], { cp }) })
    : makeMatch({ scoreLimit: opts.scoreLimit || 40, timeLimit: opts.timeLimit || 600 }, { units, spawns: team => data.spawns[team], spawnUnit })

  function spawnUnit(u, p) {
    if (u.human) {
      const b = u.body
      b.pos.set(p.x, p.y, p.z); b.vel.set(0, 0, 0)
      b.yaw = p.yaw; b.pitch = 0
      b.health = 100; u.armor = camp ? def.armor || 0 : 0; u.alive = true
      u.guns.reset(camp ? def.loadout || ['pistol'] : null)
      u.input = { ...idleInput(), yaw: p.yaw }
      placeHead(u)
      on('spawn', u)
    } else if (camp) { bots.spawn(u, p, p.gun); u.guard = true }
    else bots.spawn(u, p, botLoadout(u))
  }
  const placeHead = u => u.head.set(u.pos.x, u.body.eyeY - 0.02, u.pos.z)

  function kill(u, attacker, head) {
    u.alive = false
    on('die', u, { attacker, head })
    rules.killed(u, attacker, head, weaponName(attacker))
  }

  // ——— выстрел человека ———
  // Луч из глаз по взгляду с разбросом; первым — стена или боец другой
  // команды. Нож прощает промах на ширину взмаха — пробуем лучи левее и правее.
  function fire(u, def, spread, i) {
    // Взгляд с отдачей (aimYaw/aimPitch), если ввод её передаёт.
    const { fwd, right, up } = viewDir(u.input.aimYaw ?? u.input.yaw, u.input.aimPitch ?? u.input.pitch)
    const a = Math.random() * Math.PI * 2, r = spread * (def.pellets > 1 ? Math.sqrt(Math.random()) : Math.random())
    const norm = v => { const l = Math.hypot(...v); return v.map(x => x / l) }
    let d = norm(fwd.map((v, k) => v + right[k] * Math.cos(a) * r + up[k] * Math.sin(a) * r))
    const o = [u.pos.x, u.body.eyeY, u.pos.z]
    const foeTeam = u.team === 'a' ? 'b' : 'a'
    const shootRay = dir => {
      const wall = world.raycast(o, dir, def.range)
      const maxT = wall ? wall.t : def.range
      let foe = bots.hit(o, dir, maxT, foeTeam)
      for (const h of humans) {
        if (h === u || !h.alive || h.team !== foeTeam) continue
        const r2 = rayUnit(o, dir, foe ? foe.t : maxT, h)
        if (r2) foe = { e: h, t: r2.t, head: r2.head }
      }
      return { wall, foe }
    }
    let { wall, foe } = shootRay(d)
    if (def.melee && !foe) for (const k of [-0.18, 0.18, -0.09, 0.09]) {
      const dd = norm(fwd.map((v, j) => v + right[j] * k))
      const r2 = shootRay(dd)
      if (r2.foe) { foe = r2.foe; d = dd; wall = r2.wall; break }
    }
    if (foe) {
      const fall = def.pellets > 1 ? Math.max(0.25, Math.min(1, 1.25 - foe.t / 16)) : 1
      const dmg = def.dmg * fall * (foe.head && !def.melee ? (def.pellets > 1 ? 1.5 : 2.2) : 1)
      on('hit', u, { from: o, dir: d, t: foe.t, unit: foe.e, head: foe.head, def, i })
      foe.e.hurt(dmg, u, foe.head, d)
    } else on('hit', u, { from: o, dir: d, t: wall ? wall.t : def.range, wall, def, i })
    if (i === 0 && !def.melee) bots.alert(u.pos, HEAR, u.team)
  }

  // Купить в меню закупки. true — куплено.
  function buy(u, item) {
    if (!rules.canBuy(u) || u.money < item.price) return false
    if (item.id === 'armor') { if (u.armor >= 100) return false; u.armor = 100 }
    else if (item.id === 'ammo') u.guns.refill()
    else { if (u.guns.slots.find(w => w.def.id === item.id).owned) return false; u.guns.give(item.id) }
    u.money -= item.price
    return true
  }

  // Шаг боя. moved(u, dist) — сколько человек прошёл по земле (для шагов).
  function update(dt) {
    elapsed += dt
    rules.update(dt, humans[0])
    for (const u of humans) {
      if (!u.alive) continue
      const inp = u.input, b = u.body
      b.yaw = inp.yaw; b.pitch = inp.pitch
      u.stepped = u.mover.update(dt, inp)
      placeHead(u)
      if (b.pos.y < data.killY) { kill(u, null, false); continue }
      u.guns.update(dt, {
        trigger: inp.trigger, aiming: inp.aiming,
        moveK: Math.min(1, b.speed / 7), air: !b.onGround,
        fire: (def, spread, i) => fire(u, def, spread, i)
      })
    }
    bots.update(dt, elapsed)
  }

  return {
    def, data, world, nav, rules, bots, humans, units, camp,
    get now() { return elapsed },
    update, buy, spawnUnit, kill, weaponName,
    start() { for (const u of U) rules.spawn(u) }
  }
}
