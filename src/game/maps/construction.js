// Стройка: пасмурно, под открытым небом. Карта зеркальна по X. Базы — бытовки
// на западе и востоке. Посередине — недостроенный корпус в два этажа: снаружи
// глухие стены с окнами, внутри кольцевой коридор вокруг лестнично-лифтового
// ядра и комнаты по периметру; на второй этаж — лестницы в кольце. Под южной
// частью корпуса — подвал-паркинг (−4 м). Три пути:
//   север — склад: штабели контейнеров, сквозная бытовка-прорабская;
//   центр — двор с контейнерами и корпус (двери с запада, севера и юга);
//   юг   — из базы лестница вниз, коллектор зигзагом в подвал корпуса; над
//          коллектором — южный двор, из него ещё один спуск в коллектор.
// План — сетка 2 м (половина, зеркалится): верх — SURF, низ — UNDER.
const C = 2
const UG = -4                                  // пол коллектора и подвала
const SL = 3.5, UP = 3.8, RF = 7.3             // низ и верх перекрытия, низ кровли
const BOT = UG - 1

// Поверхность: + забор, c контейнеры, k стена бытовки, g бытовка, # стена
// корпуса, w стена с окнами, e наружная дверь, h внутренняя
// дверь (на обоих этажах), F корпус (два этажа), s проём
// лестницы на второй этаж, . земля.
const SURF = [
  '+++++++++++++++++++++++++',
  '+.........kkkkkkkk.....cc',
  '+.........kgggkggk.cc..cc',
  '+..cc.....kgggkggg.cc..cc',
  '+..cc.....gggggggk.cc....',
  '+..cc.....kgggkggk.......',
  '+.........kgggkggk...ccc.',
  '+cccc.....kkgkkkkk...ccc.',
  '+.......c........c..ccc..',
  '+...cc..c........c.......',
  '+...cc...........c.......',
  '+......cccccc.......cc...',
  '+kkggkkk.......#wwww#ee##',
  '+ggggggk.......#FFF#FFFFF',
  '+ggggggk..cc...eFFF#FFFFF',
  '+ggggggk..cc...#FFF###h##',
  '+ggggggk.......#FFF#FFFFF',
  '+ggggggk....c..#FFFhFsFFF',
  '+ggggggk....c..#####Fs###',
  '+ggggggg.......wFFF#Fs###',
  '+ggggggg.......eFFFhFs###',
  '+ggggggk..c....wFFF#FF###',
  '+ggggggk..c...c#FFF#FF###',
  '+ggggggk......c#####FF###',
  '+ggggggkc...cc.#FFF#FFFFF',
  '+ggggggkc...cc.#FFFhFFFF#',
  '+ggggggk.......#FFF##h###',
  '+kkkkkkk.......#FFF#FFFFF',
  '+..............eFFF#FFFFF',
  '+......c.cccccc#wwww#ee##',
  '+.....cc.........c......c',
  '+................c......c',
  '+..cc..............c.kkgk',
  '+..cc..........ccc...kggg',
  '+.......c............kggg',
  '+.......c.........c..gggg',
  '+..cc.............c..kggg',
  '+..cc................kggg',
  '+....cc.....cc.......kkkk',
  '+++++++++++++++++++++++++'
]
// Подземное: [кол0, ряд0, кол1, ряд1, вид] в клетках половины плана.
// t — коллектор/подвал (потолок −0.6), s — шахта лестницы (без перекрытия).
const UNDER = [
  [3, 23, 4, 26, 's'],                         // спуск из базы
  [3, 27, 10, 28, 't'], [9, 29, 10, 32, 't'], [11, 31, 15, 32, 't'], [14, 27, 15, 30, 't'],
  [11, 33, 12, 36, 's'],                       // спуск из южного двора
  [16, 19, 24, 28, 't'],                       // подвал корпуса
  [17, 25, 18, 28, 's']                        // лестница из подвала в корпус
]
const ROWS = SURF.map(r => r + [...r].reverse().join(''))
const W = ROWS[0].length * C, D = ROWS.length * C
const CONT = ['containerRed', 'containerBlue', 'containerGreen', 'containerOrange']

export default {
  id: 'construction',
  name: 'Стройка',
  desc: 'Пасмурно. Двухэтажный недострой с кольцевым коридором и подвалом, склад контейнеров, бытовки и коллектор под южным двором.',
  env: { sky: 'overcast' },
  build(b) {
    b.fence(0, 0, W, D)
    const NX = ROWS[0].length, NZ = ROWS.length
    const under = ROWS.map(() => new Array(NX).fill('.'))
    for (const [c0, r0, c1, r1, k] of UNDER) for (let j = r0; j <= r1; j++) for (let i = c0; i <= c1; i++) { under[j][i] = k; under[j][NX - 1 - i] = k }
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

    // Низ: сплошной грунт до 0; над коллектором — плита −0.6..0, в шахте — только дно.
    const floorMat = ch => 'Fshew#'.includes(ch) ? 'concrete' : ch === 'g' ? 'planks' : 'sand'
    for (const [x0, z0, x1, z1, k] of merge((i, j) => under[j][i] + floorMat(ROWS[j][i]))) {
      const u = k[0], mat = k.slice(1)
      if (u === '.') { b.box(x0, BOT, z0, x1, 0, z1, mat, { kind: 'floor' }); continue }
      b.box(x0, BOT, z0, x1, UG, z1, 'concreteDark', { kind: 'floor' })
      if (u === 't') { b.box(x0, -0.6, z0, x1, 0, z1, mat === 'sand' ? 'concrete' : mat, { kind: 'floor' }); b.autoLamps(x0, z0, x1, z1, -0.6, 7) }
    }
    // Верх: стены, перекрытия, кровли.
    let n = 0
    for (const [x0, z0, x1, z1, s] of merge((i, j) => ROWS[j][i] === '.' ? null : ROWS[j][i])) {
      const box = (y0, y1, mat, kind) => b.box(x0, y0, z0, x1, y1, z1, mat, { kind })
      // Стена высотой h; верхние 0.6 м — крышка: по верху стен не ходят.
      const wall = (h, mat, kind = 'wall') => { box(0, h - 0.6, mat, kind); box(h - 0.6, h, mat, 'ceiling') }
      if (s === '+') wall(3.2, 'metal', 'metal')
      else if (s === 'c') wall(5.2, CONT[n++ % 4], 'metal')
      else if (s === 'k') wall(3.5, 'corrugated', 'metal')
      else if (s === '#') wall(RF + 0.3, 'concrete')
      else if (s === 'w') { box(0, 1, 'concrete', 'wall'); box(2.2, UP + 1, 'concrete', 'wall'); box(UP + 2.2, RF - 0.3, 'concrete', 'wall'); box(RF - 0.3, RF + 0.3, 'concrete', 'ceiling') }
      else if (s === 'e') { box(2.6, RF - 0.3, 'concrete', 'wall'); box(RF - 0.3, RF + 0.3, 'concrete', 'ceiling') }
      else if (s === 'h') { box(2.6, UP, 'concrete', 'wall'); box(UP + 2.6, RF + 0.3, 'concrete', 'ceiling') }
      else if (s === 'g') { box(3.2, 3.5, 'roof', 'ceiling'); b.autoLamps(x0, z0, x1, z1, 3.2, 7) }
      else if (s === 'F' || s === 's') {
        if (s === 'F') { box(SL, UP, 'concrete', 'floor'); b.autoLamps(x0, z0, x1, z1, SL, 7) }
        box(RF, RF + 0.3, 'concrete', 'ceiling'); b.autoLamps(x0, z0, x1, z1, RF, 7)
      }
    }

    // Куча песка: три яруса по 0.4 м — можно зайти наверх.
    const mound = (x, z, w, d) => { for (let i = 0; i < 3; i++) b.boxAt(x, z, w - i * 1.4, 0.4 * (i + 1), d - i * 1.4, 'sand', 0, { kind: 'sand' }) }
    // Пачка жёлтых балок.
    const beams = (x, z, dir) => {
      if (dir === 'x') { b.boxAt(x, z, 6, 0.7, 1.2, 'yellow', 0, { kind: 'metal' }); b.boxAt(x + 0.4, z, 6, 0.3, 0.35, 'yellow', 0.7, { kind: 'metal' }) }
      else { b.boxAt(x, z, 1.2, 0.7, 6, 'yellow', 0, { kind: 'metal' }); b.boxAt(x, z + 0.4, 0.35, 0.3, 6, 'yellow', 0.7, { kind: 'metal' }) }
    }

    const mx = x => W - x                      // зеркало по X
    for (const side of [0, 1]) {
      const X = x => side ? mx(x) : x
      const team = side ? 'b' : 'a', face = side ? 'w' : 'e'
      // База: бытовка 12×28 (x 2..14, z 26..54), точки появления.
      for (let i = 0; i < 8; i++) b.spawn(team, X(4 + (i % 2) * 8), [28, 32, 36, 40][i >> 1], 0, face)
      b.crate(X(12.5), 49); b.crateStack(X(12.5), 52.5, 2)
      // Лестницы: из базы в коллектор, из южного двора в коллектор,
      // из подвала в корпус, в корпусе — на второй этаж.
      b.stairs(X(8), 53.2, 'n', 4, UG, 0)
      b.stairs(X(24), 66.8, 's', 4, UG, 0)
      b.stairs(X(36), 57.2, 'n', 4, UG, 0)
      b.stairs(X(43), 41.2, 'n', 2, 0, UP)

      // Дворы: песок, пачки балок, ящики.
      mound(X(14), 12, 5, 4); mound(X(30), 70, 5, 4)
      beams(X(17), 32, 'z'); beams(X(36), 78.2, 'x')
      b.crateStack(X(26), 17, 2); b.barrel(X(40), 15); b.barrel(X(40.8), 15.8)
      // Корпус: ящики и блоки в комнатах на обоих этажах.
      b.crate(X(34), 28); b.block(X(37), 42, 'z'); b.crate(X(42), 51)
      b.crate(X(34), 31, 1.2, UP); b.block(X(46), 27, 'x', 2.4, UP); b.crateStack(X(41), 50, 2, 1.2, UP)
      // Подвал: колонны и ящики.
      for (const [x, z] of [[42, 42], [42, 50], [47, 46], [47, 54]]) b.pillar(X(x), z, UG, -0.6, 0.7, 'concrete')
      b.crateStack(X(44), 56.5, 2, 1.2, UG); b.block(X(39), 40.5, 'x', 2.4, UG)
    }
    // Башенный кран на штабеле контейнеров у северного забора: мачта и стрела.
    b.boxAt(50, 5, 1.8, 24.8, 1.8, 'yellow', 5.2, { kind: 'metal' })
    b.box(26, 29, 4.3, 74, 30.4, 5.7, 'yellow', { kind: 'ceiling' })
  }
}
