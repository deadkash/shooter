// 9. Причал: ночь, контейнерный терминал. Проулок между штабелями (два яруса,
// за ними кирпичная ограда 7 м) — на восток, двор с портальным краном и
// снайпером на штабеле — на юг, склад насквозь — на запад, причал вдоль воды.
// Дальше: проходная (КТ), длинный западный причал, таможенный склад с галереей
// на 4.5 м, тесный служебный коридор (КТ), сортировочная с вагонами и снайпером
// на вышке, лестничная башня вверх, галерея погрузчика (КТ) и спуск на набережную,
// трап на сухогруз — выход в надстройке на корме.
// Свет — фонари на столбах. Упал в воду — смерть.
const WALL = 7

export default {
  id: 'docks',
  name: 'Причал',
  desc: 'Ночной контейнерный терминал: проулки, кран, склад, причалы, таможня, сортировочная под прицелом снайпера, башня погрузчика и сухогруз у набережной.',
  env: { sky: 'night' },
  loadout: ['pistol', 'smg'],
  killY: -1,
  build(b) {
    b.ground(-4, -6, 76, 56, 'asphalt')
    b.water(-1.5)
    b.fence(-142, -38, 76, 72)
    b.ground(-142, -38, -4, 46, 'asphalt', -1.3)                     // земля за оградой — ниже killY, декорация
    b.box(-4, -2.5, 55.4, 76, -1, 56, 'concreteDark', { kind: 'wall' })   // стенка причала
    // Ограда коридора: проулок (x 0–40, z −3–11), двор (x 40–72, z −3–30), причал (x −2–36, z 46–56).
    const brick = (x0, z0, x1, z1) => b.wall(x0, z0, x1, z1, 0, WALL, 'brick')
    brick(-0.6, -3.6, 0, 11.6); brick(-0.6, -3.6, 72.6, -3); brick(-0.6, 11, 40.6, 11.6)
    brick(40, 11, 40.6, 30); brick(72, -3.6, 72.6, 30)
    brick(-2.6, 45.4, 28, 46); brick(36, 46, 36.6, 56)
    const stack = (x, z, dir, colors) => colors.forEach((c, i) => b.container(x, z, dir, c, i * 2.6))
    const pole = (x, z) => { b.box(x - 0.1, 0, z - 0.1, x + 0.1, 5, z + 0.1, 'steel', { kind: 'metal' }); b.lamp(x, 5, z, '#ffd9a0') }
    const E = (x, z, gun, yaw, y = 0) => b.enemy(x, z, gun, y, yaw)

    // ——— проулок: штабели вдоль ограды, поперёк — одиночные контейнеры ———
    b.start(3, 4, 0, 'e')
    const C = ['red', 'blue', 'green', 'orange']
    for (let i = 0; i < 6; i++) { stack(3 + i * 6, -1.78, 'x', [C[i % 4], C[(i + 2) % 4]]); stack(3 + i * 6, 9.78, 'x', [C[(i + 1) % 4], C[(i + 3) % 4]]) }
    b.container(15, 5.5, 'z', 'orange'); b.container(27, 2.5, 'z', 'blue')
    b.crate(8, 1.2); b.barrel(20, 7.4); b.barrel(20.9, 7.9); b.crateStack(33, 7.2, 2); b.sandbags(37.5, 3, 'z', 2.4)
    for (const [x, z] of [[5, 8.2], [13, -0.2], [21, 8.2], [29, -0.2], [37, 8.2]]) pole(x, z)
    b.pickup('ammo', 6, 7.4); b.pickup('sawedoff', 30, 7.4)
    // В проулке тихо: первые враги — у входа во двор.
    E(45, 4.2, 'smg', 'w'); E(50.5, 10.5, 'shotgun', 'w')

    // ——— двор с краном ———
    stack(45, -1.78, 'x', ['green', 'red']); stack(57, -1.78, 'x', ['blue'])
    // Снайпер на штабеле у восточной ограды, лестница с юга.
    stack(70.78, 6, 'z', ['red', 'orange'])
    b.stairs(70.78, 9 + b.stairsLength(5.2), 'n', 2.4, 0, 5.2, { mat: 'steel' })
    b.sandbags(69.9, 6, 'z', 2.4, 5.2)
    E(70.9, 5, 'sniper', 'w', 5.2)
    // Портальный кран: ноги, площадка на 4.5 м с лестницей с севера, балки наверху.
    for (const x of [48, 62]) for (const z of [14, 24]) b.pillar(x, z, 0, 12, 1.2, 'yellow')
    b.floor(47.4, 13.4, 62.6, 24.6, 4.5, 'grating')
    b.stairs(49, 13.4 - b.stairsLength(4.5), 's', 2, 0, 4.5, { mat: 'steel' })
    b.railing(47.4, 13.4, 48, 13.4, 4.5); b.railing(50, 13.4, 62.6, 13.4, 4.5); b.railing(47.4, 24.6, 62.6, 24.6, 4.5)
    b.railing(47.4, 13.4, 47.4, 24.6, 4.5); b.railing(62.6, 13.4, 62.6, 24.6, 4.5)
    b.crate(58, 16, 1, 4.5); b.lamp(52, 4.2, 19); b.lamp(58, 4.2, 19)
    const top = { kind: 'ceiling' }
    b.box(47, 12, 13.2, 63, 13, 14.8, 'yellow', top); b.box(47, 12, 23.2, 63, 13, 24.8, 'yellow', top)
    b.box(53, 10, 15, 57, 12, 20, 'metal', top)
    E(55, 19, 'rifle', 'n', 4.5)
    // Укрытия двора.
    b.crate(44, 8); b.crateStack(54, 4, 2); b.barrel(60, 9); b.barrel(60.9, 9.6); b.sandbags(65, 12, 'x', 2.4)
    b.block(46, 24.5, 'x'); b.container(67, 22, 'z', 'green')
    for (const [x, z] of [[44, -0.6], [58, 2], [66, 15], [42, 20], [56, 29.2]]) pole(x, z)
    b.pickup('health', 43, 1); b.pickup('rifle', 52, 8); b.pickup('armor', 64, 6); b.pickup('ammo', 70, 28)
    E(46, 26.3, 'rifle', 'n'); E(60, 27.5, 'smg', 'n'); E(69.8, 22, 'shotgun', 'n')

    // ——— склад: вход с севера у восточного края, выход на причал у западного ———
    b.room(28, 30, 72, 46, { h: WALL, wall: 'metal', ceil: 'roof', floorSlab: false, doors: { n: [[34, 4, 3.5]], s: [[2, 4, 3.5]] } })
    b.floor(28, 30, 72, 46, 0.02, 'concrete', 0.1)
    const rack = (x0, z0, x1, z1) => b.box(x0, 0, z0, x1, 4, z1, 'metal', { kind: 'metal' })
    rack(40, 37.5, 52, 38.5); rack(54, 41, 62, 42); rack(30, 33, 31, 39)
    b.boxAt(66, 38, 1.4, 2.2, 2.6, 'yellow', 0, { kind: 'metal' })                       // погрузчик
    b.crateStack(47, 33, 2); b.crateStack(36, 41, 2); b.crate(58, 35); b.crate(44, 43.5); b.block(64, 44, 'x')
    b.pickup('health', 68, 33); b.pickup('ammo', 33, 36)
    E(50, 33.4, 'smg', 'e'); E(42, 35, 'rifle', 'e'); E(38, 43.5, 'shotgun', 'e'); E(58, 44, 'rifle', 'n')

    // ——— причал: доски, тумбы, перила вдоль воды; в разрыве — слип ———
    b.floor(-2, 46.15, 36, 55.4, 0.02, 'planks', 0.1)
    b.railing(-2, 55.6, 2, 55.6, 0); b.railing(8, 55.6, 36, 55.6, 0)
    for (const x of [12, 20, 28]) b.pillar(x, 55, 0, 0.7, 0.5, 'steel')
    b.container(24, 49.3, 'x', 'red'); b.crate(14, 52); b.sandbags(14, 53.9, 'z', 2); b.crateStack(6, 48.5, 2); b.barrel(10, 47.5)
    for (const [x, z] of [[33, 54.8], [20, 46.6], [9, 54.8], [1, 46.6]]) pole(x, z)
    b.pickup('health', 33, 48.5); b.pickup('ammo', 24, 54)
    E(18.5, 49, 'smg', 'e'); E(12.4, 54, 'rifle', 'e'); E(2, 50.5, 'shotgun', 'e')
    // Слип: пологие ступени вниз к воде, катер в конце.
    b.stairs(5, 56 + b.stairsLength(0.6, 0.15), 'n', 6, -0.6, 0, { mat: 'concreteDark', rise: 0.15 })
    b.floor(2, 57.8, 8, 62, -0.6, 'concreteDark', 0.6)
    b.railing(2, 56, 2, 62, -0.6, 1.65); b.railing(8, 56, 8, 62, -0.6, 1.65)
    b.box(0.5, -1.8, 62, 9.5, 0.6, 68, 'metal', top)
    b.lamp(5, 3, 62.2, '#ffd9a0')
    b.pickup('ammo', 5, 60.5, -0.6)

    // ——— проходная: будка на причале, двери вразбежку (КТ 1) ———
    b.floor(-9, 46, -2.3, 55.4, 0.02, 'concrete', 0.1)
    b.wallLine(-2.3, 46, -2.3, 55.2, { y1: 3.6, t: 0.4, mat: 'brick', gaps: [[0.4, 3, 2.6]] })
    b.wallLine(-9, 46, -9, 55.2, { y1: 3.6, t: 0.4, mat: 'brick', gaps: [[6.4, 9, 2.6]] })
    b.wall(-9.2, 55.2, -2.1, 55.6, 0, 3.6, 'brick')
    b.ceiling(-9.2, 46, -2.1, 55.6, 3.6, 'concreteDark')
    b.lamp(-5.6, 3.6, 50.7, '#ffd9a0')
    b.crate(-8, 47.2); b.pickup('ammo', -3.5, 54)
    b.checkpoint(-7.4, 46.3, -4, 55, 0, 'w')

    // ——— западный причал: x −66..−9, контейнеры и штабели как укрытия ———
    b.ground(-66, 46, -4, 55.4, 'asphalt')
    b.floor(-66, 46.15, -9, 55.4, 0.02, 'planks', 0.1)
    b.box(-66, -2.5, 55.4, -4, -1, 56, 'concreteDark', { kind: 'wall' })
    b.railing(-66, 55.6, -9.2, 55.6, 0)
    b.wall(-37.8, 45.4, -2.6, 46, 0, WALL, 'brick'); brick(-66.6, 46, -66, 56)
    for (const x of [-16, -30, -44, -58]) b.pillar(x, 55, 0, 0.7, 0.5, 'steel')
    for (const [x, z] of [[-14, 46.6], [-27, 54.8], [-40, 46.6], [-53, 54.8], [-63, 46.6]]) pole(x, z)
    b.container(-20, 48.6, 'x', 'blue'); b.crateStack(-31, 52, 2); b.barrel(-26, 47.2); b.barrel(-25.2, 47.7)
    b.container(-42, 53.8, 'x', 'green'); b.sandbags(-49, 50, 'z', 2.4); b.crate(-55, 48); b.crateStack(-60, 52.8, 2)
    b.boxAt(-36, 48.2, 1.4, 2.2, 2.6, 'yellow', 0, { kind: 'metal' })                   // погрузчик
    b.pickup('ammo', -16, 54); b.pickup('health', -39, 47.6)
    E(-28, 47.6, 'rifle', 'e'); E(-36, 53.6, 'smg', 'e'); E(-46.5, 48.5, 'shotgun', 'e')
    E(-52, 53.6, 'pistol', 'e'); E(-59, 47.4, 'rifle', 'e'); E(-63, 50.5, 'smg', 'e')

    // ——— таможенный склад: x −66..−38, z 16..45.4, галерея на 4.5 м буквой П ———
    const GY = 4.5
    b.floor(-66.6, 16, -37.8, 46, 0, 'concrete')
    b.wallLine(-66.6, 45.7, -37.8, 45.7, { y1: 9, t: 0.6, mat: 'metal', gaps: [[2.6, 6.6, 3.5]] })
    b.wallLine(-66.3, 16, -66.3, 45.4, { y1: 9, t: 0.6, mat: 'metal' })
    b.wallLine(-38, 16, -38, 45.4, { y1: 9, t: 0.4, mat: 'metal' })
    b.wallLine(-66.6, 16, -37.8, 16, { y1: 9, t: 0.4, mat: 'metal', gaps: [[22.6, 25.2, 3.5]] })
    b.ceiling(-66.6, 15.8, -37.8, 46, 9, 'roof'); b.autoLamps(-66, 19, -38.2, 45.4, 9, 8, '#ffe2b0')
    b.floor(-66, 19, -63, 34.4, GY, 'grating'); b.floor(-66, 16.2, -38.2, 19, GY, 'grating'); b.floor(-41.2, 19, -38.2, 42, GY, 'grating')
    b.stairs(-64.5, 42.5, 'n', 2.4, 0, GY, { mat: 'steel' })
    b.railing(-63, 19, -63, 34.4, GY); b.railing(-63, 19, -41.2, 19, GY); b.railing(-41.2, 19, -41.2, 42, GY); b.railing(-41.2, 42, -38.2, 42, GY)
    for (const x of [-60, -52, -44]) b.lamp(x, 4.2, 17.6, '#ffe2b0')
    b.container(-50, 33, 'x', 'orange'); b.crateStack(-60, 38, 2); b.crateStack(-45, 25, 2); b.crate(-43, 41); b.block(-54, 41.5, 'x')
    b.boxAt(-56, 23, 1.4, 2.2, 2.6, 'yellow', 0, { kind: 'metal' }); b.barrel(-49, 21); b.barrel(-48.2, 21.6)
    b.crate(-52, 17.6, 1, GY); b.crate(-39.7, 26, 1, GY)
    b.pickup('armor', -64.8, 17.6, GY); b.pickup('health', -62, 44); b.pickup('shotgun', -46, 18.5); b.pickup('ammo', -40, 44)
    E(-58, 17.6, 'rifle', 's', GY); E(-39.7, 32, 'smg', 'w', GY); E(-64.5, 22, 'revolver', 's', GY)
    E(-52, 27, 'smg', 's'); E(-44.5, 37.5, 'shotgun', 'w'); E(-59, 30, 'rifle', 's')

    // ——— служебный коридор: на север, потом на запад; ниши, дробовик за углом (КТ 2) ———
    const CH = 3.2
    const cw = (ax, az, bx, bz, gaps = []) => b.wallLine(ax, az, bx, bz, { y1: CH, t: 0.3, mat: 'concreteBand', gaps })
    b.floor(-44.2, -9.2, -41.2, 16, 0, 'concrete'); b.floor(-84, -9.2, -44.2, -6.2, 0, 'concrete')
    cw(-44, -6.4, -44, 16); cw(-41.4, -9, -41.4, 16, [[13, 15.4]])
    cw(-84, -9, -41.4, -9, [[18, 20.6], [32, 35]]); cw(-84, -6.4, -44, -6.4, [[8, 10.6]])
    b.ceiling(-44.2, -9.2, -41.2, 16, CH, 'concrete'); b.ceiling(-84, -9.2, -44.2, -6.2, CH, 'concrete')
    for (const z of [12, 5, -2]) b.lamp(-42.7, CH, z, '#ffe2b0')
    for (const x of [-48, -56, -64, -72, -80]) b.lamp(x, CH, -7.7, '#ffe2b0')
    b.block(-43.6, 8, 'z', 1.6); b.block(-41.8, 1, 'z', 1.6)
    // кладовка (патроны)
    b.floor(-41.4, 2, -37.4, 8.4, 0, 'concrete'); cw(-41.4, 2, -37.4, 2); cw(-41.4, 8.4, -37.4, 8.4); cw(-37.4, 2, -37.4, 8.4)
    b.ceiling(-41.4, 2, -37.4, 8.4, CH, 'concrete'); b.lamp(-39.4, CH, 5.2, '#ffe2b0'); b.pickup('ammo', -38.6, 3.4)
    // ниша дробовика
    b.floor(-52, -11, -49, -9, 0, 'concrete'); cw(-52, -11, -52, -9); cw(-49, -11, -49, -9); cw(-52, -11, -49, -11)
    b.ceiling(-52, -11.2, -49, -9, CH, 'concrete')
    // кабинет диспетчера (снайперка)
    b.floor(-70, -16, -60, -9, 0, 'concrete'); cw(-70, -16, -70, -9); cw(-60, -16, -60, -9); cw(-70, -16, -60, -16)
    b.ceiling(-70, -16, -60, -9, CH, 'concrete'); b.lamp(-65, CH, -12.5, '#ffe2b0')
    b.boxAt(-67, -14, 2.4, 0.8, 1.2, 'planks'); b.crate(-61, -15)
    b.pickup('sniper', -68.5, -10.5); b.pickup('ammo', -61, -10.4)
    // ниша с аптечкой
    b.floor(-76, -6.4, -73.4, -3.5, 0, 'concrete'); cw(-76, -6.4, -76, -3.5); cw(-73.4, -6.4, -73.4, -3.5); cw(-76, -3.5, -73.4, -3.5)
    b.ceiling(-76, -6.4, -73.4, -3.5, CH, 'concrete'); b.pickup('health', -74.7, -4.4)
    E(-42.7, -1, 'pistol', 's'); E(-50.5, -10.2, 'shotgun', 'e'); E(-62.5, -13.5, 'sawedoff', 'w')
    b.checkpoint(-72, -9, -70, -6.4, 0, 'w')

    // ——— сортировочная: x −140..−84, z −36..12; вагоны на путях, снайпер на вышке ———
    b.ground(-140, -36, -83.4, 12, 'asphalt')
    brick(-140.6, -36.6, -83.4, -36); brick(-140.6, -36.6, -140, 26.6)
    b.wallLine(-83.7, -36.6, -83.7, 12.6, { y1: WALL, t: 0.6, mat: 'brick', gaps: [[27.6, 30.2]] })
    b.wallLine(-140.6, 12.3, -83.4, 12.3, { y1: WALL, t: 0.6, mat: 'brick', gaps: [[8.6, 11.6, 3.5]] })
    for (const z of [-28, -20, 0, 6]) for (const dz of [-0.7, 0.7]) b.box(-139.8, 0, z + dz - 0.05, -84, 0.12, z + dz + 0.05, 'steel', { kind: 'floor' })
    const wagon = (x, z, c) => b.container(x, z, 'x', c, 0.12)
    wagon(-96, -28, 'red'); wagon(-113, -28, 'blue'); wagon(-104, -20, 'green'); wagon(-122, -20, 'orange')
    wagon(-100, 0, 'blue'); wagon(-117, 0, 'red'); wagon(-109, 6, 'green'); wagon(-126, 6, 'blue')
    b.crateStack(-92, -12, 2); b.block(-110, -12, 'z'); b.sandbags(-118, -9, 'x', 2.4); b.crate(-128, -6); b.barrel(-96, -6); b.barrel(-95.2, -5.4)
    b.crateStack(-130, -30, 2); b.block(-100, -33, 'x')
    // вышка: бетонный постамент 6 м, лестница с востока
    b.box(-140, 0, -20, -134, 6, -12, 'concrete', { kind: 'wall' })
    b.stairs(-123.2, -13.2, 'w', 1.6, 0, 6, { mat: 'steel' })
    b.railing(-140, -20, -134, -20, 6); b.railing(-134, -20, -134, -14.2, 6); b.railing(-140, -12, -134.1, -12, 6)
    b.sandbags(-134.7, -17.6, 'z', 2.4, 6)
    for (const [x, z] of [[-88, -34], [-88, 10], [-112, -36 + 0.6], [-112, 11.4], [-139.2, 0], [-137, -19.2]]) pole(x, z)
    b.pickup('health', -90, 9); b.pickup('ammo', -104, -34); b.pickup('ammo', -132, 9)
    E(-138, -16, 'sniper', 'e', 6)
    E(-100, -15, 'rifle', 'e'); E(-108, 3, 'smg', 'e'); E(-117, -12, 'shotgun', 'e'); E(-124, -31, 'bullpup', 'e')
    E(-127, 9, 'rifle', 'e'); E(-93, 9, 'pistol', 's'); E(-131, -3, 'smg', 'e')

    // ——— лестничная башня: x −140..−128, z 12.6..26, два марша до 8 м ———
    const TY = 8
    b.floor(-140, 12, -128, 26, 0, 'concrete')
    b.wall(-140, 12, -128, 12.6, WALL, 12, 'brick'); brick(-128, 12, -127.4, 26.6); b.wall(-128, 12, -127.4, 26.6, WALL, 12, 'brick')
    b.wall(-140.6, 12.6, -140, 26.6, WALL, 12, 'brick')
    b.wallLine(-140.6, 26.3, -127.4, 26.3, { y1: 12, t: 0.6, mat: 'brick', gaps: [[8.6, 11.6, 10.6, 8]] })
    b.ceiling(-140.6, 12, -127.4, 26.6, 11.5, 'concrete')
    b.stairs(-138.5, 14.6, 's', 3, 0, 4, { mat: 'concrete' })
    b.floor(-140, 21.8, -133.8, 26, 4, 'concrete', 0.25)
    b.stairs(-135.3, 21.8, 'n', 3, 4, TY, { mat: 'concrete' })
    b.floor(-140, 12.6, -128, 14.6, TY, 'concrete', 0.25); b.floor(-133.6, 14.6, -128, 26, TY, 'concrete', 0.25)
    b.box(-137, 0, 14.6, -136.8, 11.5, 21.8, 'concreteBand', { kind: 'wall' })
    b.box(-133.8, 0, 14.6, -133.6, 11.5, 26, 'concreteBand', { kind: 'wall' })
    b.lamp(-131, 7.7, 20, '#ffe2b0'); b.lamp(-136, 7.7, 13.6, '#ffe2b0'); b.lamp(-138.5, 3.7, 24, '#ffe2b0')
    b.lamp(-135.3, 11.5, 18, '#ffe2b0'); b.lamp(-131, 11.5, 20, '#ffe2b0'); b.lamp(-138.5, 11.5, 18, '#ffe2b0')
    b.pickup('ammo', -129, 25, 0)
    E(-130, 23, 'smg', 'n'); E(-138.5, 24.6, 'shotgun', 'n', 4); E(-139.2, 13.6, 'rifle', 'e', TY)

    // ——— галерея погрузчика (КТ 3) и спуск на набережную ———
    b.floor(-132, 26, -129, 33, TY, 'grating', 0.25)
    b.stairs(-130.5, 33 + b.stairsLength(TY), 'n', 3, 0, TY, { mat: 'steel' })
    b.wall(-132.6, 26.6, -132, 45.4, -1.3, 11, 'metal'); b.wall(-129, 26.6, -128.4, 45.4, -1.3, 11, 'metal')
    b.box(-132, -1.3, 45.1, -129, 0, 45.4, 'metal', { kind: 'wall' })
    b.ceiling(-132.6, 26.6, -128.4, 45.4, 11, 'metal')
    for (const z of [28.5, 36, 43]) b.lamp(-130.5, 11, z, '#ffe2b0')
    b.checkpoint(-132, 27.4, -129, 31, TY, 's')

    // ——— набережная: x −140..−70, z 46..55.4 ———
    b.ground(-140, 46, -70, 55.4, 'concrete')
    b.box(-140, -2.5, 55.4, -70, -1, 56, 'concreteDark', { kind: 'wall' })
    b.wallLine(-140.6, 45.7, -69.4, 45.7, { y1: WALL, t: 0.6, mat: 'brick', gaps: [[8.6, 11.6]] })
    brick(-140.6, 46, -140, 56); brick(-70.6, 46, -70, 56)
    b.railing(-140, 55.6, -81.8, 55.6, 0); b.railing(-79.2, 55.6, -70, 55.6, 0)
    for (const x of [-136, -120, -100, -90, -74]) b.pillar(x, 55, 0, 0.7, 0.5, 'steel')
    for (const [x, z] of [[-138, 46.6], [-122, 54.8], [-106, 46.6], [-94, 54.8], [-76, 46.6]]) pole(x, z)
    b.crate(-124, 50); b.container(-112, 50.5, 'x', 'red'); b.crateStack(-99, 52.6, 2); b.boxAt(-91, 49.5, 1.4, 2.2, 2.6, 'yellow', 0, { kind: 'metal' })
    b.barrel(-86, 47.4); b.barrel(-85.2, 47.9); b.sandbags(-104, 48.2, 'x', 2.4)
    b.pickup('health', -126, 54); b.pickup('bullpup', -108, 54.2); b.pickup('ammo', -88, 54); b.pickup('armor', -73, 48)
    E(-118, 48, 'rifle', 'e'); E(-104, 53.4, 'smg', 'w'); E(-93, 47.6, 'shotgun', 'w'); E(-84, 53.4, 'pistol', 'w')

    // ——— сухогруз: корпус x −136..−76, z 57..71, палуба y 3; трап с востока ———
    const DY = 3
    b.box(-136, -2.5, 57, -76, DY, 71, 'metal', { kind: 'floor' })
    b.stairs(-80.5, 50.6, 's', 2.4, 0, DY, { mat: 'steel' })
    b.floor(-81.7, 56, -79.3, 57.3, DY, 'grating', 0.2)
    b.railing(-81.8, 55.4, -81.8, 57.3, DY); b.railing(-79.2, 55.4, -79.2, 57.3, DY)
    const bw = (x0, z0, x1, z1) => b.box(x0, DY, z0, x1, DY + 1.1, z1, 'steel', { kind: 'wall' })
    bw(-136, 57, -81.8, 57.3); bw(-79.2, 57, -76, 57.3); bw(-136, 70.7, -76, 71); bw(-76.3, 57.3, -76, 70.7)
    b.container(-90, 60.5, 'x', 'blue', DY); b.container(-90, 67.5, 'x', 'orange', DY); b.container(-90, 67.5, 'x', 'red', DY + 2.6)
    b.container(-102, 64, 'z', 'green', DY); b.container(-114, 60.5, 'x', 'red', DY); b.container(-114, 67.5, 'x', 'blue', DY)
    b.boxAt(-108, 64, 3, 1.2, 4, 'concreteDark', DY, { kind: 'metal' }); b.crate(-120, 64, 1.2, DY); b.crate(-96, 58.6, 1.2, DY)
    for (const [x, z] of [[-84, 70.2], [-98, 57.8], [-110, 70.2], [-122, 57.8]]) { b.box(x - 0.1, DY, z - 0.1, x + 0.1, DY + 5, z + 0.1, 'steel', { kind: 'metal' }); b.lamp(x, DY + 5, z, '#ffd9a0') }
    // надстройка на корме: рубка с выходом
    b.room(-135.7, 58.5, -124, 69.5, { y: DY, h: 3.4, wall: 'steel', floor: 'planks', ceil: 'ceiling', doors: { e: [[4.3, 2.4]] } })
    b.box(-135.7, DY + 3.7, 58.5, -124, 10, 69.5, 'metal', { kind: 'wall' })
    b.box(-132, 10, 62, -129, 13, 65, 'containerRed', { kind: 'metal' })              // труба
    b.crate(-126, 60, 1.2, DY)
    b.pickup('ammo', -94, 64.5, DY); b.pickup('health', -118, 64, DY)
    E(-86, 64, 'shotgun', 'e', DY); E(-97, 59, 'rifle', 'e', DY); E(-102, 69.4, 'smg', 'e', DY)
    E(-110, 64, 'bullpup', 'e', DY); E(-120, 59.6, 'rifle', 'e', DY); E(-120, 68.4, 'revolver', 'e', DY)
    E(-127.5, 67.5, 'shotgun', 'e', DY)
    b.exit(-133, 62, -129, 66, DY)

    // Дальние штабели за оградой — силуэт терминала.
    stack(10, 20, 'x', ['blue', 'red', 'green']); stack(24, 24, 'z', ['orange', 'blue', 'red']); stack(8, 36, 'x', ['green', 'orange', 'blue'])
  }
}
