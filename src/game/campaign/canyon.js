// 5. Ущелье: день, извилистая дорога между скалами, с юга на север.
// Схема — клетки по 4 м: # скала (у дороги — 6..12 м, в глубине — сплошной
// массив), . дорога, L — уступ на 4.5 м (там стрелок, к нему не подняться),
// R — гребень на 4 м (лестница вверх с востока, вниз на запад), X — выход.
// Путь: на север мимо разбитых машин → на восток через блокпост → на север
// сквозь будку охраны → на запад по гребню → на север к старым воротам.
// Продолжение (клетки достраиваются ниже, carve): узкая теснина на восток →
// широкий лагерь в долине → сторожка поперёк прохода → на юг через гребень →
// длинное ущелье на запад под прицелом снайпера на уступе → на север сквозь
// двухэтажную контору рудника с галереей к выходу.
const base = [
  '##################', //  0
  '#####XXX##########', //  1  выход
  '#####...##########', //  2
  '#####...####....##', //  3
  '#####...RRRR....##', //  4  гребень
  '############....##', //  5
  '#############...##', //  6
  '#############...##', //  7  будка охраны
  '#############...##', //  8
  '#############...##', //  9
  '#########L###...##', // 10
  '##..............##', // 11  блокпост
  '##..............##', // 12
  '##..............##', // 13
  '##...#############', // 14
  '##...L############', // 15
  '##...#############', // 16
  '##...#############', // 17  разбитые машины
  '##...#############', // 18
  '##...#############', // 19
  '##...#############', // 20
  '##...#############', // 21
  '##...#############', // 22
  '##...#############', // 23
  '##...#############', // 24
  '##...#############', // 25
  '##...#############', // 26  старт
  '##...#############', // 27
  '##################'  // 28
]
const COLS = 50
const rows = base.map(r => r.replace(/X/g, '.').padEnd(COLS, '#').split(''))
const carve = (c0, r0, c1, r1, ch = '.') => { for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) rows[r][c] = ch }
carve(8, 1, 17, 1)                    // теснина
carve(18, 1, 47, 5)                   // лагерь
carve(43, 6, 47, 20); carve(43, 10, 47, 12, 'R')   // проход на юг, гребень
carve(18, 17, 42, 20); carve(18, 19, 19, 20, 'R')  // длинное ущелье, уступ снайпера
carve(21, 7, 25, 16)                  // к конторе и выходу
const C = 4, RY = 4, LY = 4.5
const W = COLS * C, D = rows.length * C

export default {
  id: 'canyon',
  name: 'Ущелье',
  desc: 'Днём по дну ущелья: разбитые машины, блокпост, будка охраны и гребень, затем теснина, лагерь в долине, второй гребень, длинное ущелье со снайпером и контора рудника.',
  env: { sky: 'day' },
  loadout: ['pistol', 'smg'],
  build(b) {
    b.ground(0, 0, W, D, 'sand')
    b.fence(0, 0, W, D, 40)
    const at = (c, r) => (rows[r] && rows[r][c]) || '#'
    const rock = ch => ch === '#' || ch === 'L'
    const nearRidge = (c, r) => [-1, 0, 1].some(dr => [-1, 0, 1].some(dc => at(c + dc, r + dr) === 'R'))
    for (let r = 0; r < rows.length; r++) for (let c = 0; c < rows[r].length; c++) {
      const ch = at(c, r), x = c * C, z = r * C
      let edge = false
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (!rock(at(c + dc, r + dr))) edge = true
      if (ch === 'L') b.box(x, 0, z, x + C, LY, z + C, 'concrete')
      else if (ch === 'R') b.box(x, 0, z, x + C, RY, z + C, 'sand', { kind: 'floor' })
      else if (ch === '#' && edge) {
        // Скала у дороги: высота и цвет — по клетке, чтобы край был рваный.
        const k = (c * 7 + r * 13) % 7
        const h = Math.max(6 + k, nearRidge(c, r) ? 8 : 0)
        b.box(x, 0, z, x + C, h, z + C, k % 2 ? 'concrete' : 'concreteDark')
      } else if (ch === '#') {
        // Глубь массива: сплошной полосой до конца ряда (меньше коробок).
        const deep = cc => at(cc, r) === '#' && ![-1, 0, 1].some(dr => [-1, 0, 1].some(dc => !rock(at(cc + dc, r + dr))))
        if (c > 0 && deep(c - 1)) continue
        let c1 = c
        while (c1 + 1 < COLS && deep(c1 + 1)) c1++
        b.box(x, 0, z, (c1 + 1) * C, 10, z + C, 'concreteDark')
      }
    }
    // Валун и разбитая машина (кузов + кабина) — укрытия.
    const rockAt = (x, z, sx, sy, sz) => b.boxAt(x, z, sx, sy, sz, 'concreteDark')
    const wreck = (x, z, dir, cab = 'metal') => {
      const [sx, sz] = dir === 'x' ? [4.6, 2] : [2, 4.6]
      b.boxAt(x, z, sx, 1.3, sz, 'metal', 0, { kind: 'metal' })
      b.boxAt(dir === 'x' ? x + 1.2 : x, dir === 'x' ? z : z - 1.2, 1.8, 1.0, 1.8, cab, 1.3, { kind: 'metal' })
    }

    // ——— Начало: дорога на север, машины и валуны ———
    b.start(14, 109, 0, 'n')
    b.pickup('ammo', 10, 92)
    b.pickup('rifle', 12, 74)
    rockAt(17, 72, 2.4, 1.6, 2)
    wreck(12, 63, 'z', 'containerRed')
    rockAt(17.5, 58, 2, 1.4, 2.6); rockAt(10, 53.5, 3, 1.8, 2)
    b.enemy(11, 58, 'smg', 0, 's'); b.enemy(17, 54, 'rifle', 0, 's')
    b.enemy(22, 62, 'rifle', LY, 'w')                                    // на уступе

    // ——— Блокпост: мешки поперёк дороги с двумя проходами, сторожка ———
    b.pickup('health', 10, 46); b.pickup('ammo', 18, 47); b.pickup('armor', 22, 54)
    wreck(26, 47.5, 'x', 'containerBlue')
    b.block(30, 53, 'z'); rockAt(31, 45.5, 2, 1.2, 1.6)
    b.sandbags(39, 45.6, 'z', 3); b.sandbags(39, 50, 'z', 2.4); b.sandbags(39, 54.4, 'z', 3)
    b.crateStack(47, 46, 2); b.block(48, 54, 'z'); b.barrel(54, 45.5); b.barrel(54.8, 46.3)
    b.boxAt(61, 54, 3, 2.6, 3, 'planks', 0, { kind: 'wall' })                // сторожка
    b.enemy(40.5, 46, 'rifle', 0, 'w'); b.enemy(40.5, 53.5, 'smg', 0, 'w')
    b.enemy(49, 50, 'rifle', 0, 'w'); b.enemy(58, 49, 'smg', 0, 'w')
    b.enemy(38, 42.5, 'rifle', LY, 3 * Math.PI / 4)                       // на уступе над постом

    // ——— Будка охраны поперёк ущелья: двери с юга и с севера ———
    b.pickup('ammo', 62, 40)
    rockAt(54.5, 38, 2.4, 1.5, 2)
    const hx0 = 52, hx1 = 64, hz0 = 28, hz1 = 36
    b.floor(hx0, hz0, hx1, hz1, 0.1, 'planks', 0.1)
    b.wallLine(hx0, hz1, hx1, hz1, { y1: 3.2, mat: 'brick', gaps: [[5, 7.4, 2.5]] })
    b.wallLine(hx0, hz0, hx1, hz0, { y1: 3.2, mat: 'brick', gaps: [[5, 7.4, 2.5]] })
    b.ceiling(hx0, hz0, hx1, hz1, 3.2, 'ceiling', 0.1)
    b.box(hx0, 3.3, hz0 - 0.4, hx1, 3.6, hz1 + 0.4, 'roof', { kind: 'ceiling' })
    b.lamp(55, 3.2, 32); b.lamp(61, 3.2, 32)
    b.block(55, 32, 'x', 2.4, 0.1); b.crate(62.5, 30, 1.2, 0.1); b.crate(53, 34.8, 1, 0.1)
    b.enemy(61, 33.5, 'smg', 0.1, 's')
    b.pickup('health', 54, 29.5, 0.1)
    // За будкой.
    b.crate(61, 24.5); b.block(54, 22, 'x')
    b.enemy(55, 25, 'rifle', 0, 's'); b.enemy(61, 14, 'rifle', 0, 's')

    // ——— Гребень: вверх с востока, по гребню на запад, вниз ———
    b.pickup('ammo', 62, 20)
    b.stairs(48 + b.stairsLength(RY), 18, 'w', 4, 0, RY, { mat: 'sand' })
    b.stairs(32 - b.stairsLength(RY), 18, 'e', 4, 0, RY, { mat: 'sand' })
    b.crate(45.5, 16.8, 1.2, RY); b.boxAt(38, 19, 1.6, 1.0, 1.4, 'concreteDark', RY)
    b.enemy(36, 17.5, 'rifle', RY, 'e'); b.enemy(41, 18.5, 'smg', RY, 'e')
    b.pickup('bullpup', 44, 19, RY)

    // ——— Старые ворота: дальше — теснина на восток ———
    b.pickup('health', 22, 18)
    rockAt(28, 12, 2.4, 1.6, 1.8); b.sandbags(24, 8.5, 'x', 3)
    b.pillar(20.5, 4.5, 0, 5, 0.8, 'concrete'); b.pillar(31.5, 4.5, 0, 5, 0.8, 'concrete')

    // ═══════════ Продолжение ═══════════
    // ——— Теснина: x 32..72, z 4..8 — бывшие часовые ворот и дробовик ———
    rockAt(55, 5, 1.6, 1.4, 1.4); rockAt(65.5, 7.1, 1.4, 1.5, 1.4)
    b.enemy(42, 7, 'sawedoff', 0, 'w'); b.enemy(50, 6.5, 'rifle', 0, 'w'); b.enemy(60, 5, 'smg', 0, 'w')
    b.enemy(70, 6.5, 'shotgun', 0, 'w')
    b.pickup('ammo', 46, 5)

    // ——— Лагерь в долине: x 72..192, z 4..24 ———
    const tent = (x, z) => { b.boxAt(x, z, 4, 1.8, 3, 'containerGreen', 0, { kind: 'metal' }); b.boxAt(x, z, 4.4, 0.25, 3.4, 'planks', 1.8, { kind: 'ceiling' }) }
    wreck(82, 15, 'x', 'containerRed'); rockAt(92, 7, 2.4, 1.6, 2)
    b.sandbags(100, 12, 'z', 3); b.sandbags(100, 20, 'z', 3); tent(110, 6.5); b.crateStack(112, 17, 2)
    b.container(124, 14, 'z', 'orange'); b.block(134, 8, 'z'); b.barrel(136, 19); b.barrel(136.8, 19.8)
    tent(146, 21); b.crate(146, 9); wreck(158, 15, 'x', 'containerBlue'); b.sandbags(168, 6, 'z', 3)
    b.sandbags(168, 21, 'z', 3); b.crateStack(178, 14, 2); rockAt(186, 8, 2, 1.4, 2)
    b.enemy(86, 10, 'smg', 0, 'w'); b.enemy(95, 18, 'rifle', 0, 'w'); b.enemy(108, 11, 'rifle', 0, 'w')
    b.enemy(115, 21, 'shotgun', 0, 'w'); b.enemy(128, 12, 'bullpup', 0, 'w'); b.enemy(140, 6, 'rifle', 0, 'w')
    b.enemy(151, 18, 'smg', 0, 'w'); b.enemy(162, 9, 'rifle', 0, 'w'); b.enemy(172, 18, 'revolver', 0, 'w')
    b.enemy(178, 7, 'rifle', 0, 'w')
    b.pickup('health', 76, 21); b.pickup('ammo', 120, 5); b.pickup('armor', 134, 22); b.pickup('shotgun', 104, 5.5)
    b.pickup('ammo', 165, 22.5); b.pickup('health', 175, 5)

    // ——— Сторожка поперёк прохода: x 172..192, z 26..32, двери вразбежку ———
    b.floor(172, 26, 192, 32, 0.1, 'planks', 0.1)
    b.wallLine(172, 26, 192, 26, { y1: 3.2, mat: 'brick', gaps: [[16, 18.5, 2.5]] })
    b.wallLine(172, 32, 192, 32, { y1: 3.2, mat: 'brick', gaps: [[1.5, 4.5, 2.5]] })
    b.ceiling(172, 26, 192, 32, 3.2, 'ceiling', 0.1)
    b.box(172, 3.3, 25.6, 192, 3.6, 32.4, 'roof', { kind: 'ceiling' })
    b.lamp(177, 3.2, 29); b.lamp(187, 3.2, 29)
    b.crate(180, 27.2, 1.1, 0.1); b.block(184, 30.6, 'x', 2.4, 0.1)
    b.pickup('ammo', 190, 30.5, 0.1)

    // ——— Гребень поперёк прохода: вверх с севера, вниз на юг ———
    b.stairs(176, 40 - b.stairsLength(RY), 's', 4, 0, RY, { mat: 'sand' })
    b.stairs(188, 52 + b.stairsLength(RY), 'n', 4, 0, RY, { mat: 'sand' })
    b.crate(183, 44, 1.2, RY); b.boxAt(178, 49, 1.8, 1.0, 1.4, 'concreteDark', RY); b.sandbags(188, 47.5, 'x', 3, RY)
    b.enemy(184, 36, 'rifle', 0, 'n')
    b.enemy(180, 45.5, 'rifle', RY, 'n'); b.enemy(186.5, 42.5, 'smg', RY, 'n'); b.enemy(175, 50.5, 'sawedoff', RY, 'n')
    rockAt(178, 64, 2.4, 1.5, 2); b.block(186, 70, 'x')
    b.enemy(180, 66.5, 'shotgun', 0, 'n'); b.enemy(189, 74, 'rifle', 0, 'w')
    b.pickup('health', 191, 56); b.pickup('sniper', 190, 64); b.pickup('ammo', 175, 59)

    // ——— Длинное ущелье на запад: x 72..172, z 68..84; снайпер на уступе ———
    wreck(162, 76, 'x', 'containerRed'); b.sandbags(152, 71, 'z', 3); rockAt(150, 81, 2.4, 1.6, 2)
    b.block(140, 75, 'z'); wreck(130, 71, 'x', 'containerGreen'); rockAt(126, 80, 2, 1.4, 2.4)
    b.sandbags(116, 76, 'z', 3); rockAt(106, 71, 2.4, 1.8, 2); wreck(100, 80, 'x', 'containerBlue')
    b.block(92, 74, 'z'); rockAt(88, 70, 2, 1.4, 1.6)
    b.stairs(80 + b.stairsLength(RY), 80, 'w', 3, 0, RY, { mat: 'sand' })
    b.sandbags(78.5, 77.5, 'z', 2.4, RY)
    b.enemy(166, 72, 'rifle', 0, 'e'); b.enemy(157, 81, 'smg', 0, 'e'); b.enemy(148, 71, 'bullpup', 0, 'e')
    b.enemy(141, 81.5, 'rifle', 0, 'e'); b.enemy(132, 75, 'shotgun', 0, 'e'); b.enemy(124, 70, 'rifle', 0, 'e')
    b.enemy(121, 81, 'smg', 0, 'e'); b.enemy(75, 81, 'sniper', RY, 'e')
    b.pickup('ammo', 160, 82.5); b.pickup('health', 136, 69.5); b.pickup('ammo', 110, 82.5)
    b.pickup('health', 95, 70); b.pickup('armor', 73.5, 77, RY)

    // ——— Контора рудника поперёк прохода: x 84..104, z 36..50, галерея на 3.5 ———
    const GY = 3.5
    b.floor(84, 36, 104, 50, 0.1, 'planks', 0.1)
    b.wallLine(84, 50, 104, 50, { y1: 7, mat: 'brick', gaps: [[2, 5, 2.5]] })
    b.wallLine(84, 36, 104, 36, { y1: 7, mat: 'brick', gaps: [[15, 18, 2.5]] })
    b.wallLine(84, 36, 84, 50, { y1: 7, mat: 'brick' }); b.wallLine(104, 36, 104, 50, { y1: 7, mat: 'brick' })
    b.ceiling(84, 36, 104, 50, 7, 'ceiling', 0.15)
    b.box(84, 7.15, 35.6, 104, 7.45, 50.4, 'roof', { kind: 'ceiling' })
    b.autoLamps(84, 36, 104, 50, 7, 8)
    b.floor(84, 36, 104, 41, GY, 'planks', 0.2)
    b.stairs(86, 41 + b.stairsLength(GY - 0.1), 'n', 2.4, 0.1, GY, { mat: 'planks' })
    b.railing(87.2, 41, 104, 41, GY)
    for (const x of [90, 96]) b.lamp(x, GY - 0.2, 38.5)
    b.block(93, 45, 'x', 2.4, 0.1); b.crate(99, 47, 1.2, 0.1); b.crateStack(90, 38, 2, 1.1, 0.1)
    b.crate(98, 38.6, 1, GY)
    b.enemy(92, 46.5, 'smg', 0.1, 's'); b.enemy(101, 44, 'shotgun', 0.1, 's'); b.enemy(87.5, 38.5, 'revolver', 0.1, 'e')
    b.enemy(95, 39, 'rifle', GY, 's'); b.enemy(102, 39, 'bullpup', GY, 's')
    b.pickup('ammo', 85.6, 48.8, 0.1); b.pickup('health', 103, 55)

    // ——— Выход: за конторой, последние двое ———
    rockAt(94, 33.5, 2.4, 1.5, 1.6)
    b.enemy(88, 33.5, 'rifle', 0, 's'); b.enemy(101, 33, 'smg', 0, 's')
    b.exit(86, 28.4, 102, 31.4)

    // ——— Контрольные точки ———
    b.checkpoint(20.3, 8.2, 31.7, 11.8, 0, 'n')
    b.checkpoint(172.3, 26.3, 191.7, 31.7, 0.1, 's')
    b.checkpoint(84.3, 54, 103.7, 58, 0, 'n')
  }
}
