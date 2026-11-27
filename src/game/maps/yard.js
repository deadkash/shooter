// Двор: день, под открытым небом. Квартал складов и мастерских, схема —
// клетки по 2 м (# — кирпичный корпус, M — стена склада, = — проход под
// крышей, B — склад-база, пробел — контора, её строим отдельно). Левая
// половина схемы зеркалится по X: база A — запад, B — восток.
// Три пути: север — пустырь, улица с контейнерами и гараж в центре; середина —
// двор с сараем, арки проходной и двухэтажная контора; юг — теплотрасса под
// землёй (−4.5 м) из подвала каждой базы через коллектор в насосную под
// центром. Из насосной лестница наверх — в южный проулок. Связки: проулок и
// мастерская между улицей и двором, южный проулок между двором и насосной.
const W = 100, D = 76, C = 2, U = -4.5
const HALF = [
  '#########################',
  '#.......#..........######',
  '#.......#..........#=====',
  '#.......#..........#=====',
  '#..................======',
  '#..................======',
  '#.......#..........#=====',
  '#.......#..........######',
  '##..#######..##..########',
  '#.......###..#====#######',
  '#.......###..=====#######',
  '#.......###..#====#######',
  '#.......###..##..########',
  '#MMM..MMM........########',
  '#BBBBBBBM........##..####',
  '#BBBBBBBM........==..    ',
  '#BBBBBBBM..###...==..    ',
  '#BBBBBBBM..###...##..    ',
  '#BBBBBBB...###...##..    ',
  '#BBBBBBB...###...##..    ',
  '#BBBBBBBM..###...##..    ',
  '#BBBBBBBM........==..    ',
  '#BBBBBBBM........==..    ',
  '#BBBBBBBM........##......',
  '#MMM==MMM........##......',
  '####==#####..######......',
  '####==#......##..........',
  '####==#......##..........',
  '####==#............##....',
  '####==#............##....',
  '########################=',
  '########################=',
  '########################=',
  '########################=',
  '#########################',
  '#########################',
  '#########################',
  '#########################'
]
const ROWS = HALF.map(r => r + [...r].reverse().join(''))

// Клетки одного знака — прямоугольниками (полосы рядов, одинаковые — слиты).
function rects(ch) {
  const out = []
  let open = new Map()
  for (let r = 0; r < ROWS.length; r++) {
    const next = new Map(), row = ROWS[r]
    for (let c = 0; c < row.length; c++) {
      if (row[c] !== ch) continue
      let e = c
      while (row[e + 1] === ch) e++
      const k = c + ',' + e, q = open.get(k) || [c, r, e, r]
      if (!open.has(k)) out.push(q)
      q[3] = r; next.set(k, q); c = e
    }
    open = next
  }
  return out.map(([c0, r0, c1, r1]) => [c0 * C, r0 * C, (c1 + 1) * C, (r1 + 1) * C])
}
// Прямоугольник без дыр — набором полос.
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
  id: 'yard',
  name: 'Двор',
  desc: 'Днём, под открытым небом: улица с гаражом, двор с конторой в два этажа и теплотрасса под землёй между подвалами баз.',
  env: { sky: 'day' },
  build(b) {
    const SL = b.stairsLength(-U)
    // Шахты лестниц вниз: из подвалов баз и в центре — из насосной.
    const holes = [[8, 60 - SL, 12, 60], [88, 60 - SL, 92, 60], [48, 60, 52, 60 + SL]]
    for (const r of rectsMinus(0, 0, W, D, holes)) b.ground(r[0], r[1], r[2], r[3], 'asphalt')
    b.fence(0, 0, W, D)

    // ——— корпуса, склады, навесы по схеме ———
    const top = { kind: 'ceiling' }
    for (const [x0, z0, x1, z1] of rects('#')) { b.box(x0, 0, z0, x1, 4.5, z1, 'brick', { kind: 'wall' }); b.box(x0, 4.5, z0, x1, 4.8, z1, 'roof', top) }
    for (const [x0, z0, x1, z1] of rects('M')) { b.box(x0, 0, z0, x1, 5.6, z1, 'metal', { kind: 'metal' }); b.box(x0, 5.6, z0, x1, 5.9, z1, 'roof', top) }
    for (const [x0, z0, x1, z1] of rects('=')) { b.ceiling(x0, z0, x1, z1, 4, 'concrete'); b.autoLamps(x0, z0, x1, z1, 4, 6) }
    for (const [x0, z0, x1, z1] of rects('B')) {
      b.floor(x0, z0, x1, z1, 0, 'concreteDark')
      b.ceiling(x0, z0, x1, z1, 5, 'ceiling'); b.box(x0, 5.3, z0, x1, 5.6, z1, 'roof', top)
      b.autoLamps(x0, z0, x1, z1, 5, 7)
    }

    const mx = x => W - x                     // зеркало по X
    for (const side of [0, 1]) {
      const X = x => side ? mx(x) : x
      const box = (x0, y0, z0, x1, y1, z1, m, o) => b.box(X(x0), y0, z0, X(x1), y1, z1, m, o)
      const team = side ? 'b' : 'a', face = side ? 'w' : 'e'

      // База: склад 14×20, ворота к двору, дверь на север и лестница в подвал.
      for (let i = 0; i < 8; i++) b.spawn(team, X(4.5 + (i % 2) * 6), 30.5 + (i >> 1) * 5, 0, face)
      b.crateStack(X(14.5), 29.5, 2); b.crate(X(14.5), 46.5); b.block(X(9), 42, 'x')

      // Лестница из подвала базы вниз, к теплотрассе.
      b.stairs(X(10), 60, 'n', 3.7, U, 0)
      box(7.85, U, 60 - SL, 8.15, 0, 60, 'concreteBand', { kind: 'wall' })
      box(11.85, U, 60 - SL, 12.15, 0, 60, 'concreteBand', { kind: 'wall' })

      // Пустырь и улица (север): контейнеры поперёк — не прострелить.
      b.container(X(8), 6, 'x', side ? 'blue' : 'red')
      b.container(X(12), 13.5, 'x', side ? 'green' : 'orange'); b.crate(X(4), 12)
      b.container(X(28), 10, 'z', side ? 'red' : 'blue')
      b.container(X(22), 4.5, 'x', side ? 'orange' : 'green')
      b.container(X(34), 14, 'x', side ? 'green' : 'blue')
      b.crate(X(33), 4); b.barrel(X(19.5), 14.5); b.barrel(X(20.3), 13.7)
      // Гараж: штабели между воротами.
      b.crateStack(X(44), 7, 2); b.crate(X(47), 11.5); b.barrel(X(42), 12.5)
      // Двор перед базой и мастерская.
      b.crate(X(14), 20); b.block(X(6), 23, 'x'); b.crate(X(32), 19); b.block(X(29), 21, 'z')

      // Двор с сараем: низкие укрытия.
      b.block(X(20), 30, 'z'); b.crate(X(32), 28); b.sandbags(X(31), 38, 'z', 3)
      b.crate(X(20.5), 45); b.container(X(29), 46, 'z', side ? 'blue' : 'orange')
      // Проулок у конторы.
      b.crate(X(39.5), 30); b.block(X(40), 49, 'x', 2)
      // Южный проулок.
      b.crate(X(16), 55); b.crateStack(X(23), 58.5, 2); b.block(X(34), 53, 'x'); b.crate(X(45), 52.5)

      // ——— теплотрасса (−4.5 м) ———
      // Ход от подвала базы и коллектор с трубами.
      b.room(X(side ? 24 : 8), 60, X(side ? 8 : 24), 64, { y: U, h: 3.2, wall: 'concrete', floor: 'concreteDark', doors: { n: [[side ? 12.15 : 0.15, 3.7]], [side ? 'w' : 'e']: [[0, 4]] } })
      b.room(X(side ? 42 : 24), 58, X(side ? 24 : 42), 70, {
        y: U, h: 3.2, wall: 'concrete', floor: 'concreteDark',
        doors: side ? { e: [[2, 4]], w: [[6, 3]] } : { w: [[2, 4]], e: [[6, 3]] }
      })
      for (const z of [61.5, 66.5]) box(29.5, U, z - 0.5, 36.5, U + 1.2, z + 0.5, 'steel', { kind: 'metal' })   // трубы
      b.pillar(X(33), 64, U, U + 3.2, 0.8, 'concrete'); b.crate(X(39), 59.5, 1.2, U); b.crate(X(26), 68.5, 1.2, U)
      // Насосная: половина по эту сторону лестницы.
      box(47.85, U, 60, 48.15, 0, 60 + SL, 'concreteBand', { kind: 'wall' })
      b.crate(X(45), 58, 1.2, U); b.block(X(45), 66, 'z', 2.4, U)
    }

    // Насосная под центром 16×16: из неё лестница наверх, в южный проулок.
    b.room(42, 56, 58, 72, { y: U, h: 3.2, wall: 'concrete', floor: 'concreteDark', ceiling: false, doors: { w: [[8, 3]], e: [[8, 3]] } })
    for (const r of rectsMinus(42, 56, 58, 72, [holes[2]])) b.ceiling(r[0], r[1], r[2], r[3], U + 3.2)
    b.stairs(50, 60 + SL, 'n', 3.7, U, 0)
    b.autoLamps(42, 56, 58, 72, U + 3.2, 8)
    b.lamp(50, 4, 64)
    b.container(50, 53.5, 'z', 'green')                              // поперёк южного проулка

    // ——— контора в центре: 16×16, два этажа ———
    const cx0 = 42, cx1 = 58, cz0 = 30, cz1 = 46
    b.floor(cx0, cz0, cx1, cz1, 0.15, 'tile', 0.15)
    b.wallLine(cx0, cz0, cx1, cz0, { y1: 4, mat: 'plaster' })
    b.wallLine(cx0, cz1, cx1, cz1, { y1: 4, mat: 'plaster', gaps: [[6.5, 9.5, 2.5]] })
    b.wallLine(cx0, cz0, cx0, cz1, { y1: 4, mat: 'plaster', gaps: [[7, 10, 2.5]] })
    b.wallLine(cx1, cz0, cx1, cz1, { y1: 4, mat: 'plaster', gaps: [[7, 10, 2.5]] })
    b.wallLine(50, cz0 + 4, 50, cz1 - 4.5, { y1: 4, mat: 'plaster' })           // перегородка
    b.crate(46, 42, 1.3); b.crate(54, 42, 1.3)
    // Лестница наверх вдоль северной стены, над ней проём в перекрытии.
    b.stairs(44, 32, 'e', 2.2, 0.15, 4.15)
    const sl = b.stairsLength(4)
    b.floor(cx0, cz0 + 3.4, cx1, cz1, 4.15, 'planks')
    b.floor(44 + sl, cz0, cx1, cz0 + 3.4, 4.15, 'planks')
    b.box(cx0, 4.15, cz0 + 3.4, 44 + sl, 5.2, cz0 + 3.5, 'steel', { kind: 'railing' })
    // Второй этаж: окна во все стороны (подоконник 1 м).
    const win = [[1.5, 4.5, 2.2, 1], [6.5, 9.5, 2.2, 1], [11.5, 14.5, 2.2, 1]]
    b.wallLine(cx0, cz0, cx1, cz0, { y0: 4.15, y1: 7.4, mat: 'plaster' })
    b.wallLine(cx0, cz1, cx1, cz1, { y0: 4.15, y1: 7.4, mat: 'plaster', gaps: win })
    b.wallLine(cx0, cz0, cx0, cz1, { y0: 4.15, y1: 7.4, mat: 'plaster', gaps: win })
    b.wallLine(cx1, cz0, cx1, cz1, { y0: 4.15, y1: 7.4, mat: 'plaster', gaps: win })
    b.ceiling(cx0, cz0, cx1, cz1, 7.4, 'ceiling', 0.1)
    b.box(cx0 - 0.4, 7.5, cz0 - 0.4, cx1 + 0.4, 7.8, cz1 + 0.4, 'roof', top)
    b.autoLamps(cx0, cz0, cx1, cz1, 3.85, 8)
    b.autoLamps(cx0, cz0, cx1, cz1, 7.4, 8)
    b.crate(46, 37, 1.2, 4.15); b.crate(54, 40, 1.2, 4.15); b.block(50, 43, 'x', 2.4, 4.15)
  }
}
