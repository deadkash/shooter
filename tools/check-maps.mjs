// Проверка карт без браузера: собрать, построить навигацию, убедиться, что
// у обеих команд есть точки появления, они стоят на полу, не в стене, и от
// базы A до базы B можно дойти.
//   node tools/check-maps.mjs            — все карты из списка
//   node tools/check-maps.mjs yard       — одна из списка
//   node tools/check-maps.mjs --file src/game/maps/port.js — файл, ещё не в списке
import { MAPS as LIST } from '../src/game/maps/index.js'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { buildMap } from '../src/game/maps/builder.js'
import { makeWorld } from '../src/game/world.js'
import { buildNav } from '../src/game/nav.js'

const fileArg = process.argv.indexOf('--file')
const MAPS = fileArg > 0 ? [(await import(pathToFileURL(resolve(process.argv[fileArg + 1])).href)).default] : LIST
const only = fileArg > 0 ? null : process.argv.slice(2).find(a => !a.startsWith('--'))
let bad = 0
for (const def of MAPS) {
  if (only && def.id !== only) continue
  const t0 = performance.now()
  const data = buildMap(def)
  const world = makeWorld(data.bounds)
  for (const b of data.boxes) world.add(b)
  const nav = buildNav(world, data.bounds, data.killY)
  const errs = []
  const size = [data.bounds.max[0] - data.bounds.min[0], data.bounds.max[2] - data.bounds.min[2]].map(v => v.toFixed(0)).join('×')
  for (const team of ['a', 'b']) {
    const sp = data.spawns[team]
    if (sp.length < 7) errs.push(`команда ${team}: точек появления ${sp.length} (нужно ≥ 7 — команды до 7×7)`)
    for (const s of sp) {
      const g = world.ground(s.x, s.z, 0.35, s.y + 0.3, 0.45)
      if (Math.abs(g - s.y) > 0.31) errs.push(`${team} (${s.x.toFixed(1)}, ${s.z.toFixed(1)}): пол на ${g.toFixed(2)}, а точка на ${s.y}`)
      if (world.headroom(s.x, s.z, 0.35, g) < 1.8) errs.push(`${team} (${s.x.toFixed(1)}, ${s.z.toFixed(1)}): в стене или под потолком`)
    }
  }
  const a = data.spawns.a[0], b = data.spawns.b[0]
  if (a && b) {
    const p = nav.path([a.x, a.y, a.z], [b.x, b.y, b.z])
    if (!p) errs.push('от базы A до базы B нет пути')
    else console.log(`  путь A→B: ${p.length} точек`)
  }
  // Большие области, куда не дойти от базы A, — отрезанные куски карты.
  // (Маленькие — верх ящиков и блоков: туда только прыжком, это нормально.)
  if (a) {
    const home = nav.comp[nav.nearest(a.x, a.y, a.z)]
    const counts = {}
    for (let i = 0; i < nav.count; i++) counts[nav.comp[i]] = (counts[nav.comp[i]] || 0) + 1
    for (const [c, n] of Object.entries(counts)) if (+c !== home && n >= 100) {
      const i = nav.comp.indexOf(+c)
      errs.push(`отрезанная область ${(n * 0.25).toFixed(0)} м² у (${nav.X[i].toFixed(1)}, ${nav.Y[i].toFixed(1)}, ${nav.Z[i].toFixed(1)})`)
    }
  }
  // Глаза в стене: там, где можно стоять, на высоте глаз (1.62 м) не должно
  // быть видимой коробки — иначе экран чёрный.
  {
    let bad = 0, where = null
    for (let i = 0; i < nav.count; i += 3) {
      const x = nav.X[i], y = nav.Y[i] + 1.62, z = nav.Z[i]
      if (world.headroom(x, z, 0.3, nav.Y[i]) < 1.75) continue
      if (data.boxes.some(q => q.mat && x > q.min[0] && x < q.max[0] && z > q.min[2] && z < q.max[2] && y > q.min[1] && y < q.max[1])) { bad++; where ??= [x, nav.Y[i], z] }
    }
    if (bad) errs.push(`глаза внутри видимой коробки в ${bad} точках, напр. (${where.map(v => v.toFixed(1)).join(', ')})`)
  }
  // ——— планировка ———
  // Маршруты: сколько разных путей от базы до базы — найденный путь
  // перекрываем (всё в 5 м от него, кроме баз) и ищем снова.
  let routes = 0
  if (a && b) {
    const blocked = new Uint8Array(nav.count)
    for (let k = 0; k < 4; k++) {
      const p = nav.path([a.x, a.y, a.z], [b.x, b.y, b.z], blocked)
      if (!p) break
      routes++
      for (let i = 0; i < nav.count; i++) {
        if (blocked[i]) continue
        const x = nav.X[i], y = nav.Y[i], z = nav.Z[i]
        if (Math.hypot(x - a.x, z - a.z) < 12 || Math.hypot(x - b.x, z - b.z) < 12) continue
        for (let q = 0; q < p.length; q += 2) if (Math.abs(p[q][1] - y) < 2.5 && Math.hypot(p[q][0] - x, p[q][2] - z) < 5) { blocked[i] = 1; break }
      }
    }
  }
  // Открытость: из ~500 точек пола — какая доля пар в пределах 60 м видит
  // друг друга (глаза 1.5 м → грудь 1.2 м), и самый длинный прострел.
  const S = [], step = Math.max(1, Math.floor(nav.count / 500))
  for (let i = 0; i < nav.count; i += step) S.push(i)
  let pairs = 0, vis = 0, longest = 0
  for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) {
    const p = S[i], q = S[j], d = Math.hypot(nav.X[p] - nav.X[q], nav.Z[p] - nav.Z[q])
    if (d > 60 || d < 3) continue
    pairs++
    if (world.sees([nav.X[p], nav.Y[p] + 1.5, nav.Z[p]], [nav.X[q], nav.Y[q] + 1.2, nav.Z[q]])) { vis++; longest = Math.max(longest, d) }
  }
  // Под крышей: доля пола, над которым в 8 м есть перекрытие (здания,
  // тоннели, подземные ходы).
  let covered = 0
  for (const i of S) if (world.headroom(nav.X[i], nav.Z[i], 0.3, nav.Y[i]) < 8) covered++
  // Под землёй: пол ниже 1.5 м от уровня баз — подземные ходы.
  const base = a ? a.y : 0
  let under = 0
  for (const i of S) if (nav.Y[i] < base - 1.5) under++
  const open = pairs ? vis / pairs : 0, cov = covered / S.length, und = under / S.length
  console.log(`  планировка: маршрутов ${routes}, открытость ${(open * 100).toFixed(0)}%, прострел до ${longest.toFixed(0)} м, под крышей ${(cov * 100).toFixed(0)}%, под землёй ${(und * 100).toFixed(0)}%`)
  if (process.argv.includes('--strict')) {
    if (routes < 3) errs.push(`маршрутов между базами ${routes} (нужно ≥ 3)`)
    if (open > 0.12) errs.push(`открытость ${(open * 100).toFixed(0)}% (нужно ≤ 12%)`)
    if (cov < 0.4) errs.push(`под крышей ${(cov * 100).toFixed(0)}% (нужно ≥ 40%)`)
    if (und < 0.08) errs.push(`под землёй ${(und * 100).toFixed(0)}% (нужно ≥ 8%)`)
  }
  console.log(`${errs.length ? '✗' : '✓'} ${def.id} «${def.name}» ${size} м, коробок ${data.boxes.length}, ламп ${data.lamps.length}, точек навигации ${nav.count}, областей ${nav.comps}, ${(performance.now() - t0).toFixed(0)} мс`)
  for (const e of errs) console.log('    ' + e)
  bad += errs.length ? 1 : 0
}
process.exit(bad ? 1 : 0)
