// Метро: подземный узел, карта зеркальна по X. Базы — кассовые залы на западе
// и востоке на уровне вестибюля (+6 м). Станция стоит поперёк, посередине:
// две боковые платформы, островная между ними, на путях — вагоны (сквозь них
// и через разрыв между составами по путевой яме — средний путь). Три пути:
//   север — галерея вестибюля (+6 м) за северным торцом станции, окна смотрят
//           вниз на платформы; с галереи на платформу — лестница;
//   центр — из зала лестница вниз в переходный зал (+1.2 м), оттуда двумя
//           проходами на платформу;
//   юг   — служебный коридор и кабельный тоннель (−2.4 м) под южным торцом
//           станции; с платформы в тоннель — лестница.
// Связки: с галереи лестницей в переходный зал, из зала коридором к тоннелю.
// План — сетка 2 м (половина, зеркалится): # стена, w стена с окном,
// k/K касса, киоск, будка, H зал базы, G вестибюль, a лестница вестибюль↔платформы, p служебные ходы,
// P платформа, _ путевая яма, b лестница платформы↔тоннель, u тоннель.
const C = 2                                    // клетка плана
const P = 1.2                                  // верх платформ над дном ямы
const G = 6                                    // вестибюль и залы баз
const U = -2.4                                 // кабельный тоннель
const TOP = 10.3, BOT = U - 1
const COOL = '#e8f0ff'

const HALF = [
  '#########################',
  '#########################',
  '#GGGGGGGGG######GGGGkGGGG',
  '#GGGGGGGGGGGGGGGGGGGkGGGG',
  '#GGGGGGGGGGGGGGGGGGGkGGGk',
  '#GGGGGGGGG##GG##GGGGGGGGk',
  '###GG#######GG##GGGGGGGGk',
  '###GG#######GG###GG##wwww',
  '###GG#######GG###PPPP__PP',
  '###GG#######GG###PPPP__PP',
  '###GG#######aa###PPPP__PP',
  '###GG#######aa###PPPP__PP',
  '#HHHHHH#####aa###PPPP__PP',
  '#HHHHHH#####aa###PPPP__PP',
  '#HHHHHH#####aa###KPPK__KP',
  '#HHHHHH#####pppppPPPP__PP',
  '#HHHHHH#####pppppPPPP__PP',
  '#HHHHHH#####pppp#PPPP__PP',
  '#HHHHHH#####pppp#PKKP__PK',
  '#HHHHHHaaaaapppp#PKKP__PK',
  '#HHHHHHaaaaapppp#PKKP__PK',
  '#HHHHHH#####pppp#PKKP__PK',
  '#HkkkkH#####pppp#PPPP__PP',
  '#HkkkkH#####pppp#PPPP__PP',
  '#HHHHHH#####pppppPPPP__PP',
  '#HHHHHH#####pp###KPPK__KP',
  '#HHHHHH#####pp###PPPP__PP',
  '#HHHHHH#####pp###PPPP__PP',
  '#####aa#####pp###PPPP__PP',
  '#####aa#####pp###PPPP__PP',
  '#####aa#####pp###PPPP__PP',
  '#####aa#####pp###PPPP__PP',
  '#####aa##ppppp#####bb####',
  '#####pp##ppppp#####bb#uuu',
  '#####pp##pp########bb#uuu',
  '#####pp##pp########bb#uuu',
  '#####pppppppbbbbuuuuuuuuu',
  '#####pppppppbbbbuuuuuuuuu',
  '#########################',
  '#########################'
]
// Клетка: [пол, потолок, материал пола, материал потолка, цвет ламп, высота
// ламп (null — лампы ставит лестница), высота киоска]. k/K — киоск, касса или
// служебная будка (кирпич в 3 м) посреди зала или платформы.
const CELL = {
  H: [G, G + 4, 'tileMetro', 'concreteDark', null, G + 4],
  k: [G, G + 4, 'tileMetro', 'concreteDark', null, G + 3.4, 3],
  G: [G, G + 3.4, 'tileMetro', 'concreteDark', COOL, G + 3.4],
  a: [P, G + 3.4, 'concreteDark', 'concreteDark', null, null],
  p: [P, P + 3.2, 'concreteDark', 'concrete', null, P + 3.2],
  P: [P, 9, 'tileMetro', 'concreteDark', COOL, P + 4.4],
  K: [P, 9, 'tileMetro', 'concreteDark', COOL, P + 4.4, 3],
  _: [0, 9, 'concreteDark', 'concreteDark', COOL, P + 4.4],
  b: [U, P + 3.2, 'concreteDark', 'concrete', null, null],
  u: [U, U + 3.2, 'concreteDark', 'concrete', null, U + 3.2]
}
const ROWS = HALF.map(r => r + [...r].reverse().join(''))
const W = ROWS[0].length * C, D = ROWS.length * C

export default {
  id: 'metro',
  name: 'Метро',
  desc: 'Подземный узел: станция с вагонами поперёк карты, галерея вестибюля с окнами на платформы, переходы и кабельный тоннель под путями.',
  env: { sky: null, fog: ['#0d1014', 18, 72], hemi: ['#a0aec0', '#2c2824', 0.5], exposure: 0.6 },
  build(b) {
    b.fence(0, 0, W, D)
    b.ceiling(0, 0, W, D, TOP, 'concreteDark')   // крышка массива: по верху стен не ходят
    const NX = ROWS[0].length, NZ = ROWS.length
    const at = (i, j) => (ROWS[j] && ROWS[j][i]) || '#'
    // Слить клетки с одинаковым ключом в прямоугольники (жадно, построчно).
    const merge = key => {
      const used = ROWS.map(() => new Array(NX).fill(false)), out = []
      for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
        const k = used[j][i] ? null : key(i, j)
        if (k == null) continue
        let i1 = i
        while (i1 + 1 < NX && !used[j][i1 + 1] && key(i1 + 1, j) === k) i1++
        let j1 = j
        while (j1 + 1 < NZ) {
          let ok = true
          for (let q = i; q <= i1 && ok; q++) ok = !used[j1 + 1][q] && key(q, j1 + 1) === k
          if (!ok) break
          j1++
        }
        for (let jj = j; jj <= j1; jj++) for (let q = i; q <= i1; q++) used[jj][q] = true
        out.push([i * C, j * C, (i1 + 1) * C, (j1 + 1) * C, k])
      }
      return out
    }
    const open = (i, j) => CELL[at(i, j)]
    // Полы — сплошные тела от низа до верха клетки.
    for (const [x0, z0, x1, z1, k] of merge((i, j) => open(i, j) ? open(i, j)[0] + '|' + open(i, j)[2] : null)) {
      const [y, mat] = k.split('|')
      b.box(x0, BOT, z0, x1, +y, z1, mat, { kind: 'floor' })
    }
    // Потолки — от низа до верха всего массива; лампы под каждым через ~7 м
    // (в высоких залах — на подвесах ниже свода).
    for (const [x0, z0, x1, z1, k] of merge((i, j) => open(i, j) ? [1, 3, 4, 5].map(n => open(i, j)[n] ?? '').join('|') : null)) {
      const [y, mat, color, ly] = k.split('|')
      b.box(x0, +y, z0, x1, TOP, z1, mat, { kind: 'ceiling' })
      if (ly !== '') b.autoLamps(x0, z0, x1, z1, +ly, 7, color || undefined)
    }
    // Киоски и будки: кирпич до 3 м, сверху крышка — по ней не ходят.
    for (const [x0, z0, x1, z1, k] of merge((i, j) => open(i, j)?.[6] ? at(i, j) : null)) {
      const [y, , , , , , h] = CELL[k]
      b.box(x0, y, z0, x1, y + h - 0.3, z1, 'brickDark', { kind: 'wall' })
      b.box(x0 - 0.1, y + h - 0.3, z0 - 0.1, x1 + 0.1, y + h + 0.3, z1 + 0.1, 'concreteDark', { kind: 'ceiling' })
    }
    // Стены: у станции и залов — плитка, в служебных ходах — бетон.
    const tiled = (i, j) => { for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if ('HkGPK_'.includes(at(i + di, j + dj))) return true; return false }
    for (const [x0, z0, x1, z1, k] of merge((i, j) => at(i, j) === '#' ? (tiled(i, j) ? 'tileMetro' : 'concreteBand') : at(i, j) === 'w' ? 'w' : null)) {
      if (k === 'w') { b.box(x0, BOT, z0, x1, G + 1, z1, 'tileMetro', { kind: 'wall' }); b.box(x0, G + 2.2, z0, x1, TOP, z1, 'tileMetro', { kind: 'wall' }) }
      else b.box(x0, BOT, z0, x1, TOP, z1, k, { kind: 'wall' })
    }

    // Вагон на пути x0..x1 (4 м), от z0 до z1: пол вровень с платформой,
    // по две-три двери с каждой стороны.
    // Двери с двух сторон вразбежку — сквозь вагон поперёк не простреливается.
    const car = (x0, x1, z0, z1, d0, d1) => {
      b.box(x0, 0, z0, x1, P, z1, 'steel', { kind: 'floor' })
      b.wallLine(x0 + 0.2, z0, x0 + 0.2, z1, { y0: P, y1: P + 2.8, t: 0.2, mat: 'metal', gaps: d0 })
      b.wallLine(x1 - 0.2, z0, x1 - 0.2, z1, { y0: P, y1: P + 2.8, t: 0.2, mat: 'metal', gaps: d1 })
      b.wallLine(x0 + 0.3, z0 + 0.1, x1 - 0.3, z0 + 0.1, { y0: P, y1: P + 2.8, t: 0.2, mat: 'metal' })
      b.wallLine(x0 + 0.3, z1 - 0.1, x1 - 0.3, z1 - 0.1, { y0: P, y1: P + 2.8, t: 0.2, mat: 'metal' })
      b.box(x0 + 0.1, P + 2.8, z0, x1 - 0.1, P + 3.1, z1, 'metal', { kind: 'ceiling' })
      for (let z = z0 + 4; z < z1 - 2; z += 6) b.lamp((x0 + x1) / 2, P + 2.8, z, COOL)
    }

    const mx = x => W - x                      // зеркало по X
    // Скамья вдоль Z (низкая, через неё видно и перешагнуть нельзя).
    let X = x => x
    const bench = (x, z, y) => b.box(X(x) - 0.3, y, z - 1.2, X(x) + 0.3, y + 0.45, z + 1.2, 'planks', { kind: 'wall' })
    for (const side of [0, 1]) {
      X = x => side ? mx(x) : x
      const flip = d => side && d === 'e' ? 'w' : side && d === 'w' ? 'e' : d
      // Лестница с лампами над маршем: в начале, середине и конце, на 3 м над ступенями.
      const st = (x, z, dir, w, y0, y1, o, lamps = true) => {
        const [ex, ez] = b.stairs(X(x), z, flip(dir), w, y0, y1, o)
        if (lamps) for (const f of [0.1, 0.5, 0.9]) b.lamp(X(x) + (ex - X(x)) * f, y0 + (y1 - y0) * f + 3, z + (ez - z) * f)
      }
      const team = side ? 'b' : 'a', face = side ? 'w' : 'e'

      // Зал базы (x 2..14, z 24..56): точки появления, касса, ящики.
      for (let i = 0; i < 8; i++) b.spawn(team, X(5 + (i % 2) * 5), [27, 32, 50, 54][i >> 1], G, face)
      // Ряд турникетов поперёк зала (проходы 1.75 м), скамьи у стены, касса — в плане.
      for (let z = 27; z <= 53; z += 2) if (z < 37 || z > 43) b.box(X(12.1), G, z - 0.12, X(12.9), G + 1, z + 0.12, 'steel', { kind: 'metal' })
      bench(3, 30, G); bench(3, 36, G); bench(3, 51, G)
      b.crateStack(X(12.5), 25.2, 2, 1.2, G)

      // Лестницы: из зала в переходный зал, на юг — к служебному коридору,
      // с галереи — в переходный зал и на платформу, с платформы — в тоннель.
      st(23, 40, 'w', 4, P, G)
      st(12, 65, 'n', 4, P, G)
      st(26, 29, 'n', 4, P, G)
      st(36, 25, 'n', 4, P, G, { mat: 'tileMetro' }, false)
      st(40, 70.75, 'n', 4, U, P, { mat: 'tileMetro' })
      st(30.75, 74, 'w', 4, U, P)

      // Вестибюль: западная галерея и колонны, ящики у поворотов.
      b.pillar(X(6), 8, G, G + 3.4, 0.9, 'tileMetro'); b.crateStack(X(18), 5, 2, 1.2, G); b.crate(X(14), 9, 1.2, G)
      b.block(X(39), 9, 'x', 2.4, G); b.crate(X(36), 13, 1.2, G)

      // Переходный зал (x 24..32, z 30..50): колонны и укрытия.
      b.pillar(X(28), 36, P, P + 3.2, 0.9, 'concreteBand'); b.pillar(X(28), 44, P, P + 3.2, 0.9, 'concreteBand')
      b.crate(X(30.5), 40, 1.2, P); b.block(X(25.5), 35, 'z', 2.4, P)

      // Платформа: колонны у края, скамьи, ящики.
      for (const z of [32, 47, 58]) b.pillar(X(41.4), z, P, 9, 0.7, 'tileMetro')
      bench(37, 31, P); bench(39, 55, P); bench(35.4, 34, P); b.crate(X(35.2), 56, 1.2, P)
      // Жёлтая полоса у края платформы и рельсы на путевом ложе.
      b.box(X(41.6), P, 16, X(41.9), P + 0.01, 64, 'yellow', { kind: 'floor' })
      for (const x of [43.2, 44.8]) b.box(X(x - 0.06), 0, 16, X(x + 0.06), 0.15, 64, 'steel', { kind: 'railing' })
      b.barrel(X(35), 46, P); b.crate(X(40.6), 18.5, 1.2, P)

      // Путь x 42..46: два вагона, между ними — открытая яма с лесенками
      // на платформу и на островную платформу.
      const ta = X(side ? 46 : 42), tb = X(side ? 42 : 46)
      const outer = [[3, 4.8, 2.4], [9.1, 10.9, 2.4], [15.2, 17, 2.4]], inner = [[6, 7.8, 2.4], [12.2, 14, 2.4]]
      const [d0, d1] = side ? [inner, outer] : [outer, inner]
      car(ta, tb, 16, 36, d0, d1); car(ta, tb, 44, 64, d0, d1)
      st(44.25, 37.5, 'w', 2, 0, P, {}, false); st(43.75, 42.5, 'e', 2, 0, P, {}, false)

      // Служебные ходы и тоннель: катушки кабеля, бочки, ящики.
      b.crate(X(11), 69, 1.2, P); b.barrel(X(20), 75, P); b.barrel(X(21), 74.2, P)
      b.crateStack(X(36), 73, 2, 1.2, U); b.barrel(X(46), 67.5, U)
    }

    // Арки-перемычки под сводом станции: с галереи не видно дальний торец.
    for (const z of [32, 47]) b.box(34, 4.4, z, 66, 9, z + 1, 'tileMetro', { kind: 'wall' })
    // Островная платформа: колонны и ящики по оси; киоск в середине — в плане.
    for (const z of [24, 30, 50, 56]) b.pillar(50, z, P, 9, 0.8, 'tileMetro')
    b.crate(48, 18, 1.2, P); b.crate(52, 62, 1.2, P)
    // Подвесные лампы у киосков и будок (за перемычками свода темно).
    for (const x of [35, 41, 47, 53, 59, 65]) for (const z of [35, 45]) b.lamp(x, P + 3.6, z, COOL)
    b.box(46, P, 16, 46.3, P + 0.01, 64, 'yellow', { kind: 'floor' }); b.box(53.7, P, 16, 54, P + 0.01, 64, 'yellow', { kind: 'floor' })
    // Галерея: киоск в середине — в плане; кабельный зал: штабель посередине.
    b.crateStack(50, 72, 2, 1.2, U)
    // Лампы, попавшие внутрь перемычек и киосков, — убрать.
    const inside = l => b.data.boxes.some(q => q.mat && l.x > q.min[0] && l.x < q.max[0] && l.y > q.min[1] && l.y < q.max[1] + 0.01 && l.z > q.min[2] && l.z < q.max[2] && q.kind !== 'ceiling')
    b.data.lamps = b.data.lamps.filter(l => !inside(l))
  }
}
