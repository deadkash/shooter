// Порт: открытая карта, закат. Базы — ангары на западе и востоке. Север —
// таможня с коридором и кабинетами и большой склад со стеллажами; середина —
// контейнерный двор (штабели в два яруса образуют проходы) с весовой в центре;
// юг — причал с портальным краном, навесы и насосная. Под причалом —
// служебная галерея (−4.2 м): из лестничной будки у каждого ангара через
// коллектор в зал под насосной, из насосной две лестницы наверх.
// Причал высокий: вода на −5.5 м, галерея сухая. Упал в воду — смерть.
// Карта зеркальна по X: всё, что строится для запада, повторяется на востоке.
const W = 100, D = 64, SEA = 72, U = -4.2

// Прямоугольник без дыр — набором полос (земля вокруг лестничных шахт).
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
  id: 'port',
  name: 'Порт',
  desc: 'Причал на закате: таможня и склад на севере, контейнерный двор, кран и насосная, под причалом — служебная галерея.',
  env: { sky: 'sunset' },
  killY: -5,
  build(b) {
    const SL = b.stairsLength(-U)
    const holes = [[6, 54 - SL, 10, 54], [90, 54 - SL, 94, 54], [44, 54 - SL, 48, 54], [52, 54 - SL, 56, 54], [26.5, 34 - SL, 30.5, 34], [69.5, 34 - SL, 73.5, 34]]
    for (const r of rectsMinus(0, 0, W, D, holes)) b.ground(r[0], r[1], r[2], r[3], 'asphalt')
    b.fence(0, 0, W, SEA)
    b.water(-5.5)
    b.box(0, -7, 62.2, W, -1, D, 'concreteDark', { kind: 'wall' })        // стенка причала
    // Ограда порта — кирпич 4 м с севера, запада и востока; юг — вода.
    b.wall(0, 0, W, 0.6, 0, 4, 'brick')
    b.wall(0, 0, 0.6, D, 0, 4, 'brick'); b.wall(W - 0.6, 0, W, D, 0, 4, 'brick')

    const mx = x => W - x                     // зеркало по X
    for (const side of [0, 1]) {
      const X = x => side ? mx(x) : x
      const box = (x0, y0, z0, x1, y1, z1, m, o) => b.box(X(x0), y0, z0, X(x1), y1, z1, m, o)
      const wl = (ax, az, bx, bz, o) => b.wallLine(X(ax), az, X(bx), bz, o)
      // Комната в западной системе координат: на востоке двери n/s отражаются, e ↔ w.
      const room = (x0, z0, x1, z1, o) => {
        if (!side) return b.room(x0, z0, x1, z1, o)
        const w = x1 - x0, d = o.doors || {}, flip = l => (l || []).map(([at, dw, ...r]) => [w - at - dw, dw, ...r])
        return b.room(mx(x1), z0, mx(x0), z1, { ...o, doors: { n: flip(d.n), s: flip(d.s), e: d.w, w: d.e } })
      }
      const cont = (x, z, dir, c1, c2) => {
        b.container(X(x), z, dir, c1)
        if (!c2) return
        const c = b.container(X(x), z, dir, c2, 2.6)
        b.box(c.min[0], 5.2, c.min[2], c.max[0], 5.25, c.max[2], null, { kind: 'ceiling', ray: false })   // на верх не встать
      }
      const team = side ? 'b' : 'a', face = side ? 'w' : 'e'

      // База: ангар 15×20, ворота во двор, дверь к таможне и в лестничную будку.
      room(0.75, 22, 16, 42, { h: 5.5, wall: 'metal', floor: 'concreteDark', doors: { e: [[8, 4, 3.4]], n: [[2.25, 3]], s: [[5.55, 3.4]] } })
      for (let i = 0; i < 8; i++) b.spawn(team, X(4 + (i % 2) * 5), 24.5 + (i >> 1) * 5, 0, face)
      b.crateStack(X(14), 24, 2); b.crate(X(14), 40); b.block(X(6), 33, 'z')

      // Лестничная будка: вниз, в галерею. Стенки шахты — до перил над полом.
      room(0.75, 42, 10, 54, { h: 3.4, wall: 'brick', floorSlab: false, doors: { n: [[5.25, 3.4]] } })
      box(5.85, U, 54 - SL, 6.15, 1, 54, 'concreteBand', { kind: 'wall' })
      box(9.85, U, 54 - SL, 10.15, 0, 54, 'concreteBand', { kind: 'wall' })
      b.stairs(X(8), 54, 'n', 3.7, U, 0)
      b.crate(X(3), 52); b.barrel(X(2.5), 44.5)

      // Таможня: коридор с кабинетами по сторонам.
      room(0.75, 0.75, 26, 18, { h: 3.6, wall: 'plaster', floor: 'tile', doors: { e: [[8.75, 3]], s: [[6, 3], [19, 3], [2, 2, 2.2, 1], [12, 2, 2.2, 1]] } })
      const P = { y1: 3.6, mat: 'plaster', t: 0.2 }
      wl(0.75, 8.5, 26, 8.5, { ...P, gaps: [[2.5, 4.5], [11, 13], [19, 21]] })          // коридор: z 8.5..12.5
      wl(0.75, 12.5, 26, 12.5, { ...P, gaps: [[3, 5], [14, 16.5], [21.5, 23.5]] })
      wl(9, 0.75, 9, 8.5, P); wl(17, 0.75, 17, 8.5, P); wl(13, 12.5, 13, 18, P)
      b.block(X(5), 4, 'x'); b.crate(X(13), 3); b.crate(X(22), 6.5)
      b.block(X(7), 15.5, 'x'); b.crate(X(20), 16.5); b.crate(X(24.5), 14)

      // Склад: ворота с торцов, двери во двор, стеллажи поперёк.
      b.box(X(36 - 0.45), 0, 3, X(36 + 0.45), 4.5, 10.5, 'metal', { kind: 'metal' })
      b.box(X(44 - 0.45), 0, 6, X(44 + 0.45), 4.5, 14, 'metal', { kind: 'metal' })
      b.crateStack(X(40), 4, 2); b.crate(X(32.5), 13.5); b.crate(X(47), 9)

      // Контейнерный двор: штабели в два яруса — стенки проходов.
      cont(22, 32, 'z', side ? 'blue' : 'red', side ? 'green' : 'orange')
      cont(27, 22, 'x', side ? 'red' : 'blue', side ? 'orange' : 'green')
      cont(34, 29, 'z', side ? 'green' : 'red', side ? 'blue' : 'red')
      cont(40, 38, 'z', side ? 'orange' : 'blue', side ? 'red' : 'green')
      cont(28, 40.5, 'x', side ? 'green' : 'orange')
      cont(40, 20.5, 'z', side ? 'blue' : 'red')
      b.crate(X(19), 25); b.crate(X(25), 36.5); b.barrel(X(36), 37); b.barrel(X(36.8), 37.7); b.sandbags(X(44), 30, 'z', 2.4)

      // Навес у причала: стены с проёмами и окнами.
      room(18, 44, 36, 52, {
        h: 4.5, wall: 'brickDark', floor: 'concrete',
        doors: { n: [[2, 4], [12, 4]], s: [[7, 4], [1.5, 2, 2.4, 1.1], [14.5, 2, 2.4, 1.1]], w: [[2, 4]], e: [[2, 4]] }
      })
      b.crateStack(X(23), 47, 2); b.crate(X(31), 49.5); b.block(X(27), 46.5, 'x')

      // Причал: контейнеры вразбежку, ящики, тумбы у кромки.
      cont(24, 56.5, 'z', side ? 'red' : 'blue')
      b.crateStack(X(39.5), 53, 2); b.crateStack(X(42), 40, 2)
      cont(30.5, 60.5, 'z', side ? 'orange' : 'green')
      b.crate(X(14), 57); b.crateStack(X(18), 61.5, 2)
      for (const px of [10, 22, 36, 46]) b.pillar(X(px), 63.4, 0, 0.7, 0.5, 'steel')

      // Кран: лестница на площадку, ноги, перила.
      b.stairs(X(42 - b.stairsLength(4.5)), 59.5, face, 2, 0, 4.5, { mat: 'steel' })
      b.pillar(X(42.5), 57, 0, 10, 1, 'yellow'); b.pillar(X(42.5), 62, 0, 10, 1, 'yellow')
      b.railing(X(42), 56.5, X(42), 58.5, 4.5); b.railing(X(42), 60.5, X(42), 62.5, 4.5)
      b.crate(X(45), 61.4, 1.2, 4.5)

      // ——— служебная галерея (−4.2 м) ———
      room(6, 54, 22, 60, { y: U, h: 2.9, wall: 'concrete', floor: 'concreteDark', doors: { n: [[0.15, 3.7]], e: [[0, 6]] } })
      room(22, 50, 38, 62, { y: U, h: 2.9, wall: 'concrete', floor: 'concreteDark', doors: { w: [[4, 6]], e: [[8, 3]], n: [[4.5, 4]] } })
      // Дренажный коллектор на север, под контейнерный двор: люк с лестницей наверх.
      room(26.5, 26, 30.5, 50, { y: U, h: 2.9, wall: 'concrete', floor: 'concreteDark', ceiling: false, doors: { s: [[0, 4]] } })
      b.ceiling(X(side ? 30.5 : 26.5), 34, X(side ? 26.5 : 30.5), 50, U + 2.9)
      for (const z of [38, 46]) b.lamp(X(28.5), U + 2.9, z)
      b.lamp(X(28.5), 3, 30)
      b.stairs(X(28.5), 34, 'n', 3.7, U, 0)
      box(26.35, 0, 34 - SL, 26.65, 1, 34, 'concreteBand', { kind: 'wall' }); box(30.35, 0, 34 - SL, 30.65, 1, 34, 'concreteBand', { kind: 'wall' })
      box(26.35, 0, 33.85, 30.65, 1, 34.15, 'concreteBand', { kind: 'wall' })
      for (const z of [55, 59.5]) box(26, U, z - 0.5, 34, U + 1.2, z + 0.5, 'steel', { kind: 'metal' })   // трубы
      box(29.6, U, 56.5, 30.4, U + 2.9, 61.8, 'concrete', { kind: 'wall' }); b.crate(X(36.5), 53.5, 1.2, U); b.crate(X(24), 60.5, 1.2, U)
      // Стенки шахт насосной.
      box(43.85, U, 54 - SL, 44.15, 1, 54, 'concreteBand', { kind: 'wall' })
      box(47.85, U, 54 - SL, 48.15, 1, 54, 'concreteBand', { kind: 'wall' })
      b.crate(X(40), 60.5, 1.2, U); b.block(X(45), 59, 'x', 2.4, U)
    }

    // Склад на севере 40×15: ворота с запада и востока, две двери во двор, окна.
    b.room(30, 0.75, 70, 16, {
      h: 6.5, wall: 'metal', floor: 'concrete',
      doors: { w: [[6, 4, 4]], e: [[6, 4, 4]], s: [[9, 4, 3.2], [27, 4, 3.2]], n: [[6, 3, 5, 3.6], [18.5, 3, 5, 3.6], [31, 3, 5, 3.6]] }
    })
    b.box(29.6, 6.8, 0.4, 70.4, 7.1, 16.4, 'roof', { kind: 'ceiling' })
    b.crateStack(50, 5, 2); b.crate(50, 12)

    // Весовая в центре двора: насквозь, но через перегородку.
    b.room(45, 24, 55, 34, { h: 3.6, wall: 'plaster', floor: 'tile', doors: { w: [[1.5, 3]], e: [[1.5, 3]], s: [[3.5, 3]], n: [[0.5, 2, 2.2, 1], [7.5, 2, 2.2, 1]] } })
    b.wallLine(50, 24, 50, 30, { y1: 3.6, mat: 'plaster', t: 0.2 })
    b.block(47, 31.5, 'x', 2); b.crate(53, 31)
    b.container(50, 39.5, 'x', 'blue'); b.container(50, 39.5, 'x', 'red', 2.6)
    b.crate(50, 20)

    // Насосная над лестницами в галерею.
    b.room(42, 42, 58, 54, { h: 4.2, wall: 'brick', floorSlab: false, doors: { n: [[6.5, 3]], w: [[0.4, 3]], e: [[0.4, 3]] } })
    b.box(41.6, 4.5, 41.6, 58.4, 4.8, 54.4, 'roof', { kind: 'ceiling' })
    b.stairs(46, 54, 'n', 3.7, U, 0); b.stairs(54, 54, 'n', 3.7, U, 0)
    b.box(48.3, 0, 47, 51.7, 1.4, 53.6, 'steel', { kind: 'metal' })           // насос между шахтами
    // Зал галереи под насосной.
    b.room(38, 54, 62, 62, { y: U, h: 2.9, wall: 'concrete', floor: 'concreteDark', doors: { w: [[4, 3]], e: [[4, 3]], n: [[6.15, 3.7], [14.15, 3.7]] } })
    b.pillar(50, 58, U, U + 2.9, 0.8, 'concrete')

    // Портальный кран над причалом: площадка 16×6 на 4.5 м.
    b.floor(42, 56.5, 58, 62.5, 4.5, 'grating')
    b.railing(42, 56.5, 58, 56.5, 4.5); b.railing(42, 62.5, 58, 62.5, 4.5)
    b.block(50, 59.5, 'z', 2.4, 4.5)
    b.lamp(46, 4.2, 59.5); b.lamp(54, 4.2, 59.5)
    b.container(50, 57.6, 'x', 'green')                                      // под краном
    const top = { kind: 'ceiling' }
    b.box(41.8, 10, 56.5, 58.2, 11, 57.5, 'yellow', top); b.box(41.8, 10, 61.5, 58.2, 11, 62.5, 'yellow', top)
    b.box(48, 10, 57.5, 52, 11.2, 61.5, 'metal', top)
    b.box(47, 7.5, 58, 53, 9.5, 61, 'metal', top)
    b.box(49.2, 10.3, 62.5, 50.8, 11, SEA, 'yellow', top)

    // Судно у причала — декорация за оградой.
    b.box(6, -6, 74, 74, 3, 82, 'metal', top)
    for (const [x, z, m] of [[20, 78, 'containerOrange'], [34, 77.5, 'containerGreen'], [52, 78, 'containerRed']]) b.boxAt(x, z, 6, 2.6, 2.44, m, 3, top)
  }
}
