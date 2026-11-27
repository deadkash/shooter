// Проверка уровней кампании без браузера: старт и выход на полу, от старта
// до выхода можно дойти, враги и предметы стоят на полу (не в стене), предметы
// достижимы. Враги могут быть недостижимы (снайперская миссия), но должны быть.
//   node tools/check-campaign.mjs              — все уровни
//   node tools/check-campaign.mjs basement     — один
//   node tools/check-campaign.mjs --file src/game/campaign/x.js — файл не из списка
import { LEVELS } from '../src/game/campaign/index.js'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { buildMap } from '../src/game/maps/builder.js'
import { makeWorld } from '../src/game/world.js'
import { buildNav } from '../src/game/nav.js'

const GUNS = ['pistol', 'revolver', 'smg', 'shotgun', 'sawedoff', 'rifle', 'bullpup', 'sniper']
const fileArg = process.argv.indexOf('--file')
const list = fileArg > 0 ? [(await import(pathToFileURL(resolve(process.argv[fileArg + 1])).href)).default] : LEVELS
const only = fileArg > 0 ? null : process.argv[2]
let bad = 0
for (const def of list) {
  if (only && def.id !== only) continue
  const errs = [], warn = []
  const d = buildMap(def)
  const world = makeWorld(d.bounds)
  for (const box of d.boxes) world.add(box)
  const nav = buildNav(world, d.bounds, d.killY)
  // Стоит на полу: опора под ногами в 0.3 м и не внутри коробки.
  const onFloor = (p, what) => {
    const g = world.ground(p.x, p.z, 0.3, p.y + 0.3, 0.45)
    if (Math.abs(g - p.y) > 0.3) { errs.push(`${what} (${p.x.toFixed(1)}, ${p.y}, ${p.z.toFixed(1)}): под ногами ${g === -Infinity ? 'пусто' : g.toFixed(2)}`); return false }
    if (world.headroom(p.x, p.z, 0.3, p.y, 0.45) < 1.75) { errs.push(`${what} (${p.x.toFixed(1)}, ${p.z.toFixed(1)}): в стене или под низким потолком`); return false }
    return true
  }
  if (!d.start) errs.push('нет start'); else onFloor(d.start, 'старт')
  if (!d.exit) errs.push('нет exit')
  if (!d.enemies.length) errs.push('нет врагов')
  let pathLen = 0
  if (d.start && d.exit) {
    const e = d.exit, ex = { x: (e.min[0] + e.max[0]) / 2, y: e.min[1], z: (e.min[2] + e.max[2]) / 2 }
    onFloor(ex, 'выход')
    const path = nav.path([d.start.x, d.start.y, d.start.z], [ex.x, ex.y, ex.z])
    if (!path) errs.push('от старта до выхода не дойти')
    else { let p = [d.start.x, d.start.y, d.start.z]; for (const q of path) { pathLen += Math.hypot(q[0] - p[0], q[2] - p[2]); p = q } }
  }
  const sComp = d.start ? nav.comp[nav.nearest(d.start.x, d.start.y, d.start.z)] : -1
  let unreachable = 0
  for (const en of d.enemies) {
    if (!GUNS.includes(en.gun)) errs.push(`враг: неизвестный ствол ${en.gun}`)
    if (onFloor(en, 'враг ' + en.gun) && nav.comp[nav.nearest(en.x, en.y, en.z)] !== sComp) unreachable++
  }
  for (const it of d.pickups) {
    if (![...GUNS, 'ammo', 'health', 'armor'].includes(it.kind)) errs.push(`предмет: неизвестный ${it.kind}`)
    if (onFloor(it, 'предмет ' + it.kind) && nav.comp[nav.nearest(it.x, it.y, it.z)] !== sComp) errs.push(`предмет ${it.kind} (${it.x.toFixed(1)}, ${it.z.toFixed(1)}) недостижим`)
  }
  // Со старта и с контрольных точек не должно быть видно врагов ближе 30 м —
  // иначе обстрел с порога.
  const pathTo = p => {
    const path = nav.path([d.start.x, d.start.y, d.start.z], [p.x, p.y, p.z])
    if (!path) return -1
    let len = 0, a = [d.start.x, d.start.y, d.start.z]; for (const q of path) { len += Math.hypot(q[0] - a[0], q[2] - a[2]); a = q }
    return len
  }
  const safe = (pt, what) => {
    for (const en of d.enemies) {
      const dist = Math.hypot(en.x - pt.x, en.z - pt.z)
      // Как смотрит бот: от глаз (1.55 м) на голову и грудь игрока; игрок мог
      // отойти на полметра от точки.
      const sees = dist < 30 && [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].some(([ox, oz]) => [1.5, 1.0].some(h =>
        world.sees([en.x, en.y + 1.55, en.z], [pt.x + ox, pt.y + h, pt.z + oz])))
      if (sees) errs.push(`враг ${en.gun} (${en.x.toFixed(1)}, ${en.z.toFixed(1)}) видит ${what} с ${dist.toFixed(0)} м`)
    }
  }
  if (d.start) safe(d.start, 'старт')
  // В самом начале врагов нет: первые 40 м — спокойно осмотреться.
  if (d.start) for (const en of d.enemies) {
    const dist = Math.hypot(en.x - d.start.x, en.z - d.start.z)
    if (dist < 40) errs.push(`враг ${en.gun} (${en.x.toFixed(1)}, ${en.z.toFixed(1)}) в ${dist.toFixed(0)} м от старта (нужно ≥ 40)`)
  }
  let prev = 0
  d.checkpoints.forEach((cp, i) => {
    const what = `контрольную точку ${i + 1}`
    if (!onFloor(cp, 'контрольная точка ' + (i + 1)) || !d.start) return
    const len = pathTo(cp)
    if (len < 0) { errs.push(`${what} не дойти`); return }
    if (len <= prev) errs.push(`${what}: не по порядку пути (${Math.round(len)} м ≤ ${Math.round(prev)} м)`)
    prev = len
    safe(cp, what)
  })
  if (pathLen > 300 && d.checkpoints.length < 2) warn.push(`путь ${Math.round(pathLen)} м, а контрольных точек ${d.checkpoints.length}`)
  if (unreachable && !def.killAll) warn.push(`${unreachable} врагов недостижимы (нормально только для снайперской миссии)`)
  const mark = errs.length ? '✗' : '✓'
  console.log(`${mark} ${def.id} «${def.name}» ${Math.round(d.bounds.max[0] - d.bounds.min[0])}×${Math.round(d.bounds.max[2] - d.bounds.min[2])} м, путь ${Math.round(pathLen)} м, врагов ${d.enemies.length}${unreachable ? ` (недостижимы ${unreachable})` : ''}, предметов ${d.pickups.length}, КТ ${d.checkpoints.length}, коробок ${d.boxes.length}`)
  for (const e of errs) console.log('   ✗', e)
  for (const w of warn) console.log('   !', w)
  if (errs.length) bad++
}
process.exit(bad ? 1 : 0)
