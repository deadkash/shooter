// 3. Склад: ночная смена. Старт у фуры в приямке погрузочной рампы, наверх —
// на платформу, оттуда в зал со стеллажами: три прохода змейкой (стеллажи
// 5 м, поверх не видно). Дальше — цех, разделённый стеной; перейти можно
// только через контору на антресоли (лестница вверх, контора, лестница вниз).
// Ворота отгрузки открыты: дальше — двор с фурами, высотный склад со снайпером
// на антресоли в дальнем конце, сортировочный цех (по галерее над конвейерами),
// лестничная клетка вниз, тесный коридор холодильников и погрузочный док с
// выходом. Ближе 40 м к старту врагов нет: зал со стеллажами — разминка.
// Пол зала — y 0, приямок у ворот — y −1.2.
const CY = 8                                    // потолок зала
const MY = 3.6                                  // пол антресоли

export default {
  id: 'depot',
  name: 'Склад',
  desc: 'Ночной склад: стеллажи и контора на антресоли, двор с фурами, высотный склад под прицелом снайпера, сортировочный цех с галереей, холодильники и погрузочный док.',
  env: { fog: ['#0c0d10', 16, 58] },
  loadout: ['pistol', 'shotgun'],
  build(b) {
    const wl = (ax, az, bx, bz, y0, y1, gaps = [], mat = 'concreteBand') => b.wallLine(ax, az, bx, bz, { y0, y1, mat, gaps })
    // Стеллаж вдоль X: стальная спинка, по обе стороны ящики на полках в
    // 1–4 яруса, стойки. Сверху до потолка — невидимый упор (не залезть).
    const rack = (x0, x1, z0, z1, seed) => {
      const zc = (z0 + z1) / 2
      b.box(x0, 0, zc - 0.08, x1, 5, zc + 0.08, 'metal', { kind: 'metal' })
      b.box(x0, 5, z0, x1, CY, z1, null, { kind: 'fill', ray: false })
      for (let x = x0, i = 0; x < x1 - 0.5; x += 2, i++) {
        for (const [s, za, zb] of [[0, z0, zc - 0.08], [1, zc + 0.08, z1]]) {
          const n = 1 + ((i * 7 + s * 3 + seed) % 4)
          for (let k = 0; k < n; k++) b.box(x + 0.15, k * 1.25, za + 0.05, x + 1.85, k * 1.25 + 1.15, zb - 0.05, 'crate', { kind: 'crate', uv: 'box' })
        }
        b.box(x, 0, z0, x + 0.12, 5, z0 + 0.12, 'yellow', { kind: 'metal' }); b.box(x, 0, z1 - 0.12, x + 0.12, 5, z1, 'yellow', { kind: 'metal' })
      }
    }
    const forklift = (x, z) => { b.boxAt(x, z, 2.4, 1.3, 1.3, 'yellow', 0, { kind: 'metal' }); b.boxAt(x - 1.3, z, 0.2, 2.4, 1.1, 'steel', 0, { kind: 'metal' }) }

    // ——— Рампа: x 0..32, z 0..16. Приямок z 0..7 (y −1.2), платформа z 7..16 ———
    b.floor(0, 0, 32, 7, -1.2, 'asphalt')
    b.box(0, -1.2, 7, 32, 0, 16, 'concrete', { kind: 'floor' })
    b.box(0, -0.2, 6.9, 32, 0.05, 7.1, 'yellow', { kind: 'floor' })        // кромка рампы
    wl(0, 0, 32, 0, -1.2, 7); wl(0, 0, 0, 16, -1.2, 7); wl(32, 0, 32, 16, -1.2, 7)
    for (const x of [4, 12, 20]) b.box(x, -1.2, 0.15, x + 6, 3.6, 0.3, 'metal', { kind: 'metal' })   // ворота
    b.ceiling(0, 0, 32, 16, 7, 'roof'); b.autoLamps(0, 0, 32, 16, 7, 7)
    b.stairs(25, 4.75, 's', 3, -1.2, 0)
    b.box(8, -1.2, 1, 20, 2.4, 4, 'containerBlue', { kind: 'metal' })        // полуприцеп
    b.boxAt(14, 2.5, 1.2, 0.9, 2.2, 'steel', -1.2, { kind: 'metal' })
    b.crateStack(18, 12, 2); b.crate(19.3, 13.2); b.block(27, 9.5, 'x'); b.crateStack(10, 14.5, 2)
    b.crate(6, 10); b.sandbags(29.5, 13.5, 'z', 2)

    // ——— Зал: x 0..56, z 16..36, потолок 8 ———
    b.floor(0, 16, 56, 36, 0, 'concreteDark')
    wl(0, 16, 32, 16, 0, CY, [[2, 6, 3]]); wl(32, 16, 56, 16, 0, CY)
    wl(0, 16, 0, 36, 0, CY); wl(56, 16, 56, 36, 0, CY, [[0.5, 5.5, 4]]); wl(0, 36, 56, 36, 0, CY)
    wl(32, 16, 32, 36, 0, CY, [[14.2, 19.7, 3]])
    b.ceiling(0, 16, 56, 36, CY, 'roof')
    // Стеллажи: проходы змейкой (z 16..21.4 → 23..28.4 → 30..36).
    b.autoLamps(0, 16, 32, 36, CY, 7)
    rack(0, 26, 21.4, 23, 0); rack(6, 32, 28.4, 30, 2)
    forklift(12, 19.5); b.crate(20, 17.2); b.barrel(23.5, 20.4); b.crateStack(30.6, 17.3, 2)
    b.crate(24, 24.2); forklift(14, 27); b.crateStack(7.5, 24.3, 2); b.barrel(2, 27.3)
    b.crate(10, 34.6); b.block(18, 31.6, 'x'); b.crateStack(26, 34.5, 2); b.barrel(29, 31)

    // ——— Цех: стена x 44 делит его; переход — контора на антресоли x 38..50, z 16..26 ———
    wl(44, 16, 44, 26, 0, MY - 0.3); wl(44, 26, 44, 36, 0, CY)
    b.floor(38, 16, 50, 26, MY, 'planks')
    for (const x of [38.3, 49.7]) b.pillar(x, 25.7, 0, MY - 0.3, 0.4, 'steel')
    // Контора: стены до потолка, окна в обе половины цеха, перегородка с дверью.
    wl(38, 16, 38, 26, MY, CY, [[3, 7, 2.3, 1]], 'plaster'); wl(50, 16, 50, 26, MY, CY, [[3, 7, 2.3, 1]], 'plaster')
    wl(38, 26, 50, 26, MY, CY, [[1.8, 4.2, 2.4], [7.8, 10.2, 2.4]], 'plaster')
    wl(44, 16, 44, 26, MY, CY, [[3, 5.4, 2.4]], 'plaster')
    b.ceiling(38.15, 16.15, 49.85, 25.85, MY + 2.9, 'ceiling', 0.1)
    b.lamp(41, MY + 2.9, 21); b.lamp(47, MY + 2.9, 21)
    b.lamp(41, MY - 0.3, 21); b.lamp(47, MY - 0.3, 21)
    b.autoLamps(32, 26, 56, 36, CY, 7); b.lamp(35, CY, 20); b.lamp(53, CY, 20)
    b.block(41, 17, 'x', 2.4, MY); b.block(46.5, 24.5, 'x', 2, MY); b.crate(49, 17, 1, MY)
    // Лестницы: вверх в западной половине, вниз — в восточной.
    b.stairs(41, 32.75, 'n', 2, 0, MY, { mat: 'steel' })
    b.stairs(47, 32.75, 'n', 2, 0, MY, { mat: 'steel' })
    b.crateStack(35, 21, 2); b.crate(36.5, 33.5); b.barrel(43, 28)
    b.crate(52.5, 28.5); b.crateStack(51, 33.5, 2); b.block(53.5, 23.5, 'z', 2)

    b.start(3, 3.5, -1.2, 'e')
    // Враги: рампа и почти все проходы пусты (ближе 40 м к старту никого);
    // первый — в дальнем конце последнего прохода.
    b.enemy(30.5, 34.6, 'smg', 0, 'w')
    // Цех и контора.
    b.enemy(42.5, 34.5, 'smg', 0, 'w')
    b.enemy(40.5, 19, 'rifle', MY, 'w'); b.enemy(47, 20.5, 'smg', MY, 'w')
    b.enemy(53, 30.5, 'rifle', 0, 'w'); b.enemy(52.5, 34.6, 'shotgun', 0, 'w')
    // Предметы.
    b.pickup('ammo', 3.5, 13); b.pickup('armor', 1.5, 17.5); b.pickup('rifle', 30, 22.2)
    b.pickup('health', 2, 29.2); b.pickup('ammo', 33.5, 33); b.pickup('health', 42.5, 17.5, MY)
    b.pickup('ammo', 49, 31)

    const OPEN = w => [[0, w, 99]]
    const room = (x0, z0, x1, z1, o = {}) => b.room(x0, z0, x1, z1, { h: 3.2, wall: 'concreteBand', floor: 'concreteDark', ...o })
    const truck = (x, z, dir, color) => {
      b.container(x, z, dir, color)
      if (dir === 'x') b.boxAt(x + 4.4, z, 2.4, 2.8, 2.4, 'steel', 0, { kind: 'metal' })
      else b.boxAt(x, z + 4.4, 2.4, 2.8, 2.4, 'steel', 0, { kind: 'metal' })
    }
    // Стеллаж у стены (вдоль Z): задняя стенка и ящики в 1–3 яруса.
    const wallRack = (x0, x1, z0, z1, seed) => {
      const back = x0 < 125 ? [x0, x0 + 0.15] : [x1 - 0.15, x1]
      b.box(back[0], 0, z0, back[1], 5, z1, 'metal', { kind: 'metal' })
      for (let z = z0, i = 0; z < z1 - 0.5; z += 2, i++) {
        const n = 1 + ((i * 5 + seed) % 3)
        for (let k = 0; k < n; k++) b.box(x0 + 0.2, k * 1.25, z + 0.1, x1 - 0.2, k * 1.25 + 1.15, z + 1.9, 'crate', { kind: 'crate', uv: 'box' })
        if (i % 2 === 0) b.box(x0 < 125 ? x1 - 0.12 : x0, 0, z, x0 < 125 ? x1 : x0 + 0.12, 5, z + 0.12, 'yellow', { kind: 'metal' })
      }
    }

    // ——— Двор с фурами: x 56..112, z 4..44, без крыши ———
    b.floor(56, 4, 112, 44, 0, 'asphalt')
    const fence = (ax, az, bx, bz) => b.wallLine(ax, az, bx, bz, { y1: 5, mat: 'brick' })
    fence(56, 4, 112, 4); fence(56, 44, 112, 44); fence(56, 4, 56, 16); fence(56, 36, 56, 44); fence(112, 40, 112, 44)
    for (const [x, z] of [[66, 9], [82, 9], [98, 9], [66, 39], [82, 39], [98, 39], [106, 24]]) b.lamp(x, 6, z, '#ffd9a0')
    b.container(62, 15.95, 'z', 'blue'); b.container(62, 22.05, 'z', 'red')          // заслон у ворот
    truck(74, 12, 'x', 'red'); truck(86, 30, 'x', 'green'); truck(100, 13, 'z', 'orange')
    b.crateStack(70, 26, 2); b.crate(71.3, 27.2); forklift(80, 21); b.block(94, 22, 'z', 2.4)
    b.crateStack(106, 34, 2); b.block(92, 40, 'x', 2.4); b.sandbags(78, 40.5, 'x', 2.4); b.barrel(66, 41); b.barrel(66.8, 41.6)
    b.checkpoint(56.3, 16.5, 58.5, 21.5, 0, 'e')
    b.enemy(72, 8, 'smg', 0, 'w'); b.enemy(70, 34, 'pistol', 0, 'w'); b.enemy(84, 20, 'rifle', 0, 'w')
    b.enemy(92, 8, 'shotgun', 0, 'w'); b.enemy(96, 38, 'smg', 0, 'w'); b.enemy(104, 26, 'rifle', 0, 'w')
    b.enemy(108, 8, 'bullpup', 0, 'w')
    b.pickup('ammo', 58.5, 6); b.pickup('bullpup', 58.5, 42); b.pickup('health', 100, 42)

    // ——— Высотный склад: x 112..138, z −64..40, потолок 10; антресоль на 4 в северном торце ———
    const AY = 4
    room(112, -64, 138, 40, { h: 10, ceil: 'roof', lamps: false, doors: { w: [[98, 4, 3.5]], n: [[2, 3, AY + 2.4, AY]] } })
    b.autoLamps(112, -56, 138, 40, 10, 12)
    wallRack(112.15, 115.5, -46, 30, 1); wallRack(134.5, 137.85, -46, 30, 2)
    for (const [z0, z1] of [[-40, -30], [-16, -6], [8, 18]]) b.box(124.2, 0, z0, 125.8, 2.4, z1, 'metal', { kind: 'metal' })
    b.crateStack(120, 26, 2); b.block(130, 16, 'x', 2.4); forklift(120, 4); b.crate(131, -2); b.crateStack(129, -26, 2)
    b.block(119, -22, 'x', 2.4); b.crate(120, -38); b.block(131, -46, 'x', 2.4); b.crate(118, 33); b.barrel(132, 30)
    b.floor(112.15, -63.85, 137.85, -56, AY, 'grating')
    b.railing(112.15, -56, 121.9, -56, AY); b.railing(125.1, -56, 137.85, -56, AY)
    b.stairs(123.5, -48.8, 'n', 3, 0, AY, { mat: 'steel' })
    for (const x of [116, 131]) b.pillar(x, -56.3, 0, AY - 0.3, 0.4, 'steel')
    b.autoLamps(112, -64, 138, -56, AY - 0.3, 10); b.autoLamps(112, -64, 138, -56, 10, 12)
    b.sandbags(130, -57, 'x', 3, AY)
    b.enemy(130, -60, 'sniper', AY, 's'); b.enemy(135, -60, 'smg', AY, 's')
    b.enemy(130, 24, 'smg', 0, 's'); b.enemy(119, 12, 'shotgun', 0, 's'); b.enemy(128, 2, 'rifle', 0, 's')
    b.enemy(117, -10, 'smg', 0, 's'); b.enemy(131, -20, 'bullpup', 0, 's'); b.enemy(122, -32, 'rifle', 0, 's')
    b.enemy(133, -42, 'smg', 0, 's'); b.enemy(118, -48, 'shotgun', 0, 's')
    b.pickup('ammo', 114.5, 36); b.pickup('health', 136.5, 34); b.pickup('ammo', 118, -18)
    b.pickup('armor', 136.5, -50); b.pickup('health', 113.5, -62, AY); b.pickup('ammo', 126.5, -62, AY)

    // ——— Проход в цех: x 114..117, z −70..−64 на 4 ———
    room(114, -70, 117, -64, { y: AY, h: 3, doors: { s: OPEN(3), n: OPEN(3) } })
    b.checkpoint(114, -68.5, 117, -65.5, AY, 'n')

    // ——— Сортировочный цех: x 50..120, z −100..−70, потолок 10; галерея на 4 у южной стены ———
    room(50, -100, 120, -70, { h: 10, ceil: 'roof', lamps: false, doors: { s: [[64, 3, AY + 2.4, AY]], w: [[26, 3, AY + 2.4, AY]] } })
    b.autoLamps(50, -100, 120, -74, 10, 12)
    b.floor(50.15, -74, 119.85, -70.15, AY, 'grating')
    b.railing(50.15, -74, 83.5, -74, AY); b.railing(86.5, -74, 119.85, -74, AY)
    b.stairs(85, -81.2, 's', 3, 0, AY, { mat: 'steel' })
    for (let x = 60; x < 120; x += 10) b.pillar(x, -74.3, 0, AY - 0.3, 0.4, 'steel')
    b.autoLamps(50, -74, 120, -70, AY - 0.3, 12)
    // Конвейеры с посылками, клетка сортировки.
    for (const [x0, x1, z] of [[56, 80, -86], [90, 114, -86], [60, 84, -94], [94, 116, -94]]) {
      b.box(x0, 0, z - 0.6, x1, 1, z + 0.6, 'steel', { kind: 'metal' })
      for (let x = x0 + 2; x < x1 - 1; x += 5) b.box(x - 0.4, 1, z - 0.4, x + 0.4, 1.6, z + 0.4, 'crate', { kind: 'crate', uv: 'box' })
    }
    b.crateStack(108, -79, 2); b.block(96, -80, 'x', 2.4); b.crate(72, -79); b.crateStack(54, -97.5, 2)
    b.crate(80, -73, 1, AY); b.block(100, -72.5, 'x', 2, AY); b.crate(66, -72.8, 1, AY)
    b.enemy(106, -82, 'smg', 0, 's'); b.enemy(96, -97, 'rifle', 0, 's'); b.enemy(88, -90, 'pistol', 0, 's')
    b.enemy(76, -80, 'shotgun', 0, 's'); b.enemy(68, -97, 'smg', 0, 's'); b.enemy(58, -82, 'rifle', 0, 's')
    b.enemy(92, -72, 'smg', AY, 'e'); b.enemy(60, -72, 'bullpup', AY, 'e')
    b.pickup('ammo', 110, -72.5, AY); b.pickup('health', 78, -71.5, AY); b.pickup('ammo', 54, -72, AY)
    b.pickup('armor', 52, -90)

    // ——— Лестничная клетка вниз: проход x 44..50 на 4, клетка x 30..44, z −84..−56 ———
    room(44, -74, 50, -71, { y: AY, h: 3, doors: { e: OPEN(3), w: OPEN(3) } })
    room(30, -84, 44, -56, { h: 7.4, doors: { e: [[10, 3, AY + 2.4, AY]], w: [[24, 3]] } })
    b.box(38, 0, -76, 43.85, AY, -69, 'concrete', { kind: 'floor' })
    b.stairs(40, -61.8, 'n', 3.6, 0, AY)
    b.railing(38, -76, 38, -69, AY); b.railing(41.8, -69, 43.85, -69, AY)
    b.crate(31.5, -76); b.barrel(35, -82.5)
    b.enemy(33, -80, 'smg', 0, 'e'); b.enemy(32, -66, 'shotgun', 0, 'e')
    b.pickup('health', 31.5, -82.5)

    // ——— Коридор холодильников: на запад, затем на север; ниша с аптечкой ———
    room(14, -60, 30, -57, { doors: { e: OPEN(3), n: [[0, 3, 99]] } })
    room(14, -86, 17, -60, { doors: { s: OPEN(3), n: OPEN(3), e: [[11.5, 2]] } })
    room(17, -76, 23, -70, { wall: 'plaster', floor: 'tile', doors: { w: OPEN(6) } })
    b.pickup('ammo', 27.5, -58.5); b.pickup('health', 21.5, -74.5)
    b.enemy(15.5, -84, 'sawedoff', 0, 's'); b.enemy(15.5, -66, 'shotgun', 0, 's'); b.enemy(21.5, -71.5, 'pistol', 0, 'w')

    // ——— Погрузочный док: x −20..30, z −112..−86, выход — ворота в западной стене ———
    room(-20, -112, 30, -86, { h: 6, ceil: 'roof', doors: { s: [[34, 3]], w: [[12, 4, 3.5]] } })
    truck(-6, -108.5, 'x', 'blue'); truck(14, -108.5, 'x', 'red')
    b.crateStack(24, -96, 2); b.block(18, -92, 'x', 2.4); forklift(6, -96); b.crate(-2, -90); b.crateStack(-10, -96, 2)
    b.block(-15, -104, 'z', 2.4); b.barrel(26, -110); b.sandbags(0, -100, 'z', 2.4)
    b.box(-20.1, 0, -100, -19.95, 3.5, -96, 'metal', { kind: 'metal' })
    b.exit(-19.5, -100, -16.5, -96, 0)
    b.enemy(22, -104, 'smg', 0, 'n'); b.enemy(8, -92, 'rifle', 0, 'e'); b.enemy(4, -104, 'shotgun', 0, 'e')
    b.enemy(-6, -92, 'bullpup', 0, 'e'); b.enemy(-12, -102, 'smg', 0, 'e'); b.enemy(-17, -90, 'rifle', 0, 'e')
    b.pickup('ammo', 28, -88); b.pickup('health', 2, -110.5); b.pickup('ammo', -15, -109)
  }
}
