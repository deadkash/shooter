// 8. Бункер: два яруса под землёй. Верхний — коридор с камерами, казарма с
// койками и оружейная; за оружейной пандус вниз на 3.6 м. Нижний — пульт
// управления, генераторный зал и выход. Гермодвери — проходы сквозь толстую
// стену (клетка схемы 3 м) с рамой. Враги в броне: автоматы и дробовики.
const UP = [
  '#################', //  0
  '#.......#.......#', //  1  казарма | оружейная
  '#.......#.......#', //  2
  '#.......#.......#', //  3
  '#................', //  4  → пандус вниз (край схемы открыт)
  '#.......#.......#', //  5
  '####.############', //  6  гермодверь
  '####.############', //  7
  '##.#.#.##########', //  8  камеры
  '##.....##########', //  9
  '####.############', // 10
  '##.#.#.##########', // 11  камеры
  '##.....##########', // 12
  '####.############', // 13
  '####.############', // 14
  '###.....#########', // 15  шлюз
  '###.....#########', // 16
  '###.....#########', // 17
  '####.############'  // 18  → тамбур и лифтовой холл
]
const DOWN = [
  '################', //  0
  '#####.....######', //  1  пульт управления
  '#####.....######', //  2
  '#####.....######', //  3
  '..........######', //  4  ← пандус
  '#####.....######', //  5
  '#####.....######', //  6
  '#######.########', //  7  гермодверь
  '#######.########', //  8
  '####.......#####', //  9  генераторный зал
  '####.p...p.#####', // 10
  '####.......#####', // 11
  '####.p...p.#####', // 12
  '####.......#####', // 13
  '##########.#####', // 14
  '##########.#####', // 15
  '##########.....#', // 16
  '##########......', // 17  → кабельный ход (край схемы открыт)
  '################'  // 18
]
const RX = 51, RL = 6.75, LX = RX + RL, LY = -3.6   // пандус: от x 51 вниз на 3.6 м; нижний ярус с x 57.75
const up = (c, r) => [c * 3 + 1.5, r * 3 + 1.5]
const dn = (c, r) => [LX + c * 3 + 1.5, r * 3 + 1.5]

export default {
  id: 'bunker2',
  name: 'Бункер',
  desc: 'Подземный бункер: от лифта через казарму, оружейную, пульт и генераторы вниз по кабельному ходу в транспортный туннель под снайпером, зал реактора с галереями и наверх — во двор с капонирами к воротам.',
  env: { fog: ['#0b0e11', 14, 55] },
  loadout: ['pistol', 'bullpup'],
  armor: 50,
  killY: -16,                                  // нижние залы — на −9.6
  build(b) {
    b.grid(UP, { cell: 3, h: 3.6, wall: 'concreteBand', floor: 'concreteDark' })
    b.grid(DOWN, { cell: 3, h: 3.6, y: LY, x0: LX, wall: 'concreteBand', floor: 'concreteDark' })
    // Пандус: ступени вниз на восток, стены и потолок, перемычка над входом в нижний ярус.
    b.stairs(LX, 13.5, 'w', 3, LY, 0, { mat: 'concreteDark' })
    b.wall(RX, 11.7, LX, 12, LY, 3.6); b.wall(RX, 15, LX, 15.3, LY, 3.6)
    b.ceiling(RX, 11.7, LX, 15.3, 3.6)
    b.box(LX, 0, 12, LX + 0.3, 3.6, 15, 'concreteBand', { kind: 'wall' })
    b.lamp(54.4, 3.6, 13.5, '#ffb070')
    // Гермодверь: стальные косяки и притолока внутри проёма, ось — вдоль прохода.
    const blast = (x, z, axis, y = 0) => {
      const o = { kind: 'metal' }
      if (axis === 'z') { b.box(x - 1.5, y, z - 1.5, x - 1.1, y + 3.6, z + 1.5, 'yellow', o); b.box(x + 1.1, y, z - 1.5, x + 1.5, y + 3.6, z + 1.5, 'yellow', o); b.box(x - 1.1, y + 2.7, z - 0.3, x + 1.1, y + 3.6, z + 0.3, 'steel', o) }
      else { b.box(x - 1.5, y, z - 1.5, x + 1.5, y + 3.6, z - 1.1, 'yellow', o); b.box(x - 1.5, y, z + 1.1, x + 1.5, y + 3.6, z + 1.5, 'yellow', o); b.box(x - 0.3, y + 2.7, z - 1.1, x + 0.3, y + 3.6, z + 1.1, 'steel', o) }
    }
    blast(...up(4, 7), 'z'); blast(...up(8, 4), 'x'); blast(...dn(7, 8), 'z', LY)
    // Койка в два яруса (вдоль z): рама, нижняя и верхняя полка.
    const bunk = (x, z) => {
      for (const [dx, dz] of [[-0.42, -0.95], [0.42, -0.95], [-0.42, 0.95], [0.42, 0.95]]) b.box(x + dx - 0.04, 0, z + dz - 0.04, x + dx + 0.04, 1.7, z + dz + 0.04, 'steel', { kind: 'metal' })
      b.boxAt(x, z, 0.9, 0.55, 2, 'metal', 0, { kind: 'metal' }); b.boxAt(x, z, 0.9, 0.2, 2, 'planks', 1.3)
    }
    const rack = (x0, z0, x1, z1, y = 0) => b.box(x0, y, z0, x1, y + 2.2, z1, 'metal', { kind: 'metal' })
    const desk = (x, z, dir) => dir === 'x' ? b.boxAt(x, z, 2.6, 1.0, 0.8, 'steel', LY) : b.boxAt(x, z, 0.8, 1.0, 2.6, 'steel', LY)
    const E = (at, gun, yaw, y = 0) => b.enemy(at[0], at[1], gun, y, yaw)
    const P = (kind, at, y = 0) => b.pickup(kind, at[0], at[1], y)

    // Шлюз и коридор с камерами: мешки в коридоре, в камерах — засада.
    P('ammo', up(3, 15))
    b.sandbags(14, 37.5, 'x', 1.4); b.crate(10.4, 37.8); b.crate(19.5, 24.4, 1)
    E(up(2, 11), 'rifle', 's'); E(up(6, 8), 'shotgun', 's'); E(up(4, 9), 'rifle', 's')
    P('shotgun', up(6, 11)); P('health', up(2, 8)); P('armor', up(4, 8))
    b.lamp(13.5, 3.6, 34.5); b.lamp(13.5, 3.6, 43.5)
    // Казарма: койки рядами, шкафчики у западной стены.
    for (const x of [7.5, 12, 16.5, 21]) bunk(x, 5.5)
    bunk(7.5, 13.5); bunk(16.5, 12.4); bunk(21, 15)
    rack(3, 9, 3.7, 16)
    E(up(2, 2), 'rifle', 's'); E(up(6, 1), 'bullpup', 's'); E(up(5, 3), 'shotgun', 's')
    P('ammo', up(1, 5))
    // Оружейная: стеллажи к северу от прохода, ящики к югу.
    rack(33, 4, 34, 9.5); rack(39, 4, 40, 9.5); rack(28, 3, 47.7, 3.7)
    b.crateStack(40, 16.8, 2); b.crateStack(31, 16.5, 2); b.crate(36, 11.4); b.sandbags(44.5, 13.5, 'z', 1.6)
    E(up(12, 2), 'rifle', 'w'); E(up(14, 5), 'bullpup', 'w'); E(up(15, 1), 'shotgun', 'w')
    P('rifle', up(13, 3)); P('ammo', up(10, 1)); P('health', up(15, 5))

    // Нижний ярус. Пульт: консоли, экран на северной стене.
    E(dn(2, 4), 'bullpup', 'w', LY)
    desk(81.5, 10.5, 'z'); desk(84.5, 18.5, 'z'); desk(77, 8, 'x'); desk(77, 17, 'x')
    b.box(76, LY + 1.2, 3, 84, LY + 2.8, 3.15, 'steel', { kind: 'metal' })
    E(dn(8, 3), 'rifle', 'w', LY); E(dn(9, 6), 'bullpup', 'w', LY); E(dn(6, 1), 'shotgun', 's', LY)
    P('ammo', dn(9, 1), LY)
    // Генераторный зал: колонны из схемы, генераторы — большие короба.
    P('health', dn(7, 8), LY)
    b.boxAt(80.25, 34.5, 2.4, 2, 3.6, 'metal', LY, { kind: 'metal' }); b.barrel(84.5, 40.5, LY); b.block(77, 30, 'x', 2.4, LY)
    E(dn(6, 13), 'rifle', 'n', LY); E(dn(10, 12), 'bullpup', 'w', LY); E(dn(4, 11), 'shotgun', 'e', LY)
    // У выхода.
    b.crate(99.5, 52.5, 1.2, LY)
    E(dn(14, 16), 'rifle', 'w', LY)
    P('ammo', dn(11, 17), LY)
    const m = (x, z, sx, sy, sz, y, mat = 'metal') => b.boxAt(x, z, sx, sy, sz, mat, y, { kind: 'metal' })

    // ——— Лифтовой холл и тамбур к шлюзу (старт) ———
    b.floor(12, 57, 15, 72, 0, 'concreteDark'); b.wallLine(12, 57, 12, 72); b.wallLine(15, 57, 15, 72); b.ceiling(12, 57, 15, 72, 3.6)
    b.lamp(13.5, 3.6, 61); b.lamp(13.5, 3.6, 68)
    b.room(6, 72, 21, 84, { floor: 'concreteDark', doors: { n: [[6, 3, 3.6]] }, lamps: false })
    b.lamp(9.5, 3.6, 78); b.lamp(17.5, 3.6, 78)
    for (const x of [9, 13.5, 18]) b.box(x - 1.2, 0, 83.6, x + 1.2, 2.6, 83.85, 'steel', { kind: 'metal' })   // двери лифтов
    b.crate(7.5, 74, 1); b.barrel(19.6, 73.6)
    b.start(13.5, 80.5, 0, 'n')

    // ——— Кабельный ход (−3.6): тесный, с нишей; колено на юг ———
    b.floor(105.75, 51, 124, 54, LY, 'concrete'); b.floor(121, 54, 124, 66, LY, 'concrete')
    const cw = (ax, az, bx, bz, gaps = []) => b.wallLine(ax, az, bx, bz, { y0: LY, y1: 0, gaps })
    cw(105.75, 51, 124, 51, [[6.25, 9.25]]); cw(105.75, 54, 121, 54); cw(124, 51, 124, 66); cw(121, 54, 121, 66)
    b.ceiling(105.75, 51, 124, 54, 0); b.ceiling(121, 54, 124, 66, 0)
    b.floor(112, 48, 115, 51, LY, 'concrete'); cw(112, 48, 115, 48); cw(112, 48, 112, 51); cw(115, 48, 115, 51); b.ceiling(112, 48, 115, 51, 0)
    b.box(105.75, -1, 51.2, 124, -0.6, 51.6, 'steel', { kind: 'metal' })
    for (const [x, z] of [[109, 52.5], [118, 52.5], [113.5, 49.5], [122.5, 57], [122.5, 63]]) b.lamp(x, 0, z)
    b.crate(116, 53.3, 0.9, LY); b.barrel(122.3, 60, LY)
    b.enemy(118.5, 52.5, 'shotgun', LY, 'w'); b.enemy(113.5, 49.5, 'sawedoff', LY, 's'); b.enemy(110, 53, 'smg', LY, 'w')
    b.pickup('ammo', 114.5, 48.8, LY); b.pickup('health', 123.3, 55, LY)
    b.checkpoint(121.15, 61, 123.85, 63.5, LY, 's')

    // ——— Лестничная клетка: два марша вниз до −9.6 ———
    const L3 = -9.6, MY = -6.6
    b.floor(116, 66, 126, 81, L3, 'concreteDark')
    b.wallLine(116, 66, 126, 66, { y0: L3, y1: 0, gaps: [[5, 8, LY - L3 + 2.6, LY - L3]] }); b.wallLine(116, 81, 126, 81, { y0: L3, y1: 0 })
    b.wallLine(116, 66, 116, 81, { y0: L3, y1: 0 }); b.wallLine(126, 66, 126, 81, { y0: L3, y1: 0, gaps: [[0.8, 3.8, 2.6]] })
    b.ceiling(116, 66, 126, 81, 0)
    b.floor(116, 66, 126, 71, LY, 'concreteDark')
    b.box(116.15, L3, 66.15, 121.9, LY - 0.3, 71, 'concreteDark', { kind: 'wall' })
    b.box(116.15, L3, 71, 120.1, MY, 76.4, 'concreteDark', { kind: 'wall' })
    b.stairs(118.15, 76.4, 'n', 3.9, MY, LY, { mat: 'concreteDark' })
    b.box(116.15, L3, 76.4, 125.85, MY, 80.85, 'concreteDark', { kind: 'floor' })
    b.stairs(123.875, 71, 's', 3.9, L3, MY, { mat: 'concreteDark' })
    b.box(120.1, L3, 71, 121.9, LY + 1.05, 76.4, 'concreteBand', { kind: 'wall' })
    b.railing(121.9, 71.06, 125.85, 71.06, LY)
    b.lamp(121, 0, 68.5); b.lamp(121, 0, 78.5); b.lamp(123.9, LY - 0.3, 68.5)
    b.enemy(124, 78.6, 'bullpup', MY, 'w'); b.enemy(123.9, 67.6, 'shotgun', L3, 's')
    b.pickup('ammo', 117.5, 79.5, MY)

    // ——— Транспортный туннель 80×16 (−9.6): машины, мешки; снайпер на площадке в конце ———
    const PY = -5.6
    b.floor(126, 60, 206, 76, L3, 'concreteDark')
    b.wallLine(126, 60, 206, 60, { y0: L3, y1: -2.6, gaps: [[70.5, 73.5, 6.6, 4]] }); b.wallLine(126, 76, 206, 76, { y0: L3, y1: -2.6 })
    b.wallLine(206, 60, 206, 76, { y0: L3, y1: -2.6 }); b.wallLine(126, 60, 126, 66, { y0: L3, y1: -2.6 })
    b.ceiling(126, 60, 206, 76, -2.6); b.autoLamps(126, 60, 206, 76, -2.6, 8)
    b.box(196, L3, 60.15, 205.85, PY, 75.85, 'concreteDark', { kind: 'floor' })
    b.stairs(188.8, 68, 'e', 3, L3, PY, { mat: 'steel' })
    b.railing(196.1, 60.15, 196.1, 66.5, PY); b.railing(196.1, 69.5, 196.1, 75.85, PY); b.sandbags(198.5, 72.5, 'z', 2.4, PY)
    m(147, 66.5, 7, 3, 2.6, L3); m(171, 70, 7, 3, 2.6, L3, 'steel'); b.sandbags(137, 71, 'z'); b.crateStack(156, 72.5, 2, 1.2, L3)
    b.block(163, 64, 'z', 2.4, L3); b.crateStack(180, 64, 2, 1.2, L3); b.sandbags(186, 73, 'x', 2.4, L3); b.block(178, 74.5, 'x', 2.4, L3); b.crate(193, 62, 1.2, L3)
    b.barrel(132, 62, L3); b.crate(158, 62, 1.2, L3)
    b.enemy(142, 72.5, 'rifle', L3, 'w'); b.enemy(151, 63, 'smg', L3, 'w'); b.enemy(160, 69, 'shotgun', L3, 'w'); b.enemy(167, 73.5, 'rifle', L3, 'w')
    b.enemy(175, 62.5, 'bullpup', L3, 'w'); b.enemy(184, 70.5, 'rifle', L3, 'w'); b.enemy(190.5, 63, 'smg', L3, 'w')
    b.enemy(203, 72, 'sniper', PY, 'w'); b.enemy(204, 63, 'rifle', PY, 'w')
    b.pickup('ammo', 129, 62, L3); b.pickup('armor', 152, 74.5, L3); b.pickup('health', 165, 61.5, L3); b.pickup('ammo', 182, 75, L3)
    b.pickup('health', 200, 74.5, PY); b.pickup('ammo', 205, 68, PY)

    // ——— Переход к залу реактора; контрольная точка ———
    b.floor(186, 54, 199.5, 57, PY, 'concreteDark'); b.floor(196.5, 57, 199.5, 60, PY, 'concreteDark')
    const pw = (ax, az, bx, bz) => b.wallLine(ax, az, bx, bz, { y0: PY, y1: PY + 3 })
    pw(196.5, 57, 196.5, 60); pw(199.5, 54, 199.5, 60); pw(186, 57, 196.5, 57); pw(186, 54, 186, 57)
    b.ceiling(186, 54, 199.5, 57, PY + 3); b.ceiling(196.5, 57, 199.5, 60, PY + 3)
    b.lamp(198, PY + 3, 57.5); b.lamp(191.5, PY + 3, 55.5)
    b.checkpoint(190, 54.15, 193, 56.85, PY, 'w')

    // ——— Зал реактора 36×40: пол −9.6, галереи на −5.6 вдоль юга и севера ———
    const dx0 = 180, dx1 = 216, dz0 = 14, dz1 = 54
    b.floor(dx0, dz0, dx1, dz1, L3, 'concreteDark')
    b.wallLine(dx0, dz1, dx1, dz1, { y0: L3, y1: 0.4, gaps: [[6, 9, 6.6, 4]] }); b.wallLine(dx0, dz0, dx1, dz0, { y0: L3, y1: 0.4 })
    b.wallLine(dx0, dz0, dx0, dz1, { y0: L3, y1: 0.4, gaps: [[0.5, 3.5, 6.6, 4]] }); b.wallLine(dx1, dz0, dx1, dz1, { y0: L3, y1: 0.4 })
    b.ceiling(dx0, dz0, dx1, dz1, 0.4); b.autoLamps(dx0, dz0, dx1, dz1, 0.4, 8)
    b.floor(dx0, 50, dx1, dz1, PY, 'grating'); b.floor(dx0, dz0, dx1, 18, PY, 'grating')
    b.stairs(212, 42.8, 's', 2.4, L3, PY, { mat: 'steel' }); b.stairs(184, 25.2, 'n', 2.4, L3, PY, { mat: 'steel' })
    b.railing(180.15, 49.94, 210.8, 49.94, PY); b.railing(213.2, 49.94, 215.85, 49.94, PY)
    b.railing(180.15, 18.06, 182.8, 18.06, PY); b.railing(185.2, 18.06, 215.85, 18.06, PY)
    for (const x of [192, 204]) { b.pillar(x, 50.3, L3, PY - 0.3, 0.4, 'steel'); b.pillar(x, 17.7, L3, PY - 0.3, 0.4, 'steel'); b.lamp(x - 4, PY - 0.3, 52); b.lamp(x - 4, PY - 0.3, 16) }
    b.pillar(198, 34, L3, -4, 5, 'metal'); b.box(197.7, -4, 18, 198.3, 0.4, 50, 'steel', { kind: 'metal' })
    m(189, 31, 4, 2.5, 6, L3, 'steel'); m(208, 28, 3, 2.4, 4, L3); m(203, 22, 4, 2.2, 2.5, L3, 'steel')
    b.crateStack(194, 44, 2, 1.2, L3); b.block(205, 40, 'x', 2.4, L3); b.barrel(214, 36, L3); b.barrel(214.6, 36.8, L3)
    b.enemy(214.5, 52, 'smg', PY, 'w'); b.enemy(200, 16, 'rifle', PY, 's'); b.enemy(212, 16, 'bullpup', PY, 's')
    b.enemy(186, 40, 'rifle', L3, 'e'); b.enemy(194, 25, 'shotgun', L3, 's'); b.enemy(206, 34, 'smg', L3, 'w'); b.enemy(193, 37.5, 'bullpup', L3, 'e'); b.enemy(210, 21, 'rifle', L3, 's')
    b.pickup('ammo', 183, 52, PY); b.pickup('health', 214.5, 46, L3); b.pickup('armor', 182, 44, L3); b.pickup('ammo', 214, 16, PY); b.pickup('health', 182, 16, PY)

    // ——— Лестница наверх: два марша с −5.6 до 0 ———
    b.floor(178, 14.5, dx0, 17.5, PY, 'concreteDark')
    b.wallLine(158, 14.5, dx0, 14.5, { y0: PY, y1: 3.6 }); b.wallLine(158, 17.5, dx0, 17.5, { y0: PY, y1: 3.6 })
    b.ceiling(158, 14.5, dx0, 17.5, 3.6)
    b.stairs(178, 16, 'w', 3, PY, -2.8); b.box(168, PY, 14.5, 172.6, -2.8, 17.5, 'concreteDark', { kind: 'floor' })
    b.stairs(168, 16, 'w', 3, -2.8, 0); b.box(158, PY, 14.5, 162.6, 0, 17.5, 'concreteDark', { kind: 'floor' })
    b.lamp(176, 3.6, 16); b.lamp(170, 3.6, 16); b.lamp(160.5, 3.6, 16)
    b.pickup('ammo', 170, 15.3, -2.8)
    b.checkpoint(159, 14.65, 162.4, 17.35, 0, 'w')

    // ——— Двор с капонирами под прожекторами: бетонные стенки ведут змейкой к воротам ———
    const fx0 = 112, fx1 = 158, fz0 = 2, fz1 = 44
    b.floor(fx0, fz0, fx1, fz1, 0, 'asphalt')
    b.wallLine(fx0, fz0, fx1, fz0, { y1: 6 }); b.wallLine(fx0, fz1, fx1, fz1, { y1: 6 }); b.wallLine(fx0, fz0, fx0, fz1, { y1: 6 })
    b.wallLine(fx1, fz0, fx1, fz1, { y1: 6, gaps: [[12.5, 15.5, 2.6]] })
    b.wallLine(145, fz0, 145, 32, { y1: 4, t: 1, mat: 'concrete' }); b.wallLine(130, 14, 130, fz1, { y1: 4, t: 1, mat: 'concrete' })
    for (const [x, z] of [[157.4, 4], [157.4, 42], [146.2, 42], [143.8, 4], [131.2, 4], [143.8, 25], [113, 4], [113, 25], [128.8, 42]]) { b.pillar(x, z, 0, 6.2, 0.25, 'steel'); b.lamp(x, 6.2, z) }
    b.block(155, 16, 'z'); b.block(150, 10, 'x'); b.crateStack(153, 25, 2); b.sandbags(150, 36, 'x')
    m(137, 30, 2.6, 3, 7, 0); b.sandbags(140, 18, 'x'); b.crateStack(134, 22, 2); b.block(141, 8, 'z')
    b.crateStack(118, 12, 2); b.block(124, 22, 'x'); b.sandbags(117, 30, 'x'); m(125, 35, 2.6, 3, 6, 0, 'steel')
    b.box(111.6, 0, 38.5, 112.4, 4, 43.5, 'steel', { kind: 'metal' })                       // ворота
    b.enemy(150, 30, 'rifle', 0, 'n'); b.enemy(154, 40, 'smg', 0, 'n'); b.enemy(148, 5, 'shotgun', 0, 'e')
    b.enemy(138, 12, 'rifle', 0, 's'); b.enemy(133, 6, 'bullpup', 0, 's'); b.enemy(142, 22, 'smg', 0, 's')
    b.enemy(121, 27, 'rifle', 0, 'n'); b.enemy(116, 35, 'shotgun', 0, 'n'); b.enemy(127, 40.5, 'smg', 0, 'n')
    b.pickup('ammo', 156.5, 24); b.pickup('health', 143.5, 40); b.pickup('ammo', 131.5, 12); b.pickup('health', 114, 6); b.pickup('ammo', 128.5, 28)
    b.exit(112.5, 38.5, 116, 43.5)
  }
}
