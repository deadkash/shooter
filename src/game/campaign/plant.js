// 7. Цех: заводской цех поперёк, по мосткам на высоте 4.5 м, с запада на восток.
// Тамбур с лестницей наверх → мостки вдоль северной стены → мост через цех
// на юг → мостки вдоль южной стены → лестница вниз у восточной стены →
// котельная → коридор к выходу. Внизу станки и конвейер, оттуда стреляют вверх.
const GY = 4.5, H = 10                       // высота мостков и потолок цеха
const hx0 = 12, hx1 = 76, hz0 = 0, hz1 = 32  // цех

export default {
  id: 'plant',
  name: 'Цех',
  desc: 'Через заводской цех по мосткам под огнём снизу, котельная, склад со стеллажами, спуск в кабельный тоннель, компрессорная с галереей, двор под прожекторами и отгрузочный цех под прицелом снайпера.',
  env: { fog: ['#0d0f12', 14, 60] },
  loadout: ['pistol', 'rifle'],
  build(b) {
    const m = (x, z, sx, sy, sz, y = 0, mat = 'metal') => b.boxAt(x, z, sx, sy, sz, mat, y, { kind: 'metal' })
    // ——— Тамбур 12×16: лестница вдоль стены на площадку, дверь в цех наверху ———
    b.floor(0, 0, hx0, 16, 0, 'concreteDark')
    b.wallLine(0, 0, hx0, 0, { y1: 8 }); b.wallLine(0, 16, hx0, 16, { y1: 8 }); b.wallLine(0, 0, 0, 16, { y1: 8 })
    b.ceiling(0, 0, hx0, 16, 8)
    b.lamp(4, 8, 4); b.lamp(4, 8, 12); b.lamp(10, 8, 9)
    b.start(9, 15, 0, 'n')
    b.stairs(9, 12.5, 'n', 2.4, 0, GY)
    b.floor(7.8, 0.15, hx0, 12.5 - b.stairsLength(GY), GY, 'grating')
    b.railing(7.86, 0.15, 7.86, 4.4, GY); b.railing(10.2, 4.34, hx0, 4.34, GY)
    b.crate(2, 2); b.crateStack(2, 6, 2); b.barrel(1.5, 14.2)
    b.pickup('armor', 4, 14); b.pickup('ammo', 10.8, 2.5, GY)

    // ——— Цех: стены, потолок, лампы ———
    b.floor(hx0, hz0, hx1, hz1, 0, 'concreteDark')
    b.wallLine(hx0, hz0, hx0, hz1, { y1: H, mat: 'brick', gaps: [[0.4, 2.4, GY + 2.5, GY]] })
    b.wallLine(hx0, hz0, hx1, hz0, { y1: H, mat: 'brick' }); b.wallLine(hx0, hz1, hx1, hz1, { y1: H, mat: 'brick' })
    b.wallLine(hx1, hz0, hx1, hz1, { y1: H, mat: 'brick', gaps: [[10, 12.4, 2.5]] })
    b.ceiling(hx0, hz0, hx1, hz1, H, 'roof')
    b.autoLamps(hx0, hz0, hx1, hz1, H, 7)
    // Мостки: север (z 0..2.55) с площадкой у моста, мост на юг, площадка, юг.
    const nz = 2.55, sz = 29.45, bx0 = 41.6, bx1 = 44
    b.floor(hx0, 0.15, bx1, nz, GY, 'grating'); b.floor(36, nz, bx1, 6, GY, 'grating')
    b.floor(bx0, 6, bx1, 26, GY, 'grating')
    b.floor(bx0, 26, 50, sz, GY, 'grating'); b.floor(bx0, sz, hx1 - 0.15, 31.85, GY, 'grating')
    b.railing(hx0, nz + 0.06, 36, nz + 0.06, GY); b.railing(36.06, nz, 36.06, 6, GY); b.railing(36, 6, bx0, 6, GY)
    b.railing(bx0 + 0.06, 6, bx0 + 0.06, 31.85, GY); b.railing(bx1 - 0.06, 0.15, bx1 - 0.06, 26, GY)
    b.railing(bx1, 26.06, 50, 26.06, GY); b.railing(49.94, 26, 49.94, sz, GY); b.railing(50, sz - 0.06, 73.45, sz - 0.06, GY)
    for (const x of [20, 28, 36]) b.pillar(x, 2.2, 0, GY - 0.3, 0.3, 'steel')
    for (const z of [12, 20]) { b.pillar(bx0 + 0.2, z, 0, GY - 0.3, 0.3, 'steel'); b.pillar(bx1 - 0.2, z, 0, GY - 0.3, 0.3, 'steel') }
    for (const x of [56, 64, 72]) b.pillar(x, 29.8, 0, GY - 0.3, 0.3, 'steel')
    b.crate(37.5, 4.6, 1.1, GY); b.crate(48.4, 27.4, 1.1, GY)
    // Лестница вниз у восточной стены (с юга на север).
    b.stairs(74.65, sz - b.stairsLength(GY), 's', 2.4, 0, GY, { mat: 'steel' })
    // Внизу: конвейер вдоль цеха, станки, ящики, трубы под потолком.
    b.box(16, 0, 15, 66, 0.9, 17, 'steel', { kind: 'metal' }); b.box(16, 0.9, 15.2, 66, 1.0, 16.8, 'asphalt', { kind: 'metal' })
    for (const x of [24, 40, 56]) m(x, 16, 2, 2.2, 2.4, 1.0, 'yellow')
    m(22, 9, 4, 2.4, 5); m(32, 24, 5, 2.2, 3); m(52, 9, 3, 3, 4); m(60, 23, 4, 2.6, 4); m(66, 7, 3, 2.2, 3)
    m(28, 6, 2.4, 3.6, 2.4, 0, 'steel'); b.crateStack(46, 22, 2); b.crate(70, 17); b.barrel(70, 25); b.barrel(70.9, 25.6)
    b.box(hx0, 8, 9.7, hx1, 8.6, 10.3, 'steel', { kind: 'metal' }); b.box(hx0, 8, 21.7, hx1, 8.6, 22.3, 'steel', { kind: 'metal' })
    // Враги: на мостках и внизу.
    b.enemy(50.5, 30.7, 'rifle', GY, 'w'); b.enemy(49.3, 28.8, 'rifle', GY, 'w')
    b.enemy(60, 30.7, 'smg', GY, 'w'); b.enemy(70.5, 30.7, 'rifle', GY, 'w')
    b.enemy(62, 4, 'rifle', 0, 'w'); b.enemy(50, 20.5, 'smg', 0, 'w'); b.enemy(52, 28.5, 'rifle', 0, 'w')
    b.enemy(54, 12.5, 'smg', 0, 'w'); b.enemy(58, 19.5, 'rifle', 0, 'n'); b.enemy(48, 26, 'shotgun', 0, 'n')
    b.enemy(68, 12, 'shotgun', 0, 's'); b.enemy(72, 4.5, 'rifle', 0, 's')
    b.pickup('bullpup', 42.8, 9, GY); b.pickup('health', 42.8, 24.5, GY); b.pickup('ammo', 54, 30.7, GY)
    b.pickup('shotgun', 72.5, 19.5); b.pickup('health', 73.5, 14)

    // ——— Котельная 24×20: котлы, трубы ———
    const kx1 = 100, kz0 = 4, kz1 = 24
    b.floor(hx1, kz0, kx1, kz1, 0, 'tile')
    b.wallLine(hx1, kz0, kx1, kz0, { y1: 6 }); b.wallLine(hx1, kz1, kx1, kz1, { y1: 6 })
    b.wallLine(kx1, kz0, kx1, kz1, { y1: 6, gaps: [[13.4, 16.6, 2.6]] })
    b.ceiling(hx1, kz0, kx1, kz1, 6)
    b.autoLamps(hx1, kz0, kx1, kz1, 6, 7)
    for (const [x, z] of [[84, 8], [92, 8], [84, 20.5], [92, 15]]) { m(x, z, 3.6, 4.4, 3.6, 0, 'steel'); b.pillar(x, z, 4.4, 6, 0.6, 'steel') }
    b.box(hx1, 5, 13.7, kx1, 5.5, 14.2, 'yellow', { kind: 'metal' })
    b.block(80, 15.5, 'z'); b.barrel(97, 6); b.crate(97.5, 22)
    b.pickup('ammo', 79, 6)
    b.enemy(88, 6.5, 'shotgun', 0, 'w'); b.enemy(96, 18, 'smg', 0, 'w'); b.enemy(88, 21.5, 'rifle', 0, 'w')

    // ——— Коридор из котельной; в нише у южной стены — охранник ———
    const cz0 = 17.4, cz1 = 20.6, cx1 = 122
    b.floor(kx1, cz0, cx1, cz1, 0, 'concreteDark')
    b.wallLine(kx1, cz0, cx1, cz0, { y1: 3.2 }); b.wallLine(kx1, cz1, cx1, cz1, { y1: 3.2, gaps: [[12, 15]] })
    b.ceiling(kx1, cz0, cx1, cz1, 3.2)
    for (let x = 103; x < cx1; x += 6) b.lamp(x, 3.2, 19)
    b.floor(112, cz1, 115, 23.2, 0, 'concreteDark'); b.wallLine(112, cz1, 112, 23.2, { y1: 3.2 }); b.wallLine(115, cz1, 115, 23.2, { y1: 3.2 }); b.wallLine(112, 23.2, 115, 23.2, { y1: 3.2 })
    b.ceiling(112, cz1, 115, 23.2, 3.2)
    b.pickup('health', 102.5, 19); b.crate(109, 18.2, 1); b.crate(118, 19.9, 0.9)
    b.enemy(113.5, 22.2, 'smg', 0, 'w')

    // ——— Бытовка 10×18: шкафчики, скамья; контрольная точка ———
    b.floor(cx1, 10, 132, 28, 0, 'concreteDark')
    b.wallLine(cx1, 10, cx1, 28, { gaps: [[7.4, 10.6, 3.2]] }); b.wallLine(cx1, 10, 132, 10); b.wallLine(cx1, 28, 132, 28)
    b.ceiling(cx1, 10, 132, 28, 3.6); b.lamp(127, 3.6, 14); b.lamp(127, 3.6, 23)
    b.box(123, 0, 10.15, 131, 2, 10.75, 'metal', { kind: 'metal' }); b.box(123, 0, 27.25, 129, 2, 27.85, 'metal', { kind: 'metal' })
    b.boxAt(124.5, 15, 0.6, 0.45, 3, 'planks')
    b.pickup('ammo', 124, 12); b.pickup('health', 130.5, 12.5)
    b.checkpoint(126.5, 10.2, 129.5, 27.8, 0, 'e')

    // ——— Склад готовой продукции 64×30: стеллажи делят зал на три прохода ———
    const sx0 = 132, sx1 = 196, sz0 = 4, sz1 = 34
    b.floor(sx0, sz0, sx1, sz1, 0, 'concreteDark')
    b.wallLine(sx0, sz0, sx1, sz0, { y1: 8, mat: 'brick' }); b.wallLine(sx0, sz1, sx1, sz1, { y1: 8, mat: 'brick' })
    b.wallLine(sx0, sz0, sx0, sz1, { y1: 8, mat: 'brick', gaps: [[19, 22, 2.6]] })
    b.wallLine(sx1, sz0, sx1, sz1, { y0: -5, y1: 8, mat: 'brick', gaps: [[23.3, 26.7, 7.6, 5]] })
    b.ceiling(sx0, sz0, sx1, sz1, 8, 'roof'); b.autoLamps(sx0, sz0, sx1, sz1, 8, 8)
    for (const x of [140, 158, 176]) for (const z of [11, 25.8]) b.box(x, 0, z, x + 12, 4, z + 1.2, 'metal', { kind: 'metal' })
    b.crateStack(146, 16, 2); b.crateStack(151, 22.5, 2); m(158, 20.5, 1.4, 2.2, 2.6, 0, 'yellow'); b.crateStack(164, 15, 2)
    b.crate(172, 20); b.crateStack(178, 23, 2); b.sandbags(185, 15, 'z'); b.crate(190, 21)
    b.crate(150, 6); b.crateStack(166, 8, 2); b.crate(184, 7); b.crate(144, 31); b.crateStack(160, 30, 2); b.crate(176, 32); b.block(184, 30, 'z')
    b.enemy(142, 7.5, 'smg', 0, 'w'); b.enemy(148, 30.5, 'rifle', 0, 'w'); b.enemy(156, 18.5, 'rifle', 0, 'w'); b.enemy(166, 24, 'smg', 0, 'w')
    b.enemy(172, 7.5, 'shotgun', 0, 'w'); b.enemy(182, 17, 'rifle', 0, 'w'); b.enemy(189, 31, 'bullpup', 0, 'w'); b.enemy(193, 9, 'rifle', 0, 'w')
    b.pickup('ammo', 135, 31); b.pickup('health', 162, 32.5); b.pickup('ammo', 192, 32.5)

    // ——— Лестничная клетка: два марша вниз до −5 ———
    const LB = -5
    b.floor(sx1, 26, 206, 40, LB, 'concreteDark')
    b.wallLine(sx1, 26, 206, 26, { y0: LB, y1: 4 }); b.wallLine(sx1, 40, 206, 40, { y0: LB, y1: 4 })
    b.wallLine(206, 26, 206, 40, { y0: LB, y1: 4, gaps: [[0.8, 3.8, 2.6]] }); b.wallLine(sx1, sz1, sx1, 40, { y0: LB, y1: 4 })
    b.ceiling(sx1, 26, 206, 40, 4)
    b.floor(sx1, 26, 206, 31, 0, 'concreteDark')                                   // верхняя площадка
    b.box(196.15, LB, 26.15, 201.9, -0.3, 31, 'concreteDark', { kind: 'wall' })
    b.box(196.15, LB, 31, 200.1, -2.5, 35.5, 'concreteDark', { kind: 'wall' })
    b.stairs(198.15, 35.5, 'n', 3.9, -2.5, 0)
    b.box(196.15, LB, 35.5, 205.85, -2.5, 39.85, 'concreteDark', { kind: 'floor' })  // средняя площадка
    b.stairs(203.875, 31, 's', 3.9, LB, -2.5)
    b.box(200.1, LB, 31, 201.9, 1.05, 35.5, 'concreteBand', { kind: 'wall' })
    b.railing(201.9, 31.06, 205.85, 31.06, 0)
    b.lamp(201, 4, 28.5); b.lamp(201, 4, 37.5); b.lamp(203.9, -0.3, 28.5)
    b.pickup('ammo', 198, 27.5); b.pickup('sawedoff', 204.5, 38.5, -2.5)
    b.enemy(198.5, 38, 'smg', -2.5, 'n'); b.enemy(204, 27.5, 'shotgun', LB, 's')

    // ——— Кабельный тоннель (−5): тесный, 3 м, с нишами; колено перед компрессорной ———
    const tw = (ax, az, bx, bz, gaps = []) => b.wallLine(ax, az, bx, bz, { y0: LB, y1: -2, gaps })
    const tz0 = 26.8, tz1 = 29.8
    b.floor(206, tz0, 224, tz1, LB, 'concrete'); b.floor(221, tz1, 224, 70, LB, 'concrete'); b.floor(214, 70, 224, 73, LB, 'concrete'); b.floor(214, 73, 217, 80, LB, 'concrete')
    tw(206, tz0, 224, tz0); tw(206, tz1, 221, tz1); tw(224, tz0, 224, 73); tw(221, tz1, 221, 70, [[14.2, 17.2], [28.2, 31.2]])
    tw(214, 70, 221, 70); tw(217, 73, 224, 73); tw(214, 70, 214, 80); tw(217, 73, 217, 80)
    b.ceiling(206, tz0, 224, tz1, -2, 'concrete'); b.ceiling(221, tz1, 224, 70, -2, 'concrete'); b.ceiling(214, 70, 221, 73, -2, 'concrete'); b.ceiling(214, 73, 217, 80, -2, 'concrete')
    for (const [z0, z1] of [[44, 47], [58, 61]]) {
      b.floor(218.5, z0, 221, z1, LB, 'concrete'); tw(218.5, z0, 221, z0); tw(218.5, z1, 221, z1); tw(218.5, z0, 218.5, z1)
      b.ceiling(218.5, z0, 221, z1, -2, 'concrete'); b.lamp(219.7, -2, (z0 + z1) / 2)
    }
    b.box(223.5, -3.2, tz0, 223.85, -2.8, 73, 'steel', { kind: 'metal' })
    for (const x of [210, 216]) b.lamp(x, -2, 28.3)
    for (let z = 34; z < 70; z += 7) b.lamp(222.5, -2, z)
    b.lamp(219, -2, 71.5); b.lamp(215.5, -2, 77)
    b.crate(222.9, 40, 0.9, LB); b.barrel(221.6, 54, LB); b.crate(222.8, 66.5, 0.9, LB)
    b.enemy(222.5, 34, 'sawedoff', LB, 'n'); b.enemy(222.5, 50, 'shotgun', LB, 'n'); b.enemy(222.5, 63, 'smg', LB, 'n'); b.enemy(219.7, 59.5, 'sawedoff', LB, 'e')
    b.pickup('health', 219.7, 45.5, LB); b.pickup('ammo', 219.4, 60.4, LB); b.pickup('ammo', 222.5, 71.5, LB)
    b.checkpoint(218, 70.2, 220, 72.8, LB, 'w')

    // ——— Компрессорная: зал в два этажа (пол −5, потолок 5), галерея на 0 вдоль юга и запада ———
    const rx0 = 190, rx1 = 226, rz0 = 80, rz1 = 112
    b.floor(rx0, rz0, rx1, rz1, LB, 'concreteDark')
    b.wallLine(rx0, rz0, rx1, rz0, { y0: LB, y1: 5, mat: 'brick', gaps: [[24, 27, 2.6]] }); b.wallLine(rx0, rz1, rx1, rz1, { y0: LB, y1: 5, mat: 'brick' })
    b.wallLine(rx0, rz0, rx0, rz1, { y0: LB, y1: 5, mat: 'brick', gaps: [[1, 4, 7.6, 5]] }); b.wallLine(rx1, rz0, rx1, rz1, { y0: LB, y1: 5, mat: 'brick' })
    b.ceiling(rx0, rz0, rx1, rz1, 5, 'roof'); b.autoLamps(rx0, rz0, rx1, rz1, 5, 8)
    b.floor(rx0, 109, rx1, rz1, 0, 'grating'); b.floor(rx0, rz0, 193, 109, 0, 'grating')
    b.railing(192.94, 80.15, 192.94, 108.94, 0); b.railing(193, 109.06, 220.8, 109.06, 0); b.railing(223.2, 109.06, 225.85, 109.06, 0)
    for (const z of [88, 98]) b.pillar(192.7, z, LB, -0.3, 0.4, 'steel')
    for (const x of [200, 210]) b.pillar(x, 109.3, LB, -0.3, 0.4, 'steel')
    b.stairs(222, 100, 's', 2.4, LB, 0, { mat: 'steel' })
    for (const z of [90, 100]) b.lamp(191.5, -0.3, z)
    for (const x of [200, 212]) b.lamp(x, -0.3, 110.5)
    m(200, 88, 5, 2.6, 3, LB, 'steel'); m(210, 92, 3, 2.4, 5, LB, 'metal'); b.pillar(200, 101, LB, 1, 2.6, 'yellow'); b.pillar(213, 104, LB, 0, 2.2, 'yellow')
    b.crate(196, 95, 1.2, LB); b.crateStack(217, 86, 2, 1.2, LB); b.block(206, 100, 'x', 2.4, LB)
    b.box(190.15, 3, 95.7, 225.85, 3.5, 96.3, 'steel', { kind: 'metal' })
    b.enemy(206, 85, 'smg', LB, 'n'); b.enemy(196, 105, 'rifle', LB, 'e'); b.enemy(216, 96, 'shotgun', LB, 'n'); b.enemy(203, 96, 'bullpup', LB, 'e')
    b.enemy(191.5, 101, 'rifle', 0, 'e'); b.enemy(205, 110.5, 'smg', 0, 'n'); b.enemy(191.5, 87, 'rifle', 0, 's')
    b.pickup('ammo', 224.5, 82, LB); b.pickup('health', 224.6, 107, LB); b.pickup('armor', 225, 110.6, 0); b.pickup('ammo', 191.5, 107, 0)

    // ——— Заводской двор под прожекторами: штабели контейнеров ведут змейкой ———
    const yx0 = 122, yz0 = 70, yz1 = 116
    b.floor(yx0, yz0, rx0, yz1, 0, 'asphalt')
    b.wallLine(yx0, yz0, rx0, yz0, { y1: 6, mat: 'brick' }); b.wallLine(yx0, yz1, rx0, yz1, { y1: 6, mat: 'brick' })
    b.wallLine(yx0, yz0, yx0, yz1, { y1: 6, mat: 'brick', gaps: [[42, 45, 2.6]] })
    b.wallLine(rx0, yz0, rx0, rz0, { y1: 6, mat: 'brick' }); b.wallLine(rx0, rz1, rx0, yz1, { y1: 6, mat: 'brick' })
    const cols = ['red', 'blue', 'green', 'orange', 'blue']
    ;[73, 79, 85, 91, 97].forEach((z, i) => { b.container(160, z, 'z', cols[i]); b.container(160, z, 'z', cols[(i + 2) % 5], 2.6) })
    ;[89, 95, 101, 107, 113].forEach((z, i) => { b.container(140, z, 'z', cols[(i + 1) % 5]); b.container(140, z, 'z', cols[(i + 3) % 5], 2.6) })
    for (const [x, z] of [[125, 78], [125, 102], [150, 71], [150, 114.8], [175, 71], [175, 114.8], [188.5, 96], [131, 114.8]]) { b.pillar(x, z, 0, 6.2, 0.25, 'steel'); b.lamp(x, 6.2, z) }
    m(176, 78, 2.6, 3, 7, 0, 'metal'); b.sandbags(178, 100, 'x'); b.crateStack(168, 105, 2); b.block(183, 91, 'z'); b.barrel(186, 113); b.barrel(186.8, 113.6)
    b.crateStack(148, 98, 2); b.crateStack(153, 82, 2); b.block(146, 76, 'z'); b.crate(155, 108)
    b.crateStack(132, 84, 2); b.block(127, 96, 'x'); b.sandbags(134, 104, 'x')
    b.enemy(178, 96, 'rifle', 0, 'n'); b.enemy(170, 88, 'smg', 0, 'e'); b.enemy(184, 108, 'shotgun', 0, 'n')
    b.enemy(150, 78, 'rifle', 0, 's'); b.enemy(145, 92, 'bullpup', 0, 's'); b.enemy(155, 87, 'smg', 0, 's')
    b.enemy(130, 92, 'rifle', 0, 'n'); b.enemy(126, 100, 'shotgun', 0, 'n')
    b.pickup('ammo', 186, 74); b.pickup('health', 165, 112); b.pickup('armor', 145, 112); b.pickup('ammo', 157, 72)
    b.pickup('ammo', 125, 88); b.pickup('sniper', 128, 110)

    // ——— Тамбур в отгрузочный цех; контрольная точка ———
    b.floor(116, 112, yx0, 115, 0, 'concreteDark'); b.wallLine(116, 112, yx0, 112, { y1: 3 }); b.wallLine(116, 115, yx0, 115, { y1: 3 })
    b.ceiling(116, 112, yx0, 115, 3); b.lamp(119, 3, 113.5)
    b.checkpoint(117.5, 112.2, 120.5, 114.8, 0, 'w')

    // ——— Отгрузочный цех 22×78: длинный зал, снайпер на площадке в дальнем конце ———
    const lx0 = 94, lx1 = 116, lz0 = 40, lz1 = 118, PY = 4.5
    b.floor(lx0, lz0, lx1, lz1, 0, 'concreteDark')
    b.wallLine(lx0, lz0, lx0, lz1, { y1: 9, mat: 'brick' }); b.wallLine(lx1, lz0, lx1, lz1, { y1: 9, mat: 'brick', gaps: [[72, 75, 2.6]] })
    b.wallLine(lx0, lz1, lx1, lz1, { y1: 9, mat: 'brick' }); b.wallLine(lx0, lz0, lx1, lz0, { y1: 9, mat: 'brick', gaps: [[10, 13, PY + 2.6, PY]] })
    b.ceiling(lx0, lz0, lx1, lz1, 9, 'roof'); b.autoLamps(lx0, lz0, lx1, lz1, 9, 8)
    b.box(94.15, 0, 40.15, 115.85, PY, 50, 'concreteDark', { kind: 'floor' })          // площадка
    b.stairs(114.1, 58.1, 'n', 3.5, 0, PY)
    b.railing(94.15, 50.06, 112.35, 50.06, PY); b.sandbags(104, 49.3, 'x', 2.4, PY)
    b.box(104, 0, 62, 106, 1, 104, 'steel', { kind: 'metal' })                           // конвейер
    b.crateStack(99, 108, 2); b.crateStack(111, 100, 2); b.crateStack(98, 90, 2); b.crateStack(108.5, 86, 2); b.crateStack(101, 78, 2)
    b.crateStack(112, 72, 2); b.crateStack(97, 66, 2); b.crate(109, 61); b.block(100, 98, 'x'); b.block(110, 93, 'x'); b.block(99, 72, 'x')
    b.enemy(100, 43, 'sniper', PY, 's'); b.enemy(108, 47, 'rifle', PY, 's')
    b.enemy(98, 96, 'rifle', 0, 's'); b.enemy(112, 88, 'smg', 0, 's'); b.enemy(101, 81, 'bullpup', 0, 's'); b.enemy(110, 68, 'shotgun', 0, 's')
    b.enemy(97, 62, 'rifle', 0, 's'); b.enemy(113, 104, 'sawedoff', 0, 's')
    b.pickup('health', 114.5, 110); b.pickup('ammo', 95.5, 104); b.pickup('health', 95.5, 75); b.pickup('ammo', 114.5, 70); b.pickup('ammo', 95.5, 41.5, PY)

    // ——— Выход: комната за площадкой ———
    b.floor(102, 33, 109, 40, PY, 'concreteDark')
    b.wallLine(102, 33, 109, 33, { y0: PY, y1: 8 }); b.wallLine(102, 33, 102, 40, { y0: PY, y1: 8 }); b.wallLine(109, 33, 109, 40, { y0: PY, y1: 8 })
    b.ceiling(102, 33, 109, 40, 7.5); b.lamp(105.5, 7.5, 36.5)
    b.enemy(105.5, 37.5, 'smg', PY, 's')
    b.exit(103, 33.5, 108, 36.5, PY)
  }
}
