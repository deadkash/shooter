// 1. Подвал: обучение. Начало — узкие коридоры и три комнаты подряд, с юга на
// север (схема ниже). Дальше — архив со стеллажами змейкой, тесный коридор
// с поворотами, лестничная клетка вниз, двухсветная котельная с галереей
// (низом на запад, по галерее назад на восток), подземный гараж со снайпером
// в дальнем конце и двор, откуда выход на улицу.
// Клетка схемы 3 м: центр клетки (col, row) — (col·3 + 1.5, row·3 + 1.5).
const rows = [
  '##.############', //  0  проход на север, в архив
  '#....##########', //  1  бывший выход
  '#....##########', //  2
  '#....##########', //  3
  '##.############', //  4
  '##.....c....###', //  5  котельная
  '##.p.....p..###', //  6
  '##......=...###', //  7
  '#########.#####', //  8
  '#########.#####', //  9
  '####.......####', // 10  кладовая
  '####.C...c.####', // 11
  '####...b...####', // 12
  '####.=...=.####', // 13
  '####.......####', // 14
  '#######.#######', // 15
  '#######.#######', // 16
  '###.......#####', // 17  первая комната
  '###.c...C.#####', // 18
  '###.......#####', // 19
  '###...#########', // 20
  '###...#########', // 21
  '###.S.#########', // 22
  '###############'  // 23
]
const at = (col, row) => [col * 3 + 1.5, row * 3 + 1.5]
const OPEN = w => [[0, w, 99]]                     // торец коридора — без стены

export default {
  id: 'basement',
  name: 'Подвал',
  desc: 'Обучение. Тесные коридоры и кладовые, архив со стеллажами, котельная с галереей, подземный гараж под прицелом снайпера и двор с выходом на улицу.',
  env: { fog: ['#0b0e11', 14, 50] },
  loadout: ['pistol'],
  build(b) {
    b.grid(rows, { cell: 3, h: 3.2, wall: 'concreteBand', floor: 'concreteDark' })
    const E = (col, row, gun, yaw = 's') => { const [x, z] = at(col, row); b.enemy(x, z, gun, 0, yaw) }
    const P = (kind, col, row) => { const [x, z] = at(col, row); b.pickup(kind, x, z) }
    // Комната / коридор: торцы коридоров открыты (OPEN), стену на стыке
    // строит комната с дверью.
    const room = (x0, z0, x1, z1, o = {}) => b.room(x0, z0, x1, z1, { h: 3.2, wall: 'concreteBand', floor: 'concreteDark', ...o })
    // Стеллаж до потолка поперёк зала (вдоль Z).
    const shelf = (x, z0, z1, h) => {
      b.box(x - 0.4, 0, z0, x + 0.4, 2.8, z1, 'metal', { kind: 'metal' })
      b.box(x - 0.4, 2.8, z0, x + 0.4, h, z1, null, { kind: 'fill', ray: false })
    }
    const car = (x, z, dir, mat) => dir === 'x'
      ? (b.boxAt(x, z, 4.4, 0.9, 1.9, mat, 0.25, { kind: 'metal' }), b.boxAt(x - 0.3, z, 2.4, 0.6, 1.7, mat, 1.15, { kind: 'metal' }))
      : (b.boxAt(x, z, 1.9, 0.9, 4.4, mat, 0.25, { kind: 'metal' }), b.boxAt(x, z - 0.3, 1.7, 0.6, 2.4, mat, 1.15, { kind: 'metal' }))

    // ——— Первые комнаты (схема) ———
    // Первая комната и кладовая — без врагов: ближе 40 м к старту никого.
    P('smg', 6, 19); P('armor', 3, 17)
    // Кладовая.
    P('ammo', 4, 14); P('health', 10, 10)
    // Котельная.
    E(4, 5, 'pistol', 'e'); E(11, 6, 'smg', 'w'); E(6, 7, 'pistol')
    P('health', 2, 7); P('ammo', 11, 7)
    // Бывший выход.
    E(1, 1, 'pistol'); E(4, 3, 'smg')

    // ——— Коридор в архив: x 6..9, z −10..0 ———
    room(6, -10, 9, 0, { doors: { n: OPEN(3), s: OPEN(3) } })

    // ——— Архив: x 0..66, z −24..−10, стеллажи змейкой ———
    room(0, -24, 66, -10, { h: 4, doors: { s: [[6, 3]], n: [[60, 3]] } })
    shelf(16, -24, -14, 4); shelf(28, -20, -10, 4); shelf(40, -24, -14, 4); shelf(52, -20, -10, 4)
    b.crateStack(3, -22.5, 2); b.crate(11, -12); b.block(13, -19, 'z', 2); b.crate(21, -21.5)
    b.crateStack(24, -12.5, 2); b.block(34, -16, 'z', 2.4); b.crate(37, -22.5); b.barrel(45, -11.5)
    b.crate(47, -18.5); b.crateStack(58, -13, 2); b.block(56, -21, 'x', 2); b.barrel(63.5, -12)
    b.enemy(20, -12, 'pistol', 0, 'w'); b.enemy(25, -22, 'smg', 0, 'w')
    b.enemy(34, -12, 'pistol', 0, 'w'); b.enemy(37, -19.5, 'pistol', 0, 'w')
    b.enemy(46, -21.5, 'smg', 0, 'w'); b.enemy(48, -12.5, 'pistol', 0, 'w')
    b.enemy(57, -22.5, 'smg', 0, 'w'); b.enemy(9, -21, 'pistol', 0, 'e')
    b.pickup('ammo', 3, -12); b.pickup('health', 30, -22.5); b.pickup('ammo', 44, -12)
    b.pickup('shotgun', 63.5, -22.5)

    // ——— Тесный коридор с поворотами: на север, на восток, снова на север ———
    room(60, -42, 63, -24, { doors: { s: OPEN(3), e: [[0, 3, 99]] } })
    room(63, -42, 74, -39, { doors: { w: OPEN(3), n: [[8, 3, 99]] } })
    room(71, -60, 74, -42, { doors: { s: OPEN(3), n: OPEN(3) } })
    b.checkpoint(60, -31, 63, -28, 0, 'n')
    b.barrel(73.3, -45); b.crate(71.8, -51, 1)
    b.enemy(72.5, -48, 'pistol', 0, 's'); b.enemy(72.5, -58, 'shotgun', 0, 's')
    b.pickup('ammo', 72.5, -40.5)

    // ——— Лестничная клетка: x 66..82, z −72..−60, вход на 0, низ −4 ———
    room(66, -72, 82, -60, { y: -4, h: 7.2, doors: { s: [[5, 3, 6.4, 4]], w: [[2, 3]] } })
    b.box(71, -4, -64, 82, 0, -60, 'concrete', { kind: 'floor' })            // площадка
    b.stairs(80, -71.2, 's', 3.75, -4, 0)
    b.railing(71, -64, 78.1, -64, 0); b.railing(71, -64, 71, -60, 0)
    b.crate(68, -61.5, 1, -4); b.barrel(67.2, -71, -4)
    b.enemy(68.5, -66, 'smg', -4, 'e'); b.enemy(75, -70.5, 'pistol', -4, 'e')
    b.pickup('health', 67.5, -63, -4)

    // ——— Проход в котельную: x 56..66, z −70..−67 на −4 ———
    room(56, -70, 66, -67, { y: -4, doors: { e: OPEN(3), w: OPEN(3) } })

    // ——— Котельная: x 6..56, z −86..−60, пол −4, потолок 3.5; галерея на 0 у северной стены ———
    room(6, -86, 56, -60, { y: -4, h: 7.5, doors: { e: [[16, 3]], n: [[44, 3, 6.4, 4]] } })
    b.floor(6.15, -85.85, 55.85, -81, 0, 'grating')
    b.railing(10.5, -81, 55.85, -81, 0)
    for (const x of [16, 26, 36, 46]) b.pillar(x, -81.3, -4, -0.3, 0.4, 'steel')
    b.stairs(9, -73.8, 'n', 3, -4, 0, { mat: 'steel' })
    b.autoLamps(6, -81, 56, -60, -0.3, 10)
    // Котлы, трубы, укрытия.
    for (const x of [20, 34, 48]) { b.boxAt(x, -70, 4, 3, 4, 'steel', -4, { kind: 'metal' }); b.pillar(x, -70, -1, 3.5, 0.6, 'steel') }
    b.box(6.15, 1.6, -61.5, 55.85, 2.2, -60.9, 'yellow', { kind: 'metal' })
    b.crateStack(52, -63, 2, 1.2, -4); b.block(41, -64, 'x', 2.4, -4); b.crate(27, -76, 1.2, -4)
    b.block(14, -66, 'z', 2.4, -4); b.barrel(12, -77, -4); b.barrel(30, -63, -4); b.crate(42, -77.5, 1.2, -4)
    b.block(30, -83.4, 'x', 2.4, 0); b.crate(40, -84.6, 1, 0)
    b.enemy(44, -66, 'pistol', -4, 'e'); b.enemy(38, -76, 'smg', -4, 'e'); b.enemy(26, -64, 'pistol', -4, 'e')
    b.enemy(24, -77, 'smg', -4, 'e'); b.enemy(12, -63, 'shotgun', -4, 'e'); b.enemy(14, -78, 'pistol', -4, 'e'); b.enemy(52, -77, 'pistol', -4, 'w')
    b.enemy(22, -83, 'smg', 0, 's'); b.enemy(33, -84.5, 'pistol', 0, 's'); b.enemy(42, -82.5, 'smg', 0, 's')
    b.pickup('ammo', 50, -66, -4); b.pickup('armor', 17, -62, -4); b.pickup('ammo', 8, -66, -4)
    b.pickup('health', 26, -84.5, 0); b.pickup('rifle', 54.5, -84.5, 0)

    // ——— Коридор к гаражу: x 50..53, z −100..−86 ———
    room(50, -100, 53, -86, { doors: { s: OPEN(3), n: OPEN(3) } })
    b.checkpoint(50, -95, 53, -92, 0, 'n')
    b.pickup('ammo', 52.3, -89)

    // ——— Подземный гараж: x 46..150, z −120..−100; снайпер на площадке в дальнем конце ———
    room(46, -120, 150, -100, { h: 3.6, doors: { s: [[4, 3]], e: [[8, 3]] } })
    for (let x = 60; x < 140; x += 12) for (const z of [-113.5, -106.5]) b.pillar(x, z, 0, 3.6, 0.7)
    b.box(46.15, -0.1, -103, 149.85, 0.02, -102.8, 'yellow', { kind: 'floor' })
    car(56, -117.5, 'z', 'containerRed'); car(66, -102.5, 'z', 'containerBlue'); car(78, -117.5, 'z', 'containerGreen')
    car(85, -110, 'x', 'steel'); car(98, -102.5, 'z', 'containerRed'); car(104, -117.5, 'z', 'containerBlue')
    car(116, -110, 'x', 'containerGreen'); car(126, -102.5, 'z', 'steel'); car(132, -117.5, 'z', 'containerRed')
    b.block(72, -110, 'z', 2.4); b.block(110, -106, 'x', 2); b.crateStack(92, -118, 2); b.barrel(122, -113)
    // Будка охраны на подиуме 1.2 м у восточной стены.
    b.box(140, 0, -119.85, 149.85, 1.2, -113, 'concrete', { kind: 'floor' })
    b.stairs(138.2, -116.4, 'e', 2, 0, 1.2)
    b.sandbags(140.6, -118.9, 'z', 1.8, 1.2); b.railing(140, -113, 149.85, -113, 1.2)
    b.enemy(146, -116, 'sniper', 1.2, 'w')
    b.enemy(62, -110, 'pistol', 0, 'n'); b.enemy(74, -104, 'smg', 0, 'w'); b.enemy(82, -116, 'pistol', 0, 'w')
    b.enemy(96, -110, 'rifle', 0, 'w'); b.enemy(108, -104, 'smg', 0, 'w'); b.enemy(112, -117, 'shotgun', 0, 'w')
    b.enemy(124, -108, 'rifle', 0, 'w'); b.enemy(136, -104, 'smg', 0, 'w'); b.enemy(90, -104, 'pistol', 0, 'w'); b.enemy(126, -114, 'shotgun', 0, 'w')
    b.pickup('health', 70, -118.5); b.pickup('ammo', 90, -101.5); b.pickup('armor', 118, -101.5)
    b.pickup('ammo', 128, -118.5); b.pickup('health', 147, -108)

    // ——— Пандус во двор: x 150..162, z −112..−109, подъём на 1.5 м ———
    room(150, -112, 162, -109, { h: 4.2, doors: { w: OPEN(3), e: OPEN(3) } })
    b.stairs(153, -110.5, 'e', 3, 0, 1.5)
    b.box(155.7, 0, -112, 162, 1.5, -109, 'concrete', { kind: 'floor' })
    b.checkpoint(158, -112, 161, -109, 1.5, 'e')

    // ——— Двор: x 162..198, z −130..−92, без крыши, глухие кирпичные стены ———
    const Y = 1.5
    b.box(162, Y - 1, -130, 198, Y, -92, 'asphalt', { kind: 'floor' })
    b.wallLine(162, -130, 198, -130, { y0: Y, y1: Y + 7, mat: 'brick' })
    b.wallLine(162, -92, 198, -92, { y0: Y, y1: Y + 7, mat: 'brick' })
    b.wallLine(162, -130, 162, -92, { y0: Y, y1: Y + 7, mat: 'brick', gaps: [[18, 21, 2.7]] })
    b.wallLine(198, -130, 198, -92, { y0: Y, y1: Y + 7, mat: 'brick', gaps: [[3, 8, 4]] })
    for (const [x, z] of [[170, -126], [190, -126], [170, -100], [190, -100], [180, -113]]) b.lamp(x, Y + 5, z, '#ffd9a0')
    b.container(172, -122, 'x', 'blue', Y); b.container(167.5, -110.5, 'z', 'red', Y); b.container(186, -104, 'x', 'orange', Y); b.container(193.5, -117, 'z', 'green', Y)
    b.crateStack(168, -101, 2, 1.2, Y); b.sandbags(178, -112, 'z', 3, Y); b.block(186, -122, 'x', 2.4, Y)
    b.barrel(176, -96, Y); b.barrel(177, -95.4, Y); b.crate(184, -114, 1.2, Y); b.sandbags(193, -106, 'x', 2.4, Y)
    b.box(197.7, Y, -127, 197.85, Y + 4, -122, 'metal', { kind: 'metal' })    // ворота на улицу
    b.exit(194, -127, 197, -122, Y)
    b.enemy(174, -126.5, 'smg', Y, 'w'); b.enemy(172, -96.5, 'rifle', Y, 's'); b.enemy(184, -112, 'shotgun', Y, 'w')
    b.enemy(190, -122, 'smg', Y, 'w'); b.enemy(191, -98, 'rifle', Y, 'w'); b.enemy(194.5, -112, 'pistol', Y, 'w'); b.enemy(186, -128, 'shotgun', Y, 'n')
    b.pickup('ammo', 165, -126, Y); b.pickup('health', 171, -95, Y); b.pickup('ammo', 188, -128, Y)
  }
}
