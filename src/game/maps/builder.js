// Строитель карт: карта — код, который кладёт коробки. Метры, Y вверх,
// X — восток, Z — юг. Здесь нет three.js: карту можно собрать и проверить в
// Node (tools/check-maps.mjs). Сцену из данных строит level.js.
//
// Данные карты:
//   boxes   — { min, max, mat, solid, kind, uv }   mat: null — невидимая стена
//   barrels — { x, y, z }                          (столкновение — коробка в boxes)
//   lamps   — { x, y, z, color }                   светильник под потолком
//   spawns  — { a: [{ x, y, z, yaw }], b: [...] }  точки появления команд
//   killY   — ниже этой высоты — смерть (упал с крыши)
// Для уровней кампании (campaign/*.js) ещё:
//   start    — { x, y, z, yaw }                     откуда игрок начинает
//   exit     — { min, max }                         зона выхода (точка Б)
//   enemies  — [{ x, y, z, yaw, gun }]              враги на постах
//   pickups  — [{ kind, x, y, z }]                  kind: ammo | health | armor | id ствола
//   checkpoints — [{ min, max, x, y, z, yaw }]       контрольные точки по порядку пути

const DIRS = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }
const YAW = { n: 0, s: Math.PI, e: -Math.PI / 2, w: Math.PI / 2 }

export function makeBuilder() {
  const data = { boxes: [], barrels: [], lamps: [], spawns: { a: [], b: [] }, killY: -8, start: null, exit: null, enemies: [], pickups: [], checkpoints: [] }

  const b = {
    data,
    DIRS,

    // Коробка по двум углам (порядок любой).
    box(x0, y0, z0, x1, y1, z1, mat = 'concrete', o = {}) {
      const box = {
        min: [Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)],
        max: [Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)],
        mat, solid: o.solid ?? true, ray: o.ray ?? true, kind: o.kind || (typeof mat === 'string' ? mat : 'wall'), uv: o.uv
      }
      if (o.vy != null) box.vy = o.vy
      data.boxes.push(box)
      return box
    },
    // Коробка по центру низа и размерам.
    boxAt(x, z, sx, sy, sz, mat, y = 0, o) { return b.box(x - sx / 2, y, z - sz / 2, x + sx / 2, y + sy, z + sz / 2, mat, o) },

    // Земля на всю карту (верх — y).
    ground(x0, z0, x1, z1, mat = 'asphalt', y = 0) { return b.box(x0, y - 1, z0, x1, y, z1, mat, { kind: 'ground' }) },
    // Пол-плита, верх на высоте y.
    floor(x0, z0, x1, z1, y = 0, mat = 'floor', t = 0.3) { return b.box(x0, y - t, z0, x1, y, z1, mat, { kind: 'floor' }) },
    // Потолок, низ на высоте y.
    ceiling(x0, z0, x1, z1, y, mat = 'ceiling', t = 0.3) { return b.box(x0, y, z0, x1, y + t, z1, mat, { kind: 'ceiling' }) },
    // Стена по прямоугольнику основания.
    wall(x0, z0, x1, z1, y0 = 0, y1 = 3.6, mat = 'concreteBand') { return b.box(x0, y0, z0, x1, y1, z1, mat, { kind: 'wall' }) },
    // Невидимые стены по краю карты — чтобы не уйти за неё.
    fence(x0, z0, x1, z1, h = 30) {
      const t = 1
      const o = { kind: 'fence', ray: false }
      b.box(x0 - t, -20, z0 - t, x1 + t, h, z0, null, o); b.box(x0 - t, -20, z1, x1 + t, h, z1 + t, null, o)
      b.box(x0, -20, z0, x0 - t, h, z1, null, o); b.box(x1, -20, z0, x1 + t, h, z1, null, o)
    },

    // Стена по оси X или Z от (ax, az) до (bx, bz) с проёмами. gaps — [начало,
    // конец, высота проёма, низ проёма] в метрах от точки a вдоль стены; без
    // высоты — до верха; с низом — окно (под ним подоконная часть стены).
    wallLine(ax, az, bx, bz, o = {}) {
      const { y0 = 0, y1 = 3.6, t = 0.3, mat = 'concreteBand', gaps = [] } = o
      const alongX = Math.abs(bx - ax) >= Math.abs(bz - az)
      const len = alongX ? Math.abs(bx - ax) : Math.abs(bz - az)
      const sgn = alongX ? Math.sign(bx - ax) || 1 : Math.sign(bz - az) || 1
      const seg = (from, to, ya, yb) => {
        if (to - from < 0.01 || yb - ya < 0.01) return
        if (alongX) b.box(ax + sgn * from, ya, az - t / 2, ax + sgn * to, yb, az + t / 2, mat, { kind: 'wall', vy: y0 })
        else b.box(ax - t / 2, ya, az + sgn * from, ax + t / 2, yb, az + sgn * to, mat, { kind: 'wall', vy: y0 })
      }
      const sorted = [...gaps].sort((p, q) => p[0] - q[0])
      let at = 0
      for (const [g0, g1, gh, gb] of sorted) {
        seg(at, g0, y0, y1)
        if (gh != null && y0 + gh < y1) seg(g0, g1, y0 + gh, y1)
        if (gb) seg(g0, g1, y0, y0 + gb)
        at = g1
      }
      seg(at, len, y0, y1)
    },

    // Комната: пол, четыре стены с дверями, потолок, лампы.
    // doors: { n: [[от, ширина, высота?, низ?]], s, e, w } — от западного/северного
    // угла; с «низом» — окно.
    room(x0, z0, x1, z1, o = {}) {
      const { y = 0, h = 3.6, t = 0.3, wall = 'concreteBand', floor = 'floor', ceil = 'ceiling', doors = {}, ceiling = true, floorSlab = true, lamps = true, lampColor } = o
      if (floorSlab) b.floor(x0, z0, x1, z1, y, floor)
      const d = k => (doors[k] || []).map(([at, w, dh = 2.4, db]) => [at, at + w, dh, db])
      b.wallLine(x0, z0, x1, z0, { y0: y, y1: y + h, t, mat: wall, gaps: d('n') })
      b.wallLine(x0, z1, x1, z1, { y0: y, y1: y + h, t, mat: wall, gaps: d('s') })
      b.wallLine(x0, z0, x0, z1, { y0: y, y1: y + h, t, mat: wall, gaps: d('w') })
      b.wallLine(x1, z0, x1, z1, { y0: y, y1: y + h, t, mat: wall, gaps: d('e') })
      if (ceiling) b.ceiling(x0, z0, x1, z1, y + h, ceil)
      if (ceiling && lamps) b.autoLamps(x0, z0, x1, z1, y + h, 8, lampColor)
    },

    // Лампы сеткой под потолком на высоте y.
    autoLamps(x0, z0, x1, z1, y, step = 8, color) {
      const nx = Math.max(1, Math.round((x1 - x0) / step)), nz = Math.max(1, Math.round((z1 - z0) / step))
      for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++)
        b.lamp(x0 + (i + 0.5) * (x1 - x0) / nx, y, z0 + (k + 0.5) * (z1 - z0) / nz, color)
    },
    lamp(x, y, z, color = '#ffe2b0') { data.lamps.push({ x, y, z, color }) },

    // Лестница: от (x, z) — середина нижней кромки — в сторону dir, ширина w,
    // с высоты y0 до y1. Ступени сплошные до низа (под ними не пройти).
    // Вернёт [x, z] верхней кромки.
    stairs(x, z, dir, w, y0, y1, o = {}) {
      const { mat = 'concrete', rise = 0.25, run = 0.45 } = o
      const n = Math.max(1, Math.ceil((y1 - y0) / rise)), r = (y1 - y0) / n
      const [dx, dz] = DIRS[dir]
      for (let i = 0; i < n; i++) {
        const a = i * run, c = (i + 1) * run, top = y0 + (i + 1) * r
        if (dx) b.box(x + dx * a, y0, z - w / 2, x + dx * c, top, z + w / 2, mat, { kind: 'stairs' })
        else b.box(x - w / 2, y0, z + dz * a, x + w / 2, top, z + dz * c, mat, { kind: 'stairs' })
      }
      return [x + dx * n * run, z + dz * n * run]
    },
    // Длина лестницы по горизонтали для подъёма на h.
    stairsLength(h, rise = 0.25, run = 0.45) { return Math.ceil(h / rise) * run },

    // Перила: тонкая сплошная планка (не упасть, но видно сквозь — низкая).
    railing(x0, z0, x1, z1, y, h = 1.05) {
      const t = 0.06
      if (Math.abs(x1 - x0) >= Math.abs(z1 - z0)) b.box(x0, y, z0 - t, x1, y + h, z0 + t, 'steel', { kind: 'railing' })
      else b.box(x0 - t, y, z0, x0 + t, y + h, z1, 'steel', { kind: 'railing' })
    },

    // ——— укрытия ———
    crate(x, z, s = 1.2, y = 0) { return b.boxAt(x, z, s, s, s, 'crate', y, { kind: 'crate', uv: 'box' }) },
    crateStack(x, z, n = 2, s = 1.2, y = 0) { for (let i = 0; i < n; i++) b.boxAt(x + (i % 2) * 0.08, z - (i % 2) * 0.06, s - (i % 2) * 0.1, s, s - (i % 2) * 0.1, 'crate', y + i * s, { kind: 'crate', uv: 'box' }) },
    barrel(x, z, y = 0) { data.barrels.push({ x, y, z }); return b.box(x - 0.4, y, z - 0.4, x + 0.4, y + 1.05, z + 0.4, null, { kind: 'barrel' }) },
    pillar(x, z, y0 = 0, y1 = 3.6, s = 0.8, mat = 'concreteBand') { return b.box(x - s / 2, y0, z - s / 2, x + s / 2, y1, z + s / 2, mat, { kind: 'pillar' }) },
    // Низкий бетонный блок 1.1 м: dir — 'x' или 'z' (вдоль какой оси длинный).
    block(x, z, dir = 'x', len = 2.4, y = 0) { return dir === 'x' ? b.boxAt(x, z, len, 1.1, 0.6, 'block', y, { kind: 'block', uv: 'box' }) : b.boxAt(x, z, 0.6, 1.1, len, 'block', y, { kind: 'block', uv: 'box' }) },
    sandbags(x, z, dir = 'x', len = 2.4, y = 0) { return dir === 'x' ? b.boxAt(x, z, len, 1.0, 0.7, 'sandbags', y) : b.boxAt(x, z, 0.7, 1.0, len, 'sandbags', y) },
    // Морской контейнер 6×2.6×2.44: dir — ось длины; color — red|blue|green|orange.
    container(x, z, dir = 'x', color = 'red', y = 0) {
      const mat = 'container' + color[0].toUpperCase() + color.slice(1)
      return dir === 'x' ? b.boxAt(x, z, 6, 2.6, 2.44, mat, y, { kind: 'metal' }) : b.boxAt(x, z, 2.44, 2.6, 6, mat, y, { kind: 'metal' })
    },

    // Вода (декорация) на высоте y; упавший в неё — ниже killY.
    water(y) { data.water = y },

    // ——— кампания ———
    // Старт игрока (yaw — как у spawn: число или 'n' | 's' | 'e' | 'w').
    start(x, z, y = 0, yaw = 0) { data.start = { x, y, z, yaw: typeof yaw === 'string' ? YAW[yaw] : yaw } },
    // Зона выхода: прямоугольник на полу высоты y (зона — 3 м вверх).
    exit(x0, z0, x1, z1, y = 0) { data.exit = { min: [Math.min(x0, x1), y, Math.min(z0, z1)], max: [Math.max(x0, x1), y + 3, Math.max(z0, z1)] } },
    // Враг на посту: стоит, пока не увидит или не услышит игрока. gun — id
    // из BOT_GUNS (pistol, revolver, smg, shotgun, sawedoff, rifle, bullpup, sniper).
    enemy(x, z, gun = 'pistol', y = 0, yaw = 0) { data.enemies.push({ x, y, z, gun, yaw: typeof yaw === 'string' ? YAW[yaw] : yaw }) },
    // Предмет на полу: 'ammo' | 'health' | 'armor' | id ствола.
    pickup(kind, x, z, y = 0) { data.pickups.push({ kind, x, y, z }) },
    // Контрольная точка: зона на полу высоты y. Вошёл — после гибели уровень
    // продолжается отсюда (из середины зоны, лицом в yaw). По порядку пути.
    checkpoint(x0, z0, x1, z1, y = 0, yaw = 0) {
      data.checkpoints.push({ min: [Math.min(x0, x1), y, Math.min(z0, z1)], max: [Math.max(x0, x1), y + 3, Math.max(z0, z1)], x: (x0 + x1) / 2, y, z: (z0 + z1) / 2, yaw: typeof yaw === 'string' ? YAW[yaw] : yaw })
    },

    spawn(team, x, z, y = 0, yaw = 0) { data.spawns[team].push({ x, y, z, yaw: typeof yaw === 'string' ? YAW[yaw] : yaw }) },
    // Ряд точек появления: n штук от (x, z) с шагом step вдоль оси.
    spawnRow(team, x, z, n, step, axis = 'x', y = 0, yaw = 0) {
      for (let i = 0; i < n; i++) b.spawn(team, axis === 'x' ? x + i * step : x, axis === 'z' ? z + i * step : z, y, yaw)
    },

    // Коридоры по ASCII-схеме (как первый уровень): клетка cell м, x0/z0 —
    // угол схемы. # стена, . пол, c ящик, C штабель, p колонна, = блок, b бочка,
    // A/B — точка появления команды; S — старт игрока (o.startYaw), X — клетка
    // выхода (кампания). Потолок и лампы — по желанию.
    grid(rows, o = {}) {
      const { x0 = 0, z0 = 0, cell = 3, y = 0, h = 3.6, wall = 'concreteBand', floor = 'floor', ceil = 'ceiling', ceiling = true, lamps = true } = o
      const H = rows.length, W = Math.max(...rows.map(r => r.length))
      const at = (x, z) => (rows[z] && rows[z][x]) || '#'
      const isEdge = (x, z) => { for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (at(x + dx, z + dz) !== '#') return true; return false }
      b.floor(x0, z0, x0 + W * cell, z0 + H * cell, y, floor)
      if (ceiling) b.ceiling(x0, z0, x0 + W * cell, z0 + H * cell, y + h, ceil)
      for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
        const ch = at(x, z), cx = x0 + (x + 0.5) * cell, cz = z0 + (z + 0.5) * cell
        if (ch === '#') {
          let edge = false
          for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (at(x + dx, z + dz) !== '#') edge = true
          if (edge) b.box(x0 + x * cell, y, z0 + z * cell, x0 + (x + 1) * cell, y + h, z0 + (z + 1) * cell, wall, { kind: 'wall' })
          else if (x === 0 || at(x - 1, z) !== '#' || isEdge(x - 1, z)) {
            // Глубь стены не видна — невидимая заливка полосой до конца ряда.
            let x1 = x
            while (at(x1 + 1, z) === '#' && !isEdge(x1 + 1, z) && x1 + 1 < W) x1++
            b.box(x0 + x * cell, y, z0 + z * cell, x0 + (x1 + 1) * cell, y + h, z0 + (z + 1) * cell, null, { kind: 'fill', ray: false })
          }
        }
        else if (ch === 'c') b.crate(cx, cz, 1.2, y)
        else if (ch === 'C') b.crateStack(cx, cz, 2, 1.25, y)
        else if (ch === 'p') b.pillar(cx, cz, y, y + h, 0.9)
        else if (ch === '=') b.block(cx, cz, at(x - 1, z) !== '#' && at(x + 1, z) !== '#' ? 'x' : 'z', 2.6, y)
        else if (ch === 'b') b.barrel(cx, cz, y)
        else if (ch === 'A' || ch === 'B') b.spawn(ch.toLowerCase(), cx, cz, y, 0)
        else if (ch === 'S') b.start(cx, cz, y, o.startYaw ?? 'n')
        else if (ch === 'X') b.exit(cx - cell / 2, cz - cell / 2, cx + cell / 2, cz + cell / 2, y)
      }
      if (ceiling && lamps) for (let z = 1; z < H - 1; z += 3) for (let x = 1; x < W - 1; x += 3)
        if (at(x, z) !== '#' && 'cCp'.indexOf(at(x, z)) < 0) b.lamp(x0 + (x + 0.5) * cell, y + h, z0 + (z + 0.5) * cell)
    }
  }
  return b
}

// Собрать карту: определение { build(b) } → данные.
export function buildMap(def) {
  const b = makeBuilder()
  def.build(b)
  const d = b.data
  if (def.killY != null) d.killY = def.killY
  // Границы — по видимым коробкам.
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]
  for (const box of d.boxes) if (box.kind !== 'fence') for (let a = 0; a < 3; a++) { min[a] = Math.min(min[a], box.min[a]); max[a] = Math.max(max[a], box.max[a]) }
  d.bounds = { min, max }
  return d
}
