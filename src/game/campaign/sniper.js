// 6. Снайпер: закат. Карниз шириной 4 м на высоте 8 м вдоль северной скалы,
// с запада на восток (x 0..180). К югу — пропасть с водой на дне, за ней —
// долина: дорога с грузовиками, лагеря, вышки, бункер. До долины не дойти:
// всех снимаем с карниза винтовкой. В конце карниза — штольня в восточную
// скалу: бункер ближнего боя (караулка, узкий коридор, двухэтажный зал,
// длинный склад, лестница наверх) и выход на второй карниз над карьером
// (z RIDGE..Z2, с востока на запад) — там новые цели. Выход в западной скале
// второго карниза открывается, когда убиты все (и в бункере тоже).
// Стрелки с винтовками видят на 60 м, снайперы — на 120: дальние позиции — им.
const L = 180, Y = 8, Z1 = 4             // карниз: x 0..L, z 0..Z1, верх Y
const BANK = 30, FAR = 100               // южный берег пропасти и дальние скалы
const RIDGE = 124, Z2 = 128              // второй карниз: z RIDGE..Z2, верх Y
const BANK2 = 154, VAL2 = 224, END = 239 // второй берег, дальняя скала карьера, край карты

export default {
  id: 'sniper',
  name: 'Снайпер',
  desc: 'Карниз над долиной на закате, бункер в скале и второй карниз над карьером: сними всех, и выход откроется.',
  env: { sky: 'sunset', fog: ['#d9a07a', 90, 260] },
  loadout: ['sniper', 'pistol'],
  killAll: true,
  killY: -6,
  build(b) {
    b.fence(-10, -10, 216, END, 40)
    b.water(-20)
    // ——— Скалы: под карнизом и за ним, торцы, дальняя стена ———
    b.box(0, -26, -10, L, Y, Z1, 'sand')                                   // скала, верх — карниз
    for (let x = 0; x < L; x += 12) b.box(x, Y, -10, x + 12, Y + 6 + (x * 7 % 5), 0, x % 24 ? 'sand' : 'concrete')
    b.box(-10, -26, -10, 0, 24, END, 'sand')
    for (let x = 0; x < L; x += 20) b.box(x, -26, FAR, x + 20, 16 + (x * 3 % 11), RIDGE, x % 40 ? 'concreteDark' : 'sand')
    b.box(0, -27, Z1, L, -26, BANK, 'concreteDark')                        // дно пропасти
    b.box(0, -26, BANK, L, 0, FAR, 'sand', { kind: 'ground' })             // долина

    // ——— Карниз: парапет 1 м, над ним невидимая стенка (не спрыгнуть) ———
    b.box(0, Y, Z1 - 0.3, L, Y + 1, Z1, 'concrete', { kind: 'wall' })
    b.box(0, Y + 1, Z1 - 0.3, L, Y + 3, Z1, null, { kind: 'fence', ray: false })
    // Высокие укрытия — обломки стены у парапета.
    for (const x of [14, 34, 52, 92, 110, 128, 160]) b.boxAt(x, Z1 - 0.65, 2.6, 2.3, 0.7, 'brick', Y, { kind: 'wall' })
    b.sandbags(44, 2.6, 'x', 2.4, Y); b.sandbags(118, 2.6, 'x', 2.4, Y); b.sandbags(170, 2.6, 'x', 2.4, Y)
    // Будки на карнизе: двери в торцах, окна на юг; внутри — свой.
    // z0 — северный край карниза; blind — без окна (глухая будка).
    const hut = (x0, z0 = 0, blind = false) => {
      const x1 = x0 + 8
      b.wallLine(x0, z0, x0, z0 + Z1, { y0: Y, y1: Y + 3, mat: 'planks', gaps: [[0.6, 2.8, 2.5]] })
      b.wallLine(x1, z0, x1, z0 + Z1, { y0: Y, y1: Y + 3, mat: 'planks', gaps: [[0.6, 2.8, 2.5]] })
      b.wallLine(x0, z0 + Z1 - 0.15, x1, z0 + Z1 - 0.15, { y0: Y, y1: Y + 3, mat: 'planks', gaps: blind ? [] : [[1.5, 6.5, 1.0, 1.2]] })
      b.ceiling(x0, z0, x1, z0 + Z1, Y + 3, 'planks', 0.15)
      b.lamp(x0 + 4, Y + 3, z0 + 1.8)
    }
    hut(72); hut(136)
    b.crate(78.5, 0.9, 1.1, Y); b.crate(142.5, 0.9, 1.1, Y)
    b.enemy(77.5, 2.4, 'smg', Y, 'w'); b.enemy(141.5, 2.4, 'pistol', Y, 'w')

    b.start(4, 2, Y, 'e')
    b.pickup('armor', 10, 1.2, Y)
    for (const x of [26, 60, 96, 126, 158]) b.pickup('ammo', x, 1.2, Y)
    for (const x of [48, 105, 150]) b.pickup('health', x, 1.2, Y)

    // ——— Долина. Дорога вдоль берега с грузовиками ———
    b.box(0, 0, 38, L, 0.03, 44, 'asphalt', { kind: 'floor' })
    const truck = (x, z, cab) => { b.boxAt(x, z, 7, 2.8, 2.4, 'metal', 0, { kind: 'metal' }); b.boxAt(x + 4.6, z, 2.2, 2.2, 2.3, cab, 0, { kind: 'metal' }) }
    truck(24, 40, 'containerGreen'); truck(98, 41.5, 'containerRed'); truck(150, 40, 'containerBlue')
    b.enemy(33, 42, 'rifle', 0, 'n'); b.enemy(107, 43, 'smg', 0, 'n')
    // Пост на дороге: мешки, шлагбаум.
    b.sandbags(70, 46, 'x', 3); b.sandbags(68, 47.5, 'z', 2)
    b.pillar(76, 45, 0, 1.2, 0.3, 'yellow'); b.box(76, 1.0, 38, 76.12, 1.15, 45, 'yellow', { kind: 'railing', solid: false })
    b.enemy(70, 47.6, 'rifle', 0, 'n'); b.enemy(82, 52, 'rifle', 0, 'n')
    // Западный лагерь: палатки, ящики, костёр.
    const tent = (x, z) => { b.boxAt(x, z, 4, 1.8, 3, 'containerGreen', 0, { kind: 'metal' }); b.boxAt(x, z, 4.4, 0.25, 3.4, 'planks', 1.8, { kind: 'ceiling' }) }
    tent(22, 60); tent(42, 62); b.crateStack(32, 56, 2); b.crate(46, 54); b.barrel(34, 61)
    b.enemy(38, 54, 'rifle', 0, 'n'); b.enemy(24, 56, 'smg', 0, 'n')
    // Вышки: опоры, площадка на 9 м с бортиком, крыша; снайпер или стрелок наверху.
    const tower = (x, z) => {
      for (const [dx, dz] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) b.pillar(x + dx, z + dz, 0, 11.6, 0.25, 'planks')
      b.box(x - 1.8, 8.7, z - 1.8, x + 1.8, 9, z + 1.8, 'planks', { kind: 'floor' })
      b.box(x - 1.8, 9, z - 1.8, x + 1.8, 10, z - 1.6, 'planks', { kind: 'wall' })
      b.box(x - 2, 11.6, z - 2, x + 2, 11.8, z + 2, 'roof', { kind: 'ceiling' })
      b.lamp(x, 11.5, z, '#ffb070')
    }
    tower(55, 70); tower(145, 56)
    b.enemy(55, 70.4, 'sniper', 9, 'n'); b.enemy(145, 56.4, 'rifle', 9, 'n')
    // Топливные баки и контейнеры в середине.
    b.boxAt(92, 60, 3, 4, 3, 'steel', 0, { kind: 'metal' }); b.boxAt(97, 61, 3, 4, 3, 'steel', 0, { kind: 'metal' })
    b.container(110, 66, 'x', 'orange'); b.container(110, 66, 'x', 'blue', 2.6)
    b.enemy(94.5, 57, 'rifle', 0, 'n')
    // Бункер: бетонная коробка, амбразура, снайпер на крыше за мешками.
    b.box(104, 0, 78, 122, 3.5, 88, 'concreteDark')
    b.box(108, 1.6, 77.9, 118, 2.2, 78, 'steel', { kind: 'metal' })
    b.sandbags(113, 78.6, 'x', 4, 3.5)
    b.enemy(113, 79.6, 'sniper', 3.5, 'n')
    // Восточный лагерь.
    tent(126, 60); tent(134, 64); b.block(130, 52, 'x'); b.crateStack(138, 55, 2)
    b.enemy(126, 53.5, 'rifle', 0, 'n'); b.enemy(136, 58, 'rifle', 0, 'n')
    // Дальняя скала-уступ на востоке — третий снайпер; у ворот — автоматчик.
    b.boxAt(160, 88, 8, 4, 6, 'sand')
    b.enemy(160, 86, 'sniper', 4, 'n')
    b.block(166, 48, 'x'); b.enemy(166, 49.5, 'smg', 0, 'n')

    // ═══════════ Продолжение: бункер в восточной скале и второй карниз ═══════════
    const wl = (ax, az, bx, bz, y0, y1, gaps = [], mat = 'concreteBand') => b.wallLine(ax, az, bx, bz, { y0, y1, mat, gaps })
    const slab = (x0, z0, x1, z1, y0, y1) => b.box(x0, y0, z0, x1, y1, z1, 'concrete', { kind: 'floor' })
    // Восточная скала — кусками вокруг двух штолен (z 0.3..3.6 и Z2A..Z2B, пол Y).
    const Z2A = RIDGE + 0.3, Z2B = Z2 - 0.3
    b.box(L, -26, -10, L + 10, 24, 0.3, 'sand')
    b.box(L, -26, 0.3, L + 10, Y, 3.6, 'sand'); b.box(L, Y + 3, 0.3, L + 10, 24, 3.6, 'sand')
    b.box(L, -26, 3.6, L + 10, 24, Z2A, 'sand')
    b.box(L, -26, Z2A, L + 10, Y, Z2B, 'sand'); b.box(L, Y + 3, Z2A, L + 10, 24, Z2B, 'sand')
    b.box(L, -26, Z2B, L + 10, 24, END, 'sand')
    b.lamp(L + 3, Y + 3, 2); b.lamp(L + 6, Y + 3, 2); b.lamp(L + 3, Y + 3, RIDGE + 2); b.lamp(L + 6, Y + 3, RIDGE + 2)

    // ——— Штольня 1: x 190..196 ———
    b.floor(190, 0.3, 196, 3.6, Y); wl(190, 0.15, 196, 0.15, Y, Y + 3); wl(190, 3.75, 196, 3.75, Y, Y + 3)
    b.ceiling(190, 0.15, 196, 3.75, Y + 3); b.lamp(193, Y + 3, 2)

    // ——— Караулка: x 196..214, z −4..12 ———
    b.room(196, -4, 214, 12, { y: Y, h: 3.6, doors: { w: [[4.3, 3.3]], s: [[7.15, 3.2]] } })
    b.crateStack(200, -1.5, 2); b.crate(206, 5, 1.2, Y); b.block(210.5, 3, 'z', 2.4, Y); b.barrel(212.5, 10.5, Y)
    b.enemy(209, 8.5, 'smg', Y, 'w'); b.enemy(200.5, 9.5, 'pistol', Y, 'n'); b.enemy(212, -2.6, 'revolver', Y, 'w')
    b.pickup('health', 212.5, -2.5, Y); b.pickup('ammo', 198, 10.5, Y)

    // ——— Узкий коридор на юг: x 203..206.5, z 12..40; ниша на восток ———
    b.floor(203, 12, 206.5, 40, Y)
    wl(203, 12, 203, 40, Y, Y + 3); wl(206.5, 12, 206.5, 40, Y, Y + 3, [[12.2, 14.8]])
    b.ceiling(203, 12, 206.5, 40, Y + 3)
    b.floor(206.5, 24, 209.5, 27, Y); wl(206.5, 24, 209.5, 24, Y, Y + 3); wl(206.5, 27, 209.5, 27, Y, Y + 3); wl(209.5, 24, 209.5, 27, Y, Y + 3)
    b.ceiling(206.5, 24, 209.5, 27, Y + 3)
    for (const z of [16, 24, 32, 38]) b.lamp(204.75, Y + 3, z)
    b.lamp(208, Y + 3, 25.5)
    b.crate(203.8, 21, 1, Y); b.barrel(205.7, 30, Y)
    b.enemy(208.3, 25.5, 'sawedoff', Y, 'w'); b.enemy(204.75, 37.5, 'shotgun', Y, 'n')
    b.pickup('shotgun', 208.5, 24.8, Y); b.pickup('ammo', 208.5, 26.3, Y)

    // ——— Двухэтажный зал: x 196..214, z 40..60, пол Y−4, галерея на Y ———
    const LO = Y - 4
    b.floor(196, 40, 214, 60, LO)
    wl(196, 40, 214, 40, LO, Y + 4, [[7.15, 10.35, 6.6, 4]]); wl(196, 40, 196, 60, LO, Y + 4); wl(214, 40, 214, 60, LO, Y + 4)
    wl(196, 60, 214, 60, LO, Y + 4, [[3, 7, 2.6]])
    b.ceiling(196, 40, 214, 60, Y + 4); b.autoLamps(196, 40, 214, 60, Y + 4, 8)
    b.floor(196, 40, 214, 46, Y, 'grating')
    b.stairs(212, 46 + b.stairsLength(4), 'n', 3, LO, Y)
    b.railing(196, 46, 210.5, 46, Y)
    b.lamp(200, Y - 0.3, 43); b.lamp(208, Y - 0.3, 43)
    b.block(203, 52, 'x', 2.4, LO); b.crateStack(198.5, 55, 2, 1.2, LO); b.crate(208, 57, 1.2, LO); b.crate(200, 41.5, 1, Y)
    b.enemy(209, 43, 'rifle', Y, 'w'); b.enemy(199.5, 48.5, 'bullpup', LO, 'e'); b.enemy(207, 51, 'shotgun', LO, 'n')
    b.enemy(201, 57.5, 'smg', LO, 'n')
    b.pickup('ammo', 197.5, 44.5, Y); b.pickup('armor', 212.5, 58.5, LO)

    // ——— Длинный склад: x 196..214, z 60..112, пол Y−4 ———
    b.floor(196, 60, 214, 112, LO)
    wl(196, 60, 196, 112, LO, Y); wl(214, 60, 214, 112, LO, Y)
    wl(196, 112, 214, 112, LO, Y, [[12, 16, 2.6]])
    b.ceiling(196, 60, 214, 112, Y); b.autoLamps(196, 60, 214, 112, Y, 8)
    for (const z of [72, 86, 100]) { b.pillar(201, z, LO, Y); b.pillar(209, z, LO, Y) }
    b.crateStack(205, 66, 2, 1.2, LO); b.block(199, 75, 'x', 2.4, LO); b.crate(211, 79, 1.2, LO)
    b.sandbags(205, 84, 'x', 3, LO); b.crateStack(198.5, 92, 2, 1.2, LO); b.block(211, 96, 'z', 2.4, LO)
    b.crate(204, 103, 1.2, LO); b.barrel(212, 108, LO); b.barrel(212.6, 109, LO)
    b.enemy(205, 70, 'rifle', LO, 'n'); b.enemy(199, 81, 'smg', LO, 'n'); b.enemy(211, 89, 'rifle', LO, 'n')
    b.enemy(202, 97, 'shotgun', LO, 'n'); b.enemy(208, 105, 'bullpup', LO, 'n'); b.enemy(198.5, 109, 'rifle', LO, 'e')
    b.pickup('health', 212.5, 62, LO); b.pickup('ammo', 197.5, 86, LO)

    // ——— Лестница наверх к штольне 2: x 196..214, z 112..130 ———
    b.floor(196, 112, 214, 130, LO)
    wl(196, 112, 196, 130, LO, Y + 4, [[Z2A - 112, Z2B - 112, 6.6, 4]]); wl(214, 112, 214, 130, LO, Y + 4); wl(196, 130, 214, 130, LO, Y + 4)
    b.ceiling(196, 112, 214, 130, Y + 4); b.autoLamps(196, 112, 214, 130, Y + 4, 8)
    b.stairs(210, 117, 's', 3.5, LO, Y)
    slab(196, 117 + b.stairsLength(4), 214, 130, LO, Y)
    b.railing(196, 117 + b.stairsLength(4), 208.25, 117 + b.stairsLength(4), Y)
    b.crate(199, 114, 1.2, LO); b.block(203, 120, 'x', 2.4, LO)
    b.enemy(200.5, 118, 'shotgun', LO, 'n'); b.enemy(205.5, 122.5, 'smg', LO, 'n')
    b.pickup('health', 212.5, 128.5, Y)

    // ——— Штольня 2: x 190..196 → второй карниз ———
    b.floor(190, Z2A, 196, Z2B, Y); wl(190, RIDGE + 0.15, 196, RIDGE + 0.15, Y, Y + 3); wl(190, Z2 - 0.15, 196, Z2 - 0.15, Y, Y + 3)
    b.ceiling(190, RIDGE + 0.15, 196, Z2 - 0.15, Y + 3); b.lamp(193, Y + 3, RIDGE + 2)

    // ——— Второй карниз: x 0..L, z RIDGE..Z2, с востока на запад ———
    b.box(0, -26, RIDGE, L, Y, Z2, 'sand')
    b.box(0, Y, Z2 - 0.3, L, Y + 1, Z2, 'concrete', { kind: 'wall' })
    b.box(0, Y + 1, Z2 - 0.3, L, Y + 3, Z2, null, { kind: 'fence', ray: false })
    for (const x of [168, 146, 104, 86, 40, 22]) b.boxAt(x, Z2 - 0.65, 2.6, 2.3, 0.7, 'brick', Y, { kind: 'wall' })
    b.sandbags(156, RIDGE + 1.4, 'x', 2.4, Y); b.sandbags(76, RIDGE + 1.4, 'x', 2.4, Y); b.sandbags(12, RIDGE + 1.4, 'x', 2.4, Y)
    hut(120, RIDGE); hut(56, RIDGE, true)
    b.crate(121.5, RIDGE + 0.9, 1.1, Y); b.crate(62.5, RIDGE + 0.9, 1.1, Y)
    b.enemy(122.5, RIDGE + 2.4, 'smg', Y, 'e')
    for (const x of [172, 134, 94, 48, 16]) b.pickup('ammo', x, RIDGE + 1.2, Y)
    for (const x of [150, 100, 30]) b.pickup('health', x, RIDGE + 1.2, Y)
    b.pickup('armor', 60, RIDGE + 2.6, Y)
    // Выход: железная дверь в западной скале.
    b.box(0, Y, RIDGE + 0.4, 0.2, Y + 2.6, Z2 - 0.6, 'steel', { kind: 'metal' })
    b.exit(0.3, RIDGE + 0.3, 5, Z2 - 0.6, Y)

    // ——— Вторая долина: карьер ———
    b.box(0, -27, Z2, L, -26, BANK2, 'concreteDark')
    b.box(0, -26, BANK2, L, 0, VAL2, 'sand', { kind: 'ground' })
    for (let x = 0; x < L; x += 20) b.box(x, -26, VAL2, x + 20, 18 + (x * 7 % 9), END, x % 40 ? 'sand' : 'concreteDark')
    b.box(0, 0, 160, L, 0.03, 166, 'asphalt', { kind: 'floor' })
    truck(112, 162, 'containerRed'); truck(26, 163.5, 'containerGreen'); truck(166, 175, 'containerBlue')
    // Отвалы породы и техника.
    b.boxAt(150, 190, 10, 5, 8, 'sand'); b.boxAt(76, 185, 8, 4, 10, 'sand'); b.boxAt(24, 205, 12, 6, 8, 'sand')
    b.container(98, 192, 'x', 'orange'); b.container(56, 172, 'z', 'blue'); b.crateStack(140, 168, 2); b.crateStack(66, 196, 2)
    tent(120, 182); tent(36, 186); b.sandbags(172, 166.8, 'x', 3); b.sandbags(70, 166.8, 'x', 3)
    tower(130, 196); tower(44, 178)
    // Бункер карьера и уступы в дальней скале.
    b.box(78, 0, 206, 94, 3.5, 216, 'concreteDark'); b.box(82, 1.6, 205.9, 90, 2.2, 206, 'steel', { kind: 'metal' })
    b.sandbags(86, 206.6, 'x', 4, 3.5)
    b.boxAt(140, VAL2 - 3, 8, 4, 6, 'sand'); b.boxAt(10, VAL2 - 3, 8, 4, 6, 'sand')
    b.enemy(170, 168.5, 'rifle', 0, 'n'); b.enemy(150, 176, 'smg', 0, 'n'); b.enemy(130, 196.4, 'sniper', 9, 'n')
    b.enemy(118, 165.5, 'rifle', 0, 'n'); b.enemy(100, 188, 'rifle', 0, 'n'); b.enemy(86, 207.6, 'sniper', 3.5, 'n')
    b.enemy(70, 168.5, 'rifle', 0, 'n'); b.enemy(62, 186, 'bullpup', 0, 'n'); b.enemy(44, 178.4, 'rifle', 9, 'n')
    b.enemy(30, 168, 'smg', 0, 'n'); b.enemy(20, 197, 'rifle', 0, 'n'); b.enemy(10, VAL2 - 5, 'sniper', 4, 'n')
    b.enemy(160, 200, 'rifle', 0, 'n'); b.enemy(140, VAL2 - 5, 'sniper', 4, 'n')

    // ——— Контрольные точки: в штольнях и в глухой будке второго карниза ———
    b.checkpoint(L + 1, 0.3, L + 4.5, 3.6, Y, 'e')
    b.checkpoint(L + 4, Z2A, L + 8, Z2B, Y, 'w')
    b.checkpoint(56.3, RIDGE + 0.3, 63.7, Z2 - 0.5, Y, 'w')
  }
}
