// Бункер: два уровня бетонных коридоров. Верхний (0 м) — базы, северное и
// южное крыло; нижний (−4.2 м) — насосный зал в два света под серединой карты.
// Схема 31×23 клетки по 3 м: левая половина зеркалится по X (база A — запад,
// B — восток), верхние ряды — по Z. Схема режется на сетки: запад и восток —
// верхний уровень целиком, середина — северная и южная полосы наверху, между
// ними нижний уровень. В нижний ведут шесть лестниц: из коридоров баз
// (средний путь) и из казарм на флангах (связки между путями).
const C = 3, LOW = -4.2, H = 3.6
const HALF = [
  '################',
  '#.....##...#...p',
  '#.c......#......',
  '#...C.##.###....',
  '#.....##.###..c.',
  '###.####.###.###',
  '##..###..###.###',
  '##.####.####.###',
  '#A..A##.####.###',
  '#....##.####....',
  '#A..A#...####.p.',
  '#......#.......#'
]
const TOP = HALF.map(r => r + [...r.slice(0, 15)].reverse().join('').replace(/A/g, 'B'))
const ROWS = [...TOP, ...TOP.slice(0, 11).reverse()]

// Прямоугольник без дыр — набором полос (для перекрытия над нижним уровнем).
function rectsMinus(x0, z0, x1, z1, holes) {
  const xs = [...new Set([x0, x1, ...holes.flatMap(h => [h[0], h[2]])])].filter(x => x >= x0 && x <= x1).sort((p, q) => p - q)
  const out = []
  for (let i = 0; i < xs.length - 1; i++) {
    const a = xs[i], c = xs[i + 1]
    const cut = holes.filter(h => h[0] < c && h[2] > a).map(h => [h[1], h[3]]).sort((p, q) => p[0] - q[0])
    let z = z0
    for (const [h0, h1] of cut) { if (h0 > z) out.push([a, z, c, h0]); z = Math.max(z, h1) }
    if (z < z1) out.push([a, z, c, z1])
  }
  return out
}

export default {
  id: 'bunker',
  name: 'Бункер',
  desc: 'Два уровня бетонных коридоров: казармы на флангах и насосный зал внизу, куда ведут шесть лестниц.',
  env: { sky: null, fog: ['#0b0e11', 18, 70], hemi: ['#8a9bb0', '#2a2622', 0.6], exposure: 1.15 },
  build(b) {
    const cut = (c0, c1, r0, r1) => ROWS.slice(r0, r1 + 1).map(r => r.slice(c0, c1 + 1))
    const up = { cell: C, h: H }
    b.grid(cut(0, 9, 0, 22), { ...up, x0: 0, z0: 0 })                 // запад
    b.grid(cut(21, 30, 0, 22), { ...up, x0: 21 * C, z0: 0 })          // восток
    b.grid(cut(10, 20, 0, 5), { ...up, x0: 10 * C, z0: 0 })           // северная полоса
    b.grid(cut(10, 20, 17, 22), { ...up, x0: 10 * C, z0: 17 * C })    // южная полоса
    // Нижний уровень: стены до верхнего потолка, перекрытие — кроме лестниц и зала.
    const lx0 = 10 * C, lx1 = 21 * C, lz0 = 6 * C, lz1 = 17 * C
    b.grid(cut(10, 20, 6, 16), { cell: C, x0: lx0, z0: lz0, y: LOW, h: H - LOW, ceiling: false, wall: 'concrete', floor: 'concreteDark' })
    b.ceiling(lx0, lz0, lx1, lz1, H)
    const SL = b.stairsLength(-LOW)
    const wells = [
      [lx0, 33, lx0 + 3 * C, 36], [lx1 - 3 * C, 33, lx1, 36],          // из коридоров баз
      [36, lz0, 39, lz0 + 3 * C], [54, lz0, 57, lz0 + 3 * C],          // с севера
      [36, lz1 - 3 * C, 39, lz1], [54, lz1 - 3 * C, 57, lz1]           // с юга
    ]
    const hall = [39, 27, 54, 42]
    for (const r of rectsMinus(lx0, lz0, lx1, lz1, [...wells, hall])) b.ceiling(r[0], r[1], r[2], r[3], -0.3)
    b.stairs(lx0 + SL, 34.5, 'w', 3, LOW, 0); b.stairs(lx1 - SL, 34.5, 'e', 3, LOW, 0)
    for (const x of [37.5, 55.5]) { b.stairs(x, lz0 + SL, 'n', 3, LOW, 0); b.stairs(x, lz1 - SL, 's', 3, LOW, 0) }
    for (const w of wells) b.lamp((w[0] + w[2]) / 2, H, (w[1] + w[3]) / 2)
    b.autoLamps(hall[0], hall[1], hall[2], hall[3], H, 7.5)
    for (const x of [37.5, 55.5]) for (const z of [28.5, 40.5]) b.lamp(x, -0.3, z)
    // Зал: трубы и насосы — укрытия.
    b.block(42.5, 30.5, 'z'); b.block(50.5, 38.5, 'z'); b.crate(42, 39.5); b.crate(51, 29.5)

    // Лампы в коридорах, куда не попала сетка ламп.
    const lit = [...b.data.lamps]
    for (let r = 0; r < ROWS.length; r++) for (let c = 0; c < ROWS[r].length; c++) {
      if ('#cCp'.includes(ROWS[r][c])) continue
      const low = c >= 10 && c <= 20 && r >= 6 && r <= 16
      if (low) continue
      const x = (c + 0.5) * C, z = (r + 0.5) * C
      if (lit.some(l => l.y > 0 && Math.hypot(l.x - x, l.z - z) < 5)) continue
      b.lamp(x, H, z); lit.push({ x, y: H, z })
    }

    for (const s of b.data.spawns.a) s.yaw = -Math.PI / 2
    for (const s of b.data.spawns.b) s.yaw = Math.PI / 2
  }
}
