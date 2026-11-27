// Крыши: ночь, кварталы старых домов. Улица внизу — пропасть: сорвался в
// проулок, значит погиб. Базы — верхние этажи (+6 м) двух длинных домов на
// западе и востоке, из каждой три выхода. Три пути:
//   север — мост на крышу 6 м, оттуда по мосту с лестницей на общую крышу
//           7.5 м с чердаком посередине;
//   центр — крытый переход в соседний дом, по верхнему этажу и второму
//           переходу в центральную контору (кольцевой коридор вокруг ядра);
//   юг   — лестница с моста вниз на крышу 4 м и общую крышу 5 м с насосной.
// Под улицей (−3 м) — служебный тоннель: из лестничных клеток соседних домов
// он ведёт под центральную контору в котельную. С верхних этажей двери и
// мосты выводят на крыши северного и южного путей — можно сменить путь.
// Карта зеркальна по X: всё, что строится для запада, повторяется на востоке.
const W = 96, D = 72
const F = 6, C = 9.5                           // пол и потолок верхних этажей
const TY = -3                                  // пол тоннеля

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
  id: 'rooftops',
  name: 'Крыши',
  desc: 'Ночь над городом: крыши и мосты по краям, верхние этажи и крытые переходы посередине, служебный тоннель под улицей.',
  env: { sky: 'night' },
  killY: -8,
  build(b) {
    b.fence(0, 0, W, D, 40)
    // Улица далеко внизу — только вид: сквозь неё падают насмерть.
    // Над лестничными клетками, тоннелем и котельной плиты нет — иначе спускающийся
    // окажется внутри неё.
    const under = [[20.2, 32.7, 25.8, 44.7], [25.5, 32.7, 42, 36.3]].flatMap(([x0, z0, x1, z1]) => [[x0, z0, x1, z1], [W - x1, z0, W - x0, z1]])
    for (const r of cut([0, 0, W, D], [...under, [41.7, 29.7, 54.3, 42.3]])) b.box(r[0], -1, r[1], r[2], 0, r[3], 'asphalt', { kind: 'wall', solid: false, ray: false })

    // Дом с плоской крышей: кирпичный массив, сверху плита (верх — top).
    const house = (x0, z0, x1, z1, top, mat = 'brick', holes = []) => {
      for (const r of cut([x0, z0, x1, z1], holes)) b.box(r[0], 0, r[1], r[2], top - 0.3, r[3], mat, { kind: 'wall' })
      b.floor(x0, z0, x1, z1, top, 'roof')
    }
    // Дом с жилым верхним этажом: массив до пола F, этаж до C, крыша над ним.
    const upper = (x0, z0, x1, z1, mat, doors, holes = [], floorHoles = []) => {
      for (const r of cut([x0, z0, x1, z1], holes)) b.box(r[0], 0, r[1], r[2], F - 0.3, r[3], mat, { kind: 'wall' })
      for (const r of cut([x0, z0, x1, z1], floorHoles)) b.floor(r[0], r[1], r[2], r[3], F, 'planks')
      b.room(x0, z0, x1, z1, { y: F, h: C - F, wall: 'plaster', floorSlab: false, doors })
      b.box(x0 - 0.3, C + 0.3, z0 - 0.3, x1 + 0.3, C + 0.5, z1 + 0.3, 'roof', { kind: 'ceiling' })
    }
    const post = (x, z, y) => { b.pillar(x, z, y, y + 3.1, 0.16, 'steel'); b.lamp(x, y + 3, z) }
    const ac = (x, z, y, sx = 1.6, sz = 1.2) => b.boxAt(x, z, sx, 1.1, sz, 'metal', y, { kind: 'metal' })
    // Мост-настил с перилами: по оси X (z — середина) или по оси Z (x — середина).
    const bridgeX = (xa, xb, z, y, mat = 'grating', w = 2.4) => {
      b.box(xa, y - 0.3, z - w / 2, xb, y, z + w / 2, mat, { kind: 'floor' })
      b.railing(xa, z - w / 2 + 0.06, xb, z - w / 2 + 0.06, y)
      b.railing(xa, z + w / 2 - 0.06, xb, z + w / 2 - 0.06, y)
    }
    const bridgeZ = (x, za, zb, y, mat = 'grating', w = 2.4) => {
      b.box(x - w / 2, y - 0.3, za, x + w / 2, y, zb, mat, { kind: 'floor' })
      b.railing(x - w / 2 + 0.06, za, x - w / 2 + 0.06, zb, y)
      b.railing(x + w / 2 - 0.06, za, x + w / 2 - 0.06, zb, y)
    }
    // Крытый переход по оси X на высоте F: пол, стены, крыша, лампа.
    const skyway = (xa, xb, z0, z1) => {
      b.box(xa, F - 0.3, z0, xb, F, z1, 'concrete', { kind: 'floor' })
      b.box(xa, F, z0 - 0.3, xb, F + 2.8, z0, 'brickDark', { kind: 'wall' })
      b.box(xa, F, z1, xb, F + 2.8, z1 + 0.3, 'brickDark', { kind: 'wall' })
      b.box(xa, F + 2.8, z0 - 0.3, xb, F + 3, z1 + 0.3, 'roof', { kind: 'ceiling' })
      b.lamp((xa + xb) / 2, F + 2.8, (z0 + z1) / 2)
    }

    const mx = x => W - x                     // зеркало по X
    for (const side of [0, 1]) {
      const X = x => side ? mx(x) : x
      const box = (x0, y0, z0, x1, y1, z1, m, o) => b.box(X(x0), y0, z0, X(x1), y1, z1, m, o)
      const R = (x0, z0, x1, z1) => [Math.min(X(x0), X(x1)), z0, Math.max(X(x0), X(x1)), z1]
      const E = side ? 'w' : 'e', Wd = side ? 'e' : 'w'
      const team = side ? 'b' : 'a'

      // ——— База: верхний этаж длинного дома 14×48, три комнаты ———
      const [bx0, , bx1] = R(2, 0, 16, 0)
      upper(bx0, 12, bx1, 60, 'brickDark', { [E]: [[3, 3], [16.5, 3], [42, 3]], [Wd]: [[4, 2, 1.4, 1.1], [18, 2, 1.4, 1.1], [28, 2, 1.4, 1.1], [42, 2, 1.4, 1.1]] })
      // Крыша базы (не для ходьбы): трубы и кондиционеры.
      b.boxAt(X(9), 20, 1.2, 2, 1.2, 'brick', C + 0.5, { kind: 'wall' }); b.boxAt(X(9), 52, 1.2, 2, 1.2, 'brick', C + 0.5, { kind: 'wall' })
      b.boxAt(X(12), 36, 1.6, 1.1, 1.2, 'metal', C + 0.5, { kind: 'metal' }); b.boxAt(X(5), 30, 1.6, 1.1, 1.2, 'metal', C + 0.5, { kind: 'metal' })
      b.wallLine(bx0, 24, bx1, 24, { y0: F, y1: C, mat: 'plaster', gaps: [side ? [4, 7] : [7, 10]] })
      b.wallLine(bx0, 48, bx1, 48, { y0: F, y1: C, mat: 'plaster', gaps: [side ? [4, 7] : [7, 10]] })
      for (const x of [4.5, 8.5, 12.5]) for (const z of [27, 44.5]) b.spawn(team, X(x), z, F, E)
      for (const x of [4.5, 8.5]) for (const z of [33, 38.5]) b.spawn(team, X(x), z, F, E)
      b.crateStack(X(13.5), 36, 2, 1.2, F); b.block(X(11), 27.5, 'x', 2.4, F); b.block(X(11), 44, 'x', 2.4, F)
      b.crate(X(3.5), 14, 1.2, F); b.crate(X(14.5), 22.5, 1.2, F); b.crate(X(3.5), 58, 1.2, F); b.crate(X(14.5), 49.5, 1.2, F)
      b.pillar(X(3.2), 12.5, C + 0.5, C + 7, 0.3, 'steel'); b.lamp(X(3.2), C + 7, 12.5, '#ff4030')     // антенна

      // ——— Выходы базы: мост на север, крытый переход в соседний дом, мост с лестницей на юг ———
      bridgeX(Math.min(X(16), X(20)), Math.max(X(16), X(20)), 16.5, F)
      skyway(Math.min(X(16), X(20)), Math.max(X(16), X(20)), 28.5, 31.5)
      bridgeX(Math.min(X(16), X(16.4)), Math.max(X(16), X(16.4)), 55.5, F)
      b.stairs(X(20), 55.5, Wd, 2.4, 4, F, { mat: 'steel' })
      b.railing(X(16.4), 54.36, X(20), 54.36, 4); b.railing(X(16.4), 56.64, X(20), 56.64, 4)

      // ——— Соседний дом (центр): верхний этаж, лестничная клетка в тоннель ———
      // Клетка 5×11.4: три марша (−3 → 0 → 3 → 6), низ — на север, к тоннелю.
      const sx = 20.5, sz = 33, sL = 11.4, run = b.stairsLength(3)          // марш 5.4 м
      const shaft = R(sx, sz, sx + 5, sz + sL)
      const laneA = X(sx + 1.25), laneB = X(sx + 3.75)
      const hole = R(sx, sz + 3, sx + 2.5, sz + 3 + run)
      const [wx0, , wx1] = R(20, 0, 34, 0)
      upper(wx0, 26, wx1, 46, 'brick', { [Wd]: [[2.5, 3]], [E]: [[14, 3]], n: [[side ? 4 : 7, 3], [side ? 10 : 2, 2, 1.4, 1.1]], s: [[side ? 4 : 7, 3], [side ? 10 : 2, 2, 1.4, 1.1]] }, [shaft], [hole])
      b.floor(...shaft.slice(0, 2), ...shaft.slice(2), TY)
      b.stairs(laneA, sz + 3, 's', 2.5, TY, 0); b.floor(shaft[0], sz + 3 + run, shaft[2], sz + sL, 0, 'concrete')
      b.stairs(laneB, sz + 3 + run, 'n', 2.5, 0, 3); b.floor(shaft[0], sz, shaft[2], sz + 3, 3, 'concrete')
      b.stairs(laneA, sz + 3, 's', 2.5, 3, F)
      b.railing(X(sx + 2.5), sz + 3, X(sx + 2.5), sz + 3 + run, F); b.railing(X(sx), sz + 3.06, X(sx + 2.5), sz + 3.06, F)
      // Стены клетки ниже улицы; проём на восток — в тоннель.
      box(sx - 0.3, TY, sz - 0.3, sx, 0, sz + sL + 0.3, 'concreteBand', { kind: 'wall' })
      box(sx, TY, sz - 0.3, sx + 5, 0, sz, 'concreteBand', { kind: 'wall' })
      box(sx, TY, sz + sL, sx + 5, 0, sz + sL + 0.3, 'concreteBand', { kind: 'wall' })
      box(sx + 5, TY, sz + 3, sx + 5.3, 0, sz + sL + 0.3, 'concreteBand', { kind: 'wall' })
      b.lamp(X(sx + 2.5), -0.3, sz + 1.5); b.lamp(X(sx + 2.5), 2.7, sz + 9.5); b.lamp(X(sx + 2.5), 5.7, sz + 1.5)
      b.crateStack(X(31.5), 29, 2, 1.2, F); b.block(X(29), 37, 'z', 2.4, F); b.crate(X(32.5), 44.5, 1.2, F)
      b.wallLine(X(26), 36.5, X(31), 36.5, { y0: F, y1: C, mat: 'plaster' })
      // Мосты из него: на север — вровень с крышей, на юг — с лестницей вниз.
      bridgeZ(X(28.5), 20, 26, F)
      bridgeZ(X(28.5), 46, 48.4, F); b.stairs(X(28.5), 52, 'n', 2.4, 4, F, { mat: 'steel' })
      b.railing(X(27.36), 48.4, X(27.36), 52, 4); b.railing(X(29.64), 48.4, X(29.64), 52, 4)
      // Крытый переход в центральную контору.
      skyway(Math.min(X(34), X(38)), Math.max(X(34), X(38)), 40, 43)

      // ——— Тоннель под улицей: от клетки на восток, в котельную ———
      const [tx0, , tx1] = R(sx + 5, 0, 42, 0)
      b.floor(tx0, sz, tx1, sz + 3, TY, 'concreteDark')
      b.box(tx0, TY, sz - 0.3, tx1, -0.3, sz, 'concreteBand', { kind: 'wall' })
      b.box(tx0, TY, sz + 3, tx1, -0.3, sz + 3.3, 'concreteBand', { kind: 'wall' })
      box(34, -0.3, sz - 0.3, 38, -0.05, sz + 3.3, 'concrete', { kind: 'ceiling', solid: false })   // под проулком
      b.autoLamps(tx0, sz, tx1, sz + 3, -0.3, 6)
      b.crate(X(30), sz + 2.2, 1.2, TY)

      // ——— Север: крыша 6 м, мост с лестницей на общую крышу ———
      const [nx0, , nx1] = R(20, 0, 34, 0)
      house(nx0, 2, nx1, 20, F, 'brick')
      box(20, F, 2, 34, F + 1, 2.3, 'concrete', { kind: 'wall' })                   // парапет по северу
      b.boxAt(X(27), 11, 3, 3, 3.5, 'plaster', F, { kind: 'wall' })                 // будка выхода на крышу
      b.boxAt(X(31.5), 15.5, 2.4, 3, 2.4, 'metal', F, { kind: 'metal' })            // бак с водой
      ac(X(23.5), 6); ac(X(24), 13, F, 1.2, 1.6); ac(X(31), 4.5)
      b.crate(X(22), 18.5, 1.2, F)
      b.boxAt(X(21.5), 9, 1.2, 3, 1.2, 'brick', F, { kind: 'wall' })                  // печная труба
      box(20.6, F, 2.6, 33.4, F + 0.35, 2.95, 'steel', { kind: 'metal' })             // трубы вдоль парапета
      post(X(21), 3.5, F); post(X(33), 19, F)
      bridgeX(Math.min(X(34), X(35.3)), Math.max(X(34), X(35.3)), 8, F)
      b.stairs(X(35.3), 8, E, 2.4, F, 7.5, { mat: 'steel' })
      b.railing(X(35.3), 6.86, X(38), 6.86, 7.5); b.railing(X(35.3), 9.14, X(38), 9.14, 7.5)

      // ——— Юг: крыша 4 м, мост на общую крышу 5 м ———
      const [sx0, , sx1] = R(20, 0, 34, 0)
      house(sx0, 52, sx1, 70, 4, 'brickDark')
      box(20, 4, 69.7, 34, 5, 70, 'concrete', { kind: 'wall' })                    // парапет по югу
      b.boxAt(X(25), 63, 3, 2.8, 3, 'plaster', 4, { kind: 'wall' })                 // будка
      b.boxAt(X(31), 58.5, 2.6, 3.2, 2.6, 'metal', 4, { kind: 'metal' })            // бак
      b.boxAt(X(26.5), 55.5, 1.6, 3, 2.6, 'brick', 4, { kind: 'wall' })               // дымоход
      b.boxAt(X(22.6), 53.4, 2, 2.6, 1.6, 'metal', 4, { kind: 'metal' })              // бак у моста
      ac(X(23), 58); ac(X(30), 67, 4, 1.2, 1.6); b.barrel(X(32.5), 68, 4); b.crate(X(21.5), 68, 1.2, 4)
      post(X(21), 53.5, 4); post(X(33), 69, 4)
      bridgeX(Math.min(X(34), X(36.2)), Math.max(X(34), X(36.2)), 64, 4)
      b.stairs(X(36.2), 64, E, 2.4, 4, 5, { mat: 'steel' })
    }

    // ——— Центральная контора: верхний этаж, ядро посередине, кольцевой коридор ———
    upper(38, 26, 58, 46, 'plaster', { w: [[14, 3]], e: [[14, 3]], n: [[8.5, 3], [2, 3, 1.4, 1.1], [15, 3, 1.4, 1.1]], s: [[8.5, 3], [2, 3, 1.4, 1.1], [15, 3, 1.4, 1.1]] })
    b.box(44, F, 30, 52, C, 42, 'concreteBand', { kind: 'wall' })              // ядро: шахты, лифт
    b.crateStack(48, 42.6, 2, 1.2, F); b.crateStack(48, 29.4, 2, 1.2, F)
    b.block(41, 33, 'z', 2.4, F); b.block(55, 33, 'z', 2.4, F); b.crate(40, 28, 1.2, F); b.crate(56, 44, 1.2, F)
    // Мосты: на север — с лестницей вверх на 7.5, на юг — с лестницей вниз на 5.
    bridgeZ(48, 22.7, 26, F); b.stairs(48, 22.7, 'n', 2.4, F, 7.5, { mat: 'steel' })
    b.railing(46.86, 20, 46.86, 22.7, 7.5); b.railing(49.14, 20, 49.14, 22.7, 7.5)
    bridgeZ(48, 46, 50.2, F); b.stairs(48, 52, 'n', 2.4, 5, F, { mat: 'steel' })

    // ——— Котельная под конторой (−3) ———
    b.floor(42, 30, 54, 42, TY, 'concreteDark')
    b.box(41.7, TY, 30, 42, -0.3, 33 - 0.3, 'concreteBand', { kind: 'wall' }); b.box(41.7, TY, 36.3, 42, -0.3, 42, 'concreteBand', { kind: 'wall' })
    b.box(54, TY, 30, 54.3, -0.3, 33 - 0.3, 'concreteBand', { kind: 'wall' }); b.box(54, TY, 36.3, 54.3, -0.3, 42, 'concreteBand', { kind: 'wall' })
    b.box(41.7, TY, 29.7, 54.3, -0.3, 30, 'concreteBand', { kind: 'wall' }); b.box(41.7, TY, 42, 54.3, -0.3, 42.3, 'concreteBand', { kind: 'wall' })
    b.box(46, TY, 32, 50, -0.3, 37.5, 'steel', { kind: 'metal' })              // котёл
    b.pillar(45, 40, TY, -0.3, 0.8); b.pillar(51, 40, TY, -0.3, 0.8)
    b.crate(43, 40.8, 1.2, TY); b.barrel(53, 31, TY)
    b.autoLamps(42, 30, 54, 42, -0.3, 6)

    // ——— Северная общая крыша 7.5 м: чердак посередине ———
    house(38, 2, 58, 20, 7.5, 'brick')
    b.box(38, 7.5, 2, 58, 8.5, 2.3, 'concrete', { kind: 'wall' })
    b.room(43, 5, 53, 15, { y: 7.5, h: 3, wall: 'brickDark', floorSlab: false, doors: { w: [[3.5, 3]], e: [[3.5, 3]], s: [[3.5, 3]] } })
    b.box(42.7, 10.8, 4.7, 53.3, 11, 15.3, 'roof', { kind: 'ceiling' })
    b.box(47, 7.5, 7.5, 49, 9.8, 12.5, 'metal', { kind: 'metal' })             // вентиляционная камера
    b.boxAt(40.5, 17.5, 1.6, 1.1, 1.2, 'metal', 7.5, { kind: 'metal' }); b.boxAt(55.5, 17.5, 1.6, 1.1, 1.2, 'metal', 7.5, { kind: 'metal' })
    b.crate(40, 3.5, 1.2, 7.5); b.crate(56, 3.5, 1.2, 7.5)
    b.box(44, 11, 9.8, 52, 14.5, 10.2, 'yellow', { kind: 'wall' })            // щит на крыше чердака
    b.lamp(48, 15, 9.2, '#fff0d0'); b.lamp(48, 15, 10.8, '#fff0d0')
    post(39, 19, 7.5); post(57, 19, 7.5)

    // ——— Южная общая крыша 5 м: насосная посередине ———
    house(38, 52, 58, 70, 5, 'brickDark')
    b.box(38, 5, 69.7, 58, 6, 70, 'concrete', { kind: 'wall' })
    b.room(44, 57, 52, 66, { y: 5, h: 3, wall: 'plaster', floorSlab: false, doors: { w: [[2, 3]], e: [[2, 3]], s: [[2.5, 3]] } })
    b.box(43.7, 8.3, 56.7, 52.3, 8.5, 66.3, 'roof', { kind: 'ceiling' })
    b.box(47, 5, 59.5, 49, 7, 62, 'steel', { kind: 'metal' })                  // насос
    b.boxAt(40.5, 62, 2.4, 3, 2.4, 'metal', 5, { kind: 'metal' }); b.boxAt(55.5, 62, 2.4, 3, 2.4, 'metal', 5, { kind: 'metal' })
    b.boxAt(42.5, 55.5, 2.2, 2.6, 2.2, 'metal', 5, { kind: 'metal' }); b.boxAt(53.5, 55.5, 2.2, 2.6, 2.2, 'metal', 5, { kind: 'metal' })   // баки
    b.barrel(40, 68, 5); b.barrel(56, 68, 5); b.crate(41, 54, 1.2, 5); b.crate(55, 54, 1.2, 5)
    post(39, 53, 5); post(57, 53, 5); post(48, 69, 5)
  }
}
