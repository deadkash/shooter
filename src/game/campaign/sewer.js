// 2. Коллектор: ливнёвка под городом. Тоннель с каналом посередине на восток,
// узкий лаз, насосная с мостками на 3 м, тоннель с каналом на юг; дальше —
// главный коллектор на запад, тесная труба с поворотами, резервуар с галереей
// и снайпером (низом на восток, по галерее назад), служебная лестница вверх,
// длинный техкоридор и двор ливневой станции с выходом.
// Вода — одна плоскость на y −0.25, поэтому ниже дорожек не спускаемся: всё
// новое — на уровне 0 или выше.
// Канал — желоб на 0.4 м ниже дорожек (вода декоративная, по нему можно идти).
// Пол дорожек — y 0, дно канала — y −0.4; стены строим от дна.
const B = -0.4                                  // дно канала, низ стен
const DH = 2.9                                  // проём от дна: 2.5 м над дорожкой

export default {
  id: 'sewer',
  name: 'Коллектор',
  desc: 'Сырые тоннели ливнёвки: насосная с мостками, главный коллектор, тесная труба, резервуар под прицелом снайпера и двор ливневой станции.',
  env: { fog: ['#0a0d0c', 12, 46] },
  loadout: ['pistol', 'smg'],
  build(b) {
    const deck = (x0, z0, x1, z1) => b.box(x0, B, z0, x1, 0, z1, 'concrete', { kind: 'floor' })
    const wl = (ax, az, bx, bz, y1, gaps = []) => b.wallLine(ax, az, bx, bz, { y0: B, y1, mat: 'concreteBand', gaps })
    const bridge = (x0, z0, x1, z1) => b.box(x0, -0.1, z0, x1, 0, z1, 'grating', { kind: 'floor' })
    b.water(-0.25)

    // ——— Тоннель А: x 0..40, канал z 3..5 ———
    b.floor(0, 3, 40, 5, B, 'concreteDark')
    deck(0, 0, 40, 3); deck(0, 5, 40, 8)
    wl(0, 0, 40, 0, 4); wl(0, 0, 0, 8, 4)
    wl(0, 8, 40, 8, 4, [[17.5, 22.5, DH]]); wl(40, 0, 40, 8, 4, [[4.6, 8, DH]])
    b.ceiling(0, 0, 40, 8, 4, 'concrete'); b.autoLamps(0, 0, 40, 8, 4, 7, '#cfe6d8')
    b.box(0.15, 2.6, 0.15, 40, 3.1, 0.65, 'steel', { kind: 'metal' })       // трубы по стенам
    b.box(0.15, 3.2, 7.4, 40, 3.6, 7.85, 'metal', { kind: 'metal' })
    bridge(13, 3, 15, 5); bridge(30, 3, 32, 5)
    // Ниша с бронёй на южной стене.
    deck(17, 8, 23, 12); wl(17, 8, 17, 12, 3); wl(23, 8, 23, 12, 3); wl(17, 12, 23, 12, 3)
    b.ceiling(17, 8, 23, 12, 3, 'concrete'); b.lamp(20, 3, 10, '#cfe6d8')
    // Укрытия.
    b.crate(10, 1.4); b.barrel(17, 6.8); b.barrel(17.8, 7.2); b.crateStack(24, 1.2, 2)
    b.block(27, 6.5, 'z', 2); b.crate(34, 2.2); b.barrel(36, 6.2); b.crate(38.6, 1.2)

    // ——— Лаз: x 40..54, z 4.6..8, потолок 3 м, трубы сужают проход ———
    deck(40, 4.6, 54, 8)
    wl(40, 4.6, 54, 4.6, 3); wl(40, 8, 54, 8, 3)
    b.ceiling(40, 4.6, 54, 8, 3, 'concrete'); b.lamp(44, 3, 6.5, '#cfe6d8'); b.lamp(51, 3, 6.5, '#cfe6d8')
    b.pillar(45, 4.95, 0, 3, 0.4, 'steel'); b.pillar(49.5, 7.65, 0, 3, 0.4, 'steel')
    b.box(40, 2.3, 4.75, 54, 2.7, 5.15, 'steel', { kind: 'metal' })

    // ——— Насосная: x 54..74, z −6..16, потолок 7, мостки на 3 м у северной стены ———
    deck(54, -6, 74, 16)
    wl(54, -6, 74, -6, 7); wl(74, -6, 74, 16, 7)
    wl(54, -6, 54, 16, 7, [[11, 14, DH]]); wl(54, 16, 74, 16, 7, [[8.3, 11.7, DH]])
    b.ceiling(54, -6, 74, 16, 7, 'concrete'); b.autoLamps(54, -3, 74, 16, 7, 7, '#e8f0d8')
    b.floor(54.15, -5.85, 73.85, -3, 3, 'grating')
    b.railing(54.15, -3, 71.5, -3, 3)
    b.stairs(72.5, 2.4, 'n', 2, 0, 3, { mat: 'steel' })
    for (const x of [58, 64, 70]) b.pillar(x, -3.2, 0, 2.7, 0.3, 'steel')
    b.lamp(60, 2.7, -4.5, '#e8f0d8'); b.lamp(68, 2.7, -4.5, '#e8f0d8')
    // Насосы, стояки и коллектор труб под потолком.
    for (const x of [60, 67]) { b.boxAt(x, 2, 3, 2.4, 3, 'steel', 0, { kind: 'metal' }); b.pillar(x, 2, 2.4, 7, 0.7, 'steel') }
    b.box(54.15, 5, 7.7, 73.85, 5.6, 8.3, 'steel', { kind: 'metal' })
    b.box(54.15, 4.2, 1.7, 73.85, 4.6, 2.3, 'yellow', { kind: 'metal' })
    b.crateStack(57.5, 11.5, 2); b.block(63, 9, 'x', 2.4); b.crate(70.5, 9.5)
    b.barrel(72.6, 13); b.barrel(71.8, 13.7); b.block(66.5, 13.5, 'z', 2)

    // ——— Тоннель Б: x 62..72, канал x 66..68, на юг; решётка поперёк на z 40 ———
    b.floor(66, 16, 68, 62, B, 'concreteDark')
    deck(62, 16, 66, 62); deck(68, 16, 72, 62)
    wl(62, 16, 62, 62, 4, [[39, 42.5, DH]]); wl(72, 16, 72, 62, 4); wl(62, 62, 72, 62, 4)
    b.ceiling(62, 16, 72, 62, 4, 'concrete'); b.autoLamps(62, 16, 72, 62, 4, 7, '#cfe6d8')
    b.box(71.35, 2.6, 16, 71.85, 3.1, 62, 'steel', { kind: 'metal' })
    bridge(66, 25, 68, 27); bridge(66, 50, 68, 52)
    b.wallLine(62, 40, 72, 40, { y0: B, y1: 4, t: 0.15, mat: 'grating', gaps: [[0.3, 3.1, DH], [6.9, 9.7, DH]] })
    b.crate(64.8, 22); b.crateStack(69.5, 29, 2); b.barrel(63, 33); b.block(70.2, 37, 'x', 2)
    b.crate(63.4, 44); b.block(64, 49, 'x', 2.4); b.crateStack(70.8, 47, 2); b.barrel(69, 55)
    b.crate(70.6, 56.5)

    b.start(3, 6.5, 0, 'e')
    // Тоннель А — без врагов (ближе 40 м к старту никого).
    // Лаз и насосная.
    b.enemy(52.5, 6.5, 'shotgun', 0, 'w')
    b.enemy(58, -4.5, 'smg', 3, 's'); b.enemy(66, -4.5, 'pistol', 3, 's')
    b.enemy(63, 10.5, 'pistol', 0, 'w'); b.enemy(70.5, 5.5, 'smg', 0, 'w'); b.enemy(68.5, 14, 'pistol', 0, 'w')
    // Тоннель Б.
    b.enemy(64, 30, 'pistol', 0, 'n'); b.enemy(70, 34.5, 'smg', 0, 'n')
    b.enemy(63.2, 46, 'smg', 0, 'n'); b.enemy(70, 51, 'pistol', 0, 'n')
    b.enemy(70.5, 58.5, 'shotgun', 0, 'n'); b.enemy(64, 56, 'smg', 0, 'n')
    // Предметы.
    b.pickup('ammo', 12, 1.5); b.pickup('armor', 20, 10.5); b.pickup('health', 41.5, 6.5)
    b.pickup('shotgun', 46.5, 6.5); b.pickup('ammo', 73, 15); b.pickup('health', 70.5, 19)
    b.pickup('ammo', 63, 38.5); b.pickup('health', 70.5, 42)

    // Комната / коридор на сухом полу: торцы коридоров открыты (OPEN), стену
    // на стыке строит соседнее помещение с проёмом.
    const OPEN = w => [[0, w, 99]]
    const room = (x0, z0, x1, z1, o = {}) => b.room(x0, z0, x1, z1, { h: 2.8, wall: 'concreteBand', floor: 'concrete', ceil: 'concrete', lampColor: '#cfe6d8', ...o })

    // ——— Проход из тоннеля Б на запад: x 58..62, z 55..58.5 ———
    deck(58, 55, 62, 58.5); wl(58, 55, 62, 55, 3.2); wl(58, 58.5, 62, 58.5, 3.2)
    b.ceiling(58, 55, 62, 58.5, 3.2, 'concrete'); b.lamp(60, 3.2, 56.7, '#cfe6d8')

    // ——— Главный коллектор: x 6..58, z 52..68, канал z 58.5..61.5, потолок 5 ———
    b.floor(6, 58.5, 58, 61.5, B, 'concreteDark')
    deck(6, 52, 58, 58.5); deck(6, 61.5, 58, 68)
    wl(6, 52, 58, 52, 5); wl(6, 52, 6, 68, 5)
    wl(58, 52, 58, 68, 5, [[3, 6.5, DH]]); wl(6, 68, 58, 68, 5, [[2, 4.5, DH]])
    b.ceiling(6, 52, 58, 68, 5, 'concrete'); b.autoLamps(6, 52, 58, 68, 5, 8, '#cfe6d8')
    b.box(6.15, 3.4, 52.15, 58, 4, 52.75, 'steel', { kind: 'metal' }); b.box(6.15, 3.8, 67.3, 58, 4.3, 67.85, 'metal', { kind: 'metal' })
    bridge(20, 58.5, 22, 61.5); bridge(36, 58.5, 38, 61.5); bridge(50, 58.5, 52, 61.5)
    b.crate(52, 54); b.crateStack(44, 53.3, 2); b.barrel(30, 57.5); b.block(24, 55, 'z', 2); b.crate(14, 53.5)
    b.crate(46, 66.6); b.barrel(40, 63); b.block(32, 65, 'z', 2); b.crateStack(18, 66.5, 2); b.crate(11, 63)
    for (const x of [16, 28, 40]) { b.pillar(x, 52.6, 0, 5, 0.7, 'steel'); b.pillar(x + 6, 67.4, 0, 5, 0.7, 'steel') }
    b.enemy(48, 56, 'pistol', 0, 'e'); b.enemy(40, 64.5, 'smg', 0, 'e'); b.enemy(33, 53.5, 'pistol', 0, 'e')
    b.enemy(27, 66, 'shotgun', 0, 'e'); b.enemy(20, 56, 'smg', 0, 'e'); b.enemy(26, 53.3, 'revolver', 0, 'e')
    b.enemy(14, 65.5, 'smg', 0, 'e')
    b.pickup('ammo', 55, 66.6); b.pickup('health', 31, 53.2); b.pickup('ammo', 8, 66.5)

    // ——— Тесная труба: на юг, на восток, снова на юг ———
    room(8, 68, 10.5, 88, { doors: { n: OPEN(2.5), s: OPEN(2.5) } })
    room(8, 88, 26, 90.5, { doors: { n: [[0, 2.5, 99]], s: [[15.5, 2.5, 99]] } })
    room(23.5, 90.5, 26, 100, { doors: { n: OPEN(2.5), s: OPEN(2.5) } })
    b.box(8.15, 2, 74, 8.6, 2.5, 88, 'steel', { kind: 'metal' })
    b.checkpoint(8, 70, 10.5, 73, 0, 's')
    b.enemy(16, 89.3, 'pistol', 0, 'w'); b.enemy(24.7, 89.2, 'shotgun', 0, 'w'); b.enemy(24.7, 98, 'sawedoff', 0, 'n')
    b.pickup('ammo', 9.25, 86.5); b.pickup('health', 24.7, 92)

    // ——— Резервуар: x 14..100, z 100..126, потолок 9; бассейн z 104..122 по колено,
    // галерея на 4.5 у северной стены, на неё — лестница в восточном конце ———
    const GY = 4.5
    b.floor(14, 104, 100, 122, B, 'concreteDark')
    deck(14, 100, 100, 104); deck(14, 122, 100, 126)
    wl(14, 100, 100, 100, 9, [[9.5, 12, DH]]); wl(14, 126, 100, 126, 9); wl(100, 100, 100, 126, 9)
    wl(14, 100, 14, 126, 9, [[0.5, 3.5, GY - B + 2.5, GY - B]])
    b.ceiling(14, 100, 100, 126, 9, 'concrete'); b.autoLamps(14, 104, 100, 126, 9, 10, '#e8f0d8')
    b.floor(14.15, 100.15, 99.85, 103.9, GY, 'grating')
    b.railing(14.15, 103.9, 86.1, 103.9, GY)
    for (let x = 20; x < 100; x += 12) b.pillar(x, 103.6, 0, GY - 0.3, 0.4, 'steel')
    b.autoLamps(14, 100, 100, 104, GY - 0.3, 12, '#cfe6d8')
    b.stairs(87.9, 112.9, 'n', 3.6, B, GY, { mat: 'steel' })
    for (let x = 26; x <= 80; x += 9) for (const z of [109, 117]) b.pillar(x, z, B, 9, 1, 'concrete')
    b.crateStack(18, 124.5, 2); b.crate(40, 124.6); b.barrel(58, 124.8); b.block(70, 124.5, 'x', 2.4); b.crate(92, 124.5)
    b.crate(48, 101.8); b.barrel(66, 101.6); b.block(78, 102, 'x', 2)
    b.block(60, 102, 'x', 2, GY); b.crate(30, 101.4, 1, GY)
    b.enemy(34, 113, 'smg', B, 'w'); b.enemy(44, 124, 'pistol', 0, 'w'); b.enemy(52, 106, 'shotgun', B, 'w')
    b.enemy(62, 120, 'smg', B, 'w'); b.enemy(72, 113, 'revolver', B, 'w'); b.enemy(82, 124, 'smg', 0, 'w')
    b.enemy(92, 108, 'shotgun', B, 'w')
    b.enemy(46, 102, 'smg', GY, 's'); b.enemy(64, 102.5, 'rifle', GY, 's'); b.enemy(95, 102, 'sniper', GY, 'w')
    b.pickup('rifle', 26, 101.5); b.pickup('ammo', 17, 124); b.pickup('health', 52, 101.5)
    b.pickup('ammo', 74, 101.5); b.pickup('armor', 97.5, 124); b.pickup('health', 97.5, 102, GY)
    b.pickup('ammo', 56, 101.5, GY)

    // ——— Коридор с галереи на запад: x 0..14, z 100.5..103.5 на 4.5 ———
    room(0, 100.5, 14, 103.5, { y: GY, doors: { e: OPEN(3), w: OPEN(3) } })
    b.checkpoint(8, 100.5, 11, 103.5, GY, 'w')

    // ——— Служебная лестница: x −14..0, z 86..108, с 4.5 на 9 двумя маршами ———
    const TY = 9
    room(-14, 86, 0, 108, { y: GY, h: 7.7, doors: { e: [[14.5, 3]], n: [[2, 3, TY - GY + 2.4, TY - GY]] } })
    b.stairs(-0.5, 102, 'w', 3, GY, 6.75)
    b.box(-8.5, GY, 96, -4.55, 6.75, 103.85, 'concrete', { kind: 'floor' })
    b.stairs(-6.5, 96, 'n', 3.9, 6.75, TY)
    b.box(-13.85, GY, 86.15, -0.15, TY, 91.95, 'concrete', { kind: 'floor' })
    b.railing(-13.85, 91.95, -8.55, 91.95, TY); b.railing(-4.45, 91.95, -0.15, 91.95, TY)
    b.railing(-8.5, 96, -8.5, 103.85, 6.75)
    b.enemy(-11, 94, 'smg', GY, 'e'); b.enemy(-2, 89.5, 'shotgun', TY, 'w')
    b.pickup('ammo', -12.5, 106, GY)

    // ——— Техкоридор на север: x −12..−9, z 56..86 на 9, с нишами ———
    room(-12, 56, -9, 86, { y: TY, h: 3, doors: { n: OPEN(3), s: OPEN(3), w: [[8, 2.4]], e: [[18, 2.4]] } })
    room(-15, 64, -12, 66.4, { y: TY, h: 3, doors: { e: OPEN(2.4) } })
    room(-9, 74, -6, 76.4, { y: TY, h: 3, doors: { w: OPEN(2.4) } })
    b.box(-11.85, TY + 2.2, 56, -11.4, TY + 2.6, 86, 'steel', { kind: 'metal' })
    b.enemy(-7.2, 75.2, 'pistol', TY, 'w'); b.enemy(-13.8, 65.2, 'smg', TY, 'e')
    b.pickup('health', -14, 65.2, TY); b.pickup('ammo', -7, 75.2, TY)

    // ——— Двор ливневой станции: x −40..0, z 16..56 на 9, без крыши ———
    b.box(-40, TY - 1, 16, 0, TY, 56, 'asphalt', { kind: 'floor' })
    b.wallLine(-40, 56, 0, 56, { y0: TY, y1: TY + 7, mat: 'brick', gaps: [[28, 31, 2.7]] })
    b.wallLine(-40, 16, 0, 16, { y0: TY, y1: TY + 7, mat: 'brick' })
    b.wallLine(0, 16, 0, 56, { y0: TY, y1: TY + 7, mat: 'brick' })
    b.wallLine(-40, 16, -40, 56, { y0: TY, y1: TY + 7, mat: 'brick', gaps: [[2, 6, 4]] })
    for (const [x, z] of [[-30, 24], [-10, 24], [-30, 46], [-10, 46], [-20, 35]]) b.lamp(x, TY + 5, z, '#ffd9a0')
    b.container(-10.5, 49, 'x', 'red', TY); b.container(-28, 44, 'x', 'blue', TY); b.container(-6, 32, 'z', 'green', TY)
    b.container(-22, 26, 'x', 'orange', TY)
    b.boxAt(-16, 36, 6, 2.2, 4, 'steel', TY, { kind: 'metal' }); b.boxAt(-32, 33, 3, 3, 3, 'steel', TY, { kind: 'metal' })
    b.sandbags(-20, 50, 'z', 2.4, TY); b.crateStack(-36, 50, 2, 1.2, TY); b.block(-30, 22, 'z', 2.4, TY)
    b.barrel(-3, 44, TY); b.barrel(-2.6, 45, TY); b.crate(-36, 28, 1.2, TY); b.sandbags(-14, 20, 'x', 2.4, TY)
    b.box(-39.85, TY, 18, -39.7, TY + 4, 22, 'metal', { kind: 'metal' })       // ворота
    b.exit(-39, 18, -36, 22, TY)
    // Враги — в южной половине и у западной стены: двор над тоннелем А, а ближе
    // 40 м к старту никого.
    b.enemy(-24, 50, 'smg', TY, 's'); b.enemy(-4, 46.5, 'rifle', TY, 's'); b.enemy(-34, 40, 'shotgun', TY, 'e')
    b.enemy(-14, 44, 'bullpup', TY, 's'); b.enemy(-37, 30, 'rifle', TY, 'e'); b.enemy(-37.5, 24.5, 'smg', TY, 'e')
    b.enemy(-31, 50, 'pistol', TY, 'e')
    b.pickup('ammo', -3, 52, TY); b.pickup('health', -37, 46, TY); b.pickup('ammo', -20, 22, TY)
  }
}
