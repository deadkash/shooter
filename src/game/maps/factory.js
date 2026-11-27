// Завод: пасмурно. Базы — кирпичные гаражи на западе и востоке. Три пути:
//   север — рельсовый двор: контейнеры, вагон и труба котельной, внутренний
//           забор с калитками делит его на три части;
//   центр — двор перед гаражом и цех 40×30: две калитки в торце, перегородка,
//           компрессорная посередине, галереи на 5 м и мостик поперёк цеха;
//   юг   — двор с баками и двухэтажная диспетчерская.
// Под землёй (−4.5 м) — коллектор: из каждого гаража тоннель идёт под цех в
// насосную; поперёк него — два служебных хода с севера на юг (лестницы в
// будках на рельсовом и южном дворах), а из насосной — лестница в компрессорную.
// Карта зеркальна по X: всё, что строится для запада, повторяется на востоке.
const W = 100, D = 76
const TY = -4.5                                // пол коллектора

// Прямоугольник без дыр: режем на полосы вокруг каждой дыры.
function cut(rect, holes) {
  let rects = [rect]
  for (const [hx0, hz0, hx1, hz1] of holes) {
    const out = []
    for (const r of rects) {
      const [x0, z0, x1, z1] = r
      if (hx1 <= x0 || hx0 >= x1 || hz1 <= z0 || hz0 >= z1) { out.push(r); continue }
      if (hz0 > z0) out.push([x0, z0, x1, hz0])
      if (hz1 < z1) out.push([x0, hz1, x1, z1])
      const a = Math.max(z0, hz0), c = Math.min(z1, hz1)
      if (hx0 > x0) out.push([x0, a, hx0, c])
      if (hx1 < x1) out.push([hx1, a, x1, c])
    }
    rects = out
  }
  return rects
}

export default {
  id: 'factory',
  name: 'Завод',
  desc: 'Пасмурный завод: рельсовый двор, цех с галереей и компрессорной, диспетчерская и коллектор под всем этим.',
  env: { sky: 'overcast' },
  build(b) {
    const mx = x => W - x                     // зеркало по X
    const mr = ([x0, z0, x1, z1]) => [mx(x1), z0, mx(x0), z1]
    // Цех: x 30..70, z 23..53. Галерея — на высоте GY.
    const hx0 = 30, hx1 = 70, hz0 = 23, hz1 = 53, GY = 5
    const gl = b.stairsLength(GY)                                  // 9 м
    const gN = hz0 + 0.15 + 3, gS = hz1 - 0.15 - 3                 // внутренние кромки галерей
    const sl = b.stairsLength(-TY)                                 // 8.1 м — лестница в коллектор

    // Дыры в земле над лестницами в коллектор (запад; восток — зеркально).
    const baseHole = [3.5, 36, 3.5 + sl, 40]
    const nHole = [34, 6, 38, 6 + sl]
    const sHole = [34, 70 - sl, 38, 70]
    const cHole = [46, 31.15, 46 + sl, 34.15]                      // компрессорная — одна, в центре
    const holes = [baseHole, nHole, sHole].flatMap(h => [h, mr(h)]).concat([cHole])
    for (const r of cut([0, 0, W, D], holes)) b.ground(r[0], r[1], r[2], r[3], 'asphalt')
    b.fence(0, 0, W, D)
    // Заводской забор — кирпич 4 м.
    b.wall(0, 0, W, 0.6, 0, 4, 'brick'); b.wall(0, D - 0.6, W, D, 0, 4, 'brick')
    b.wall(0, 0, 0.6, D, 0, 4, 'brick'); b.wall(W - 0.6, 0, W, D, 0, 4, 'brick')

    // Рельсы вдоль севера (низкие — перешагнуть), в обход будок.
    for (const [xa, xb] of [[0.6, 33.4], [38.6, 61.4], [66.6, W - 0.6]])
      for (const z of [12, 13.4]) b.box(xa, 0, z - 0.06, xb, 0.12, z + 0.06, 'steel', { kind: 'railing' })

    // Стена коллектора: от TY до низа земли (−1).
    const tw = (x0, z0, x1, z1) => b.wall(x0, z0, x1, z1, TY, -1, 'concreteBand')

    for (const side of [0, 1]) {
      const X = x => side ? mx(x) : x
      const box = (x0, y0, z0, x1, y1, z1, m, o) => b.box(X(x0), y0, z0, X(x1), y1, z1, m, o)
      const wl = (ax, az, bx, bz, o) => b.wallLine(X(ax), az, X(bx), bz, o)
      const twX = (x0, z0, x1, z1) => tw(X(x0), z0, X(x1), z1)
      const fl = (x0, z0, x1, z1, y, m, t) => b.floor(Math.min(X(x0), X(x1)), z0, Math.max(X(x0), X(x1)), z1, y, m, t)
      const lamps = (x0, z0, x1, z1, y, s = 8) => b.autoLamps(Math.min(X(x0), X(x1)), z0, Math.max(X(x0), X(x1)), z1, y, s)
      const E = side ? 'w' : 'e', Wd = side ? 'e' : 'w'
      const team = side ? 'b' : 'a'

      // ——— База: гараж 14×22, выходы на север, юг, во двор и вниз ———
      const bx0 = Math.min(X(0.6), X(15)), bx1 = Math.max(X(0.6), X(15))
      b.room(bx0, 27, bx1, 49, {
        h: 4, wall: 'brick', floorSlab: false,
        doors: { n: [[side ? 7.4 : 4, 3]], s: [[side ? 7.4 : 4, 3]], [E]: [[9.5, 3]] }
      })
      // Лестница вниз посередине гаража в глухой выгородке до потолка, вход —
      // с торца у задней стены; выгородка закрывает прострел между дверями.
      b.stairs(X(3.5 + sl), 38, Wd, 4, TY, 0)
      box(3.5, 0, 35.7, 11.9, 4, 36, 'brick', { kind: 'wall' }); box(3.5, 0, 40, 11.9, 4, 40.3, 'brick', { kind: 'wall' })
      box(11.6, 0, 36, 11.9, 4, 40, 'brick', { kind: 'wall' })
      b.lamp(X(6), 4, 38)
      for (const x of [4, 8.5]) for (const z of [30, 33.5, 42.5, 46]) b.spawn(team, X(x), z, 0, E)
      b.spawn(team, X(12.5), 31, 0, E); b.spawn(team, X(12.5), 45, 0, E)
      b.crateStack(X(2), 28.4, 2); b.crate(X(2), 47.6); b.block(X(13.2), 34.6, 'x', 2.2); b.block(X(13.2), 41.4, 'x', 2.2)

      // ——— Двор перед гаражом: стенки с калитками, контейнеры поперёк ———
      wl(15, 22, 30, 22, { y1: 3.5, mat: 'brick', gaps: [[10, 13]] })
      wl(15, 53, 30, 53, { y1: 3.5, mat: 'brick', gaps: [[0.6, 3.6]] })
      wl(15, 22, 15, 27, { y1: 3.5, mat: 'brick' }); wl(15, 49, 15, 53, { y1: 3.5, mat: 'brick' })
      // Простенки за калитками: из калитки двор не простреливается.
      wl(15.15, 50.5, 21, 50.5, { y1: 3, mat: 'brick' }); wl(22, 24.5, 29.85, 24.5, { y1: 3, mat: 'brick' })
      b.container(X(18.5), 38, 'z', side ? 'blue' : 'red')
      b.container(X(18.5), 38, 'z', side ? 'green' : 'orange', 2.6)
      b.crateStack(X(26), 26, 2); b.crateStack(X(23), 47, 2); b.crateStack(X(23), 29, 2); b.sandbags(X(18), 30.5, 'x', 2.4); b.sandbags(X(18), 45.5, 'x', 2.4)
      b.block(X(26.5), 33.5, 'z'); b.block(X(26.5), 42.5, 'z')
      // Высокий навес над всем двором на столбах.
      box(15, 6.2, 22, 30, 6.4, 53, 'metal', { kind: 'ceiling' })
      for (const x of [15.4, 29.6]) for (const z of [22.4, 32, 44, 52.6]) b.pillar(X(x), z, 0, 6.2, 0.3, 'steel')

      // ——— Север: калитки во внутреннем заборе, контейнеры, будка спуска ———
      wl(30, 0.6, 30, 23, { y1: 3.5, mat: 'brick', gaps: [[7.4, 10.4], [15, 18]] })
      b.container(X(22), 17, 'x', side ? 'blue' : 'red')
      b.container(X(22), 17, 'x', side ? 'green' : 'orange', 2.6)
      b.container(X(20), 7, 'x', side ? 'orange' : 'green')
      b.crateStack(X(10), 9, 2); b.crate(X(11.4), 10.6); b.crateStack(X(26), 12.5, 2); b.crateStack(X(27.5), 15.2, 2)
      b.block(X(6), 18, 'x'); b.block(X(15), 15, 'z')
      b.barrel(X(4), 4); b.barrel(X(5), 5); b.barrel(X(3.8), 5.3)
      // Будка над лестницей в служебный ход (вход с севера).
      const hut = (z0, z1, open) => {
        twX(33.7, z0, 34, z1); twX(38, z0, 38.3, z1)                       // стены шахты
        box(33.7, 0, z0, 34, 3.2, z1, 'brick', { kind: 'wall' })
        box(38, 0, z0, 38.3, 3.2, z1, 'brick', { kind: 'wall' })
        const zc = open === 'n' ? z1 : z0                                  // глухой торец
        box(33.7, 0, zc - 0.15, 38.3, 3.2, zc + 0.15, 'brick', { kind: 'wall' })
        box(33.4, 3.2, z0 - 0.6, 38.6, 3.4, z1 + 0.6, 'roof', { kind: 'ceiling' })
        b.lamp(X(36), 3.2, (z0 + z1) / 2)
      }
      hut(nHole[1], nHole[3] + 0.15, 'n')
      b.stairs(X(36), nHole[3], 'n', 4, TY, 0)
      b.crateStack(X(41), 19.4, 2); b.crate(X(40), 4); b.block(X(42), 8.5, 'z')

      // ——— Юг: баки, контейнер, будка спуска (вход с юга) ———
      wl(30, 53, 30, D - 0.6, { y1: 3.5, mat: 'brick', gaps: [[7, 10], [16, 19]] })
      b.boxAt(X(20), 60, 2.6, 3.6, 2.6, 'steel', 0, { kind: 'metal' })
      b.boxAt(X(24), 66, 2.6, 3.6, 2.6, 'steel', 0, { kind: 'metal' })
      b.boxAt(X(9), 66, 2.6, 3.6, 2.6, 'steel', 0, { kind: 'metal' })
      b.container(X(17), 71, 'x', side ? 'red' : 'blue')
      b.barrel(X(12.5), 66.5); b.barrel(X(26), 58); b.barrel(X(26.9), 58.7)
      b.sandbags(X(6), 57, 'x', 3); b.crate(X(27), 72); b.crateStack(X(4), 72, 2)
      hut(sHole[1] - 0.15, sHole[3], 's')
      b.stairs(X(36), sHole[1], 's', 4, TY, 0)
      b.crate(X(40), 56.5); b.block(X(39.5), 73.5, 'x')

      // ——— Коллектор (−4.5): от гаража на восток, служебный ход поперёк ———
      fl(3, 35.7, 44, 40.3, TY, 'concreteDark')
      fl(33.7, 6, 38.3, 70, TY, 'concreteDark')
      twX(3.2, 36, 3.5, 40)                                                // торец у лестницы
      twX(3.2, 35.7, 33.7, 36); twX(3.2, 40, 33.7, 40.3)
      twX(33.7, nHole[3] + 0.15, 34, 35.7); twX(33.7, 40.3, 34, sHole[1] - 0.15)
      // Восточная стена хода — с проёмами в северную и южную сбойки.
      twX(38, nHole[3] + 0.15, 38.3, 16); twX(38, 20, 38.3, 35.7); twX(38, 40.3, 38.3, 56); twX(38, 60, 38.3, sHole[1] - 0.15)
      twX(33.7, nHole[1] - 0.3, 38.3, nHole[1]); twX(33.7, sHole[3], 38.3, sHole[3] + 0.3)
      twX(38.3, 35.7, 43.85, 36); twX(38.3, 40, 43.85, 40.3); twX(41, 36, 41.3, 37.6)
      // Переборки: проёмы со сдвигом, чтобы тоннель не простреливался насквозь.
      twX(16, 36, 16.3, 38.2); twX(26, 37.8, 26.3, 40)
      twX(34, 24, 36.2, 24.3); twX(35.8, 52, 38, 52.3)
      lamps(3 + sl, 36, 33.7, 40, -1, 9); lamps(34, 14.1, 38, 61.9, -1, 9)
      b.barrel(X(30), 37, TY); b.crate(X(35.2), 30, 1.2, TY); b.crate(X(36.8), 46, 1.2, TY)

      // ——— Цех: западная половина ———
      b.stairs(X(36), gN + gl, 'n', 2, 0, GY, { mat: 'steel' })
      b.stairs(X(36), gS - gl, 's', 2, 0, GY, { mat: 'steel' })
      // Перегородка по оси цеха: делит западный пролёт на два.
      box(30.15, 0, 37.85, 41, 3.6, 38.15, 'brick', { kind: 'wall' })
      // Простенки под галереями — закрывают прострел от северной и южной дверей.
      box(44, 0, hz0 + 0.15, 44.3, 3.6, 28, 'brick', { kind: 'wall' })
      box(44, 0, 48, 44.3, 3.6, hz1 - 0.15, 'brick', { kind: 'wall' })
      // Станки, бак, бочки.
      b.boxAt(X(41), 29.5, 3, 2.2, 4, 'metal', 0, { kind: 'metal' })
      b.boxAt(X(41), 46.5, 3, 2.2, 4, 'metal', 0, { kind: 'metal' })
      b.boxAt(X(33.5), 34, 2.4, 3.4, 2.4, 'steel', 0, { kind: 'metal' })
      b.block(X(33.5), 42.5, 'x', 2.4)
      b.crate(X(43), 36); b.barrel(X(32.5), 27); b.barrel(X(33.3), 27.9); b.barrel(X(32.5), 49.5)
      // Опоры галерей.
      for (const px of [40, 46]) { b.pillar(X(px), gN - 0.25, 0, GY - 0.3, 0.4, 'steel'); b.pillar(X(px), gS + 0.25, 0, GY - 0.3, 0.4, 'steel') }
      b.railing(X(33), gN - 0.06, X(35), gN - 0.06, GY); b.railing(X(37), gN - 0.06, X(48.5), gN - 0.06, GY)
      b.railing(X(33), gS + 0.06, X(35), gS + 0.06, GY); b.railing(X(37), gS + 0.06, X(48.5), gS + 0.06, GY)
      b.railing(X(33.06), hz0 + 0.15, X(33.06), gN, GY); b.railing(X(33.06), gS, X(33.06), hz1 - 0.15, GY)
    }

    // ——— Сбойки (−4.5) между служебными ходами: под рельсовым и южным двором ———
    for (const z of [16, 56]) {
      b.floor(38.3, z, 61.7, z + 4, TY, 'concreteDark')
      tw(38.3, z - 0.3, 61.7, z); tw(38.3, z + 4, 61.7, z + 4.3)
      tw(44.85, z, 45.15, z + 2.2); tw(54.85, z + 1.8, 55.15, z + 4)        // переборки со сдвигом
      b.autoLamps(38.3, z, 61.7, z + 4, -1, 8)
    }
    b.crate(50, 18, 1.2, TY); b.barrel(50, 57.5, TY)

    // ——— Насосная под цехом (−4.5) и лестница из неё в компрессорную ———
    b.floor(44, 30, 56, 46, TY, 'concreteDark')
    tw(43.85, 30, 44.15, 35.7); tw(43.85, 38.8, 44.15, 46); tw(55.85, 30, 56.15, 35.7); tw(55.85, 38.8, 56.15, 46)
    tw(44, 29.85, 56, 30.15); tw(44, 45.85, 56, 46.15)
    b.stairs(cHole[2], 32.65, 'w', 3, TY, 0)
    b.autoLamps(44, 30, 56, 46, -1, 7)
    b.box(48.5, TY, 36.6, 51.5, -1, 39.4, 'steel', { kind: 'metal' })        // бак на оси тоннеля
    b.pillar(46, 42.5, TY, -1, 0.8); b.pillar(54, 42.5, TY, -1, 0.8)
    b.boxAt(50, 43.2, 3, 1.6, 2, 'steel', TY, { kind: 'metal' })              // насос
    b.crate(54.5, 44.5, 1.2, TY); b.barrel(45.2, 44.6, TY)

    // ——— Цех: стены, ворота, крыша ———
    // Низ (0..5) — кирпич: по две калитки в торцах, двери на север и юг.
    const ends = [[4.5, 8], [22, 25.5]]
    b.wallLine(hx0, hz0, hx1, hz0, { y1: GY, mat: 'brick', gaps: [[8, 11, 3], [29, 32, 3]] })
    b.wallLine(hx0, hz1, hx1, hz1, { y1: GY, mat: 'brick', gaps: [[8, 11, 3], [29, 32, 3]] })
    b.wallLine(hx0, hz0, hx0, hz1, { y1: GY, mat: 'brick', gaps: ends.map(g => [...g, 3]) })
    b.wallLine(hx1, hz0, hx1, hz1, { y1: GY, mat: 'brick', gaps: ends.map(g => [...g, 3]) })
    // Верх (5..10) — профлист, на уровне галереи окна во двор.
    const win = [[6, 10, 2.2, 1], [14, 18, 2.2, 1], [22, 26, 2.2, 1], [30, 34, 2.2, 1]]
    b.wallLine(hx0, hz0, hx1, hz0, { y0: GY, y1: 10, mat: 'metal', gaps: win })
    b.wallLine(hx0, hz1, hx1, hz1, { y0: GY, y1: 10, mat: 'metal', gaps: win })
    b.wallLine(hx0, hz0, hx0, hz1, { y0: GY, y1: 10, mat: 'metal' })
    b.wallLine(hx1, hz0, hx1, hz1, { y0: GY, y1: 10, mat: 'metal' })
    b.ceiling(hx0, hz0, hx1, hz1, 10, 'roof')
    b.autoLamps(hx0, hz0, hx1, hz1, 10, 8)
    b.lamp(40, 9, 24.5); b.lamp(60, 9, 24.5); b.lamp(40, 9, 51.5); b.lamp(60, 9, 51.5)
    for (const r of cut([hx0 + 0.15, hz0 + 0.15, hx1 - 0.15, hz1 - 0.15], [cHole])) b.floor(r[0], r[1], r[2], r[3], 0.05, 'concreteDark', 0.05)
    // Галереи вдоль северной и южной стен и мостик поперёк цеха.
    b.floor(33, hz0 + 0.15, 67, gN, GY, 'grating')
    b.floor(33, gS, 67, hz1 - 0.15, GY, 'grating')
    b.floor(48.5, gN, 51.5, gS, GY, 'grating')
    b.railing(48.56, gN, 48.56, gS, GY); b.railing(51.44, gN, 51.44, gS, GY)
    // Компрессорная 10×14 посередине цеха: двери на запад, восток и юг.
    b.room(45, 31, 55, 45, { wall: 'concreteBand', floorSlab: false, doors: { w: [[10, 3]], e: [[10, 3]], s: [[3.5, 3]] } })
    b.railing(46, 34.21, cHole[2], 34.21, 0); b.railing(cHole[2] + 0.06, 31.15, cHole[2] + 0.06, 34.15, 0)
    b.block(50, 41, 'x', 3); b.crate(53.5, 37.5)
    // Трубы под крышей вдоль цеха.
    for (const z of [32, 44]) b.box(hx0 + 0.15, 8, z - 0.3, hx1 - 0.15, 8.6, z + 0.3, 'steel', { kind: 'metal' })
    b.box(hx0 + 0.15, 8.9, 37.7, hx1 - 0.15, 9.3, 38.3, 'yellow', { kind: 'metal' })

    // ——— Север, общее: вагон на рельсах, труба котельной, эстакада труб ———
    b.box(44, 0, 11.2, 56, 3.7, 14.2, 'metal', { kind: 'metal' })                 // товарный вагон
    b.box(43.8, 3.7, 11, 56.2, 3.85, 14.4, 'roof', { kind: 'ceiling' })
    b.boxAt(50, 3.5, 6, 3, 5.8, 'brickDark', 0, { kind: 'wall' })             // основание трубы
    b.boxAt(50, 3.5, 4, 30, 3.8, 'brick', 0, { kind: 'wall' })                // сама труба
    b.box(30, 3.2, 21.4, 70, 3.8, 22, 'steel', { kind: 'metal' })                  // трубы вдоль цеха
    for (const x of [34, 44, 56, 66]) b.pillar(x, 21.7, 0, 3.2, 0.35, 'steel')
    b.container(50, 15.42, 'x', 'red'); b.wall(49.8, 16.64, 50.2, hz0 - 0.15, 0, 3, 'brick'); b.crateStack(48.6, 18, 2)

    // ——— Юг, общее: диспетчерская 16×14, два этажа ———
    const cx0 = 42, cx1 = 58, cz0 = 58, cz1 = 72, FY = 4
    const cl = b.stairsLength(FY), s0 = cz0 + 3.5, s1 = s0 + cl         // лестница с севера на юг
    b.floor(cx0, cz0, cx1, cz1, 0.1, 'tile', 0.1)
    const doors = [[1.5, 4.5, 2.5], [11.5, 14.5, 2.5]]
    b.wallLine(cx0, cz0, cx1, cz0, { y1: FY, mat: 'plaster', gaps: doors })
    b.wallLine(cx0, cz1, cx1, cz1, { y1: FY, mat: 'plaster', gaps: doors })
    b.wallLine(cx0, cz0, cx0, cz1, { y1: FY, mat: 'plaster', gaps: [[5.5, 8.5, 2.5]] })
    b.wallLine(cx1, cz0, cx1, cz1, { y1: FY, mat: 'plaster', gaps: [[5.5, 8.5, 2.5]] })
    b.stairs(50, s0, 's', 2, 0.1, FY)
    // Перекрытие с проёмом над лестницей.
    b.floor(cx0, cz0, cx1, s0, FY, 'planks')
    b.floor(cx0, s0, 48.9, cz1, FY, 'planks'); b.floor(51.1, s0, cx1, cz1, FY, 'planks')
    b.floor(48.9, s1, 51.1, cz1, FY, 'planks')
    b.railing(48.9, s0 + 0.06, 51.1, s0 + 0.06, FY)
    b.railing(48.84, s0, 48.84, s1, FY); b.railing(51.16, s0, 51.16, s1, FY)
    // Второй этаж: окна во все стороны.
    const cwin = [[1.5, 4.5, 2.2, 1], [6.5, 9.5, 2.2, 1], [11.5, 14.5, 2.2, 1]]
    b.wallLine(cx0, cz0, cx1, cz0, { y0: FY, y1: 7.4, mat: 'plaster', gaps: cwin })
    b.wallLine(cx0, cz1, cx1, cz1, { y0: FY, y1: 7.4, mat: 'plaster', gaps: cwin })
    b.wallLine(cx0, cz0, cx0, cz1, { y0: FY, y1: 7.4, mat: 'plaster', gaps: [[2, 5, 2.2, 1], [9, 12, 2.2, 1]] })
    b.wallLine(cx1, cz0, cx1, cz1, { y0: FY, y1: 7.4, mat: 'plaster', gaps: [[2, 5, 2.2, 1], [9, 12, 2.2, 1]] })
    b.ceiling(cx0, cz0, cx1, cz1, 7.4, 'ceiling', 0.1)
    b.box(cx0 - 0.4, 7.5, cz0 - 0.4, cx1 + 0.4, 7.8, cz1 + 0.4, 'roof', { kind: 'ceiling' })
    b.autoLamps(cx0, cz0, cx1, cz1, FY - 0.3, 8)
    b.autoLamps(cx0, cz0, cx1, cz1, 7.4, 8)
    // Пульты внизу и наверху.
    b.block(45, 67, 'z', 2.4, 0.1); b.block(55, 67, 'z', 2.4, 0.1)
    b.block(45, 60.5, 'x', 2.4, FY); b.block(55, 60.5, 'x', 2.4, FY); b.crate(45, 69, 1.2, FY); b.crate(55, 69, 1.2, FY)
    b.wall(49.8, cz1, 50.2, D - 0.6, 0, 3, 'brick'); b.crateStack(47, 74, 2)
    // Стенки со сдвигом в проходе между цехом и диспетчерской.
    b.wall(43.85, hz1 + 0.15, 44.15, 55.7, 0, 3.5, 'brick'); b.wall(55.85, hz1 + 0.15, 56.15, 55.7, 0, 3.5, 'brick')
    b.wall(49.85, 55.5, 50.15, cz0, 0, 3.5, 'brick')
  }
}
