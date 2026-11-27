// Твёрдый мир — набор коробок (AABB). На них стоят, в них упираются, их бьют
// пули. Коробки разложены по клеткам сетки CELL м, чтобы искать только соседние.
// Без three.js — работает и в Node (проверка карт).
const CELL = 4

export function makeWorld(bounds) {
  const ox = bounds.min[0] - CELL, oz = bounds.min[2] - CELL
  const w = Math.ceil((bounds.max[0] - ox) / CELL) + 2, h = Math.ceil((bounds.max[2] - oz) / CELL) + 2
  const boxes = []
  const cells = Array.from({ length: w * h }, () => [])
  const cx = x => Math.max(0, Math.min(w - 1, Math.floor((x - ox) / CELL)))
  const cz = z => Math.max(0, Math.min(h - 1, Math.floor((z - oz) / CELL)))

  // solid: false — только для пуль; ray: false — только для тел (невидимая ограда).
  function add(box) {
    const b = { min: box.min, max: box.max, kind: box.kind, solid: box.solid ?? true, ray: box.ray ?? true }
    boxes.push(b)
    for (let z = cz(b.min[2]); z <= cz(b.max[2] - 1e-4); z++) for (let x = cx(b.min[0]); x <= cx(b.max[0] - 1e-4); x++) cells[z * w + x].push(b)
    return b
  }

  // Коробки вокруг точки (3×3 клетки), без повторов.
  let stamp = 0
  function near(x, z) {
    const out = [], X = cx(x), Z = cz(z)
    stamp++
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const i = Z + dz, k = X + dx
      if (i < 0 || k < 0 || i >= h || k >= w) continue
      for (const b of cells[i * w + k]) if (b._s !== stamp) { b._s = stamp; out.push(b) }
    }
    return out
  }

  // Выталкивает круг радиуса r (pos.x, pos.z) из коробок, которые пересекают
  // высоту [low, high]. low — ноги плюс высота шага: на низкое заходим.
  function collide(pos, r, low, high) {
    for (let iter = 0; iter < 3; iter++) {
      let moved = false
      for (const b of near(pos.x, pos.z)) {
        if (!b.solid || b.max[1] <= low || b.min[1] >= high) continue
        const px = Math.max(b.min[0], Math.min(pos.x, b.max[0]))
        const pz = Math.max(b.min[2], Math.min(pos.z, b.max[2]))
        const dx = pos.x - px, dz = pos.z - pz
        const d2 = dx * dx + dz * dz
        if (d2 >= r * r) continue
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2), push = r - d
          pos.x += dx / d * push; pos.z += dz / d * push
        } else {
          // Центр внутри коробки — наружу по кратчайшей стороне.
          const opts = [[b.min[0] - r - pos.x, 0], [b.max[0] + r - pos.x, 0], [0, b.min[2] - r - pos.z], [0, b.max[2] + r - pos.z]]
          opts.sort((a, c) => Math.abs(a[0] + a[1]) - Math.abs(c[0] + c[1]))
          pos.x += opts[0][0]; pos.z += opts[0][1]
        }
        moved = true
      }
      if (!moved) break
    }
  }

  // Высота опоры под кругом: верх коробки не выше ног + шаг. Нет опоры — -∞.
  function ground(x, z, r, feet, step) {
    let g = -Infinity
    for (const b of near(x, z)) {
      if (!b.solid || b.max[1] > feet + step) continue
      const px = Math.max(b.min[0], Math.min(x, b.max[0])), pz = Math.max(b.min[2], Math.min(z, b.max[2]))
      if ((x - px) ** 2 + (z - pz) ** 2 < r * r * 0.5) g = Math.max(g, b.max[1])
    }
    return g
  }

  // Сколько свободно над головой: низ ближайшей коробки над y в точке.
  // Коробки не выше step над y — ступени, на них наступают, они не мешают.
  function headroom(x, z, r, y, step = 0.05) {
    let top = Infinity
    for (const b of near(x, z)) {
      if (!b.solid || b.max[1] <= y + step) continue
      const px = Math.max(b.min[0], Math.min(x, b.max[0])), pz = Math.max(b.min[2], Math.min(z, b.max[2]))
      if ((x - px) ** 2 + (z - pz) ** 2 < r * r) top = Math.min(top, b.min[1])
    }
    return top - y
  }

  // Луч против коробок. dir — единичный. Вернёт ближайшее попадание
  // { t, normal: [x,y,z], box } или null.
  function raycast(o, d, maxT) {
    let best = null
    for (const b of boxes) {
      if (!b.ray) continue
      let tmin = -Infinity, tmax = Infinity, axis = 0, ok = true
      for (let a = 0; a < 3; a++) {
        if (Math.abs(d[a]) < 1e-9) { if (o[a] < b.min[a] || o[a] > b.max[a]) { ok = false; break } continue }
        let t1 = (b.min[a] - o[a]) / d[a], t2 = (b.max[a] - o[a]) / d[a]
        if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt }
        if (t1 > tmin) { tmin = t1; axis = a }
        if (t2 < tmax) tmax = t2
        if (tmin > tmax) { ok = false; break }
      }
      if (!ok || tmax < 0 || tmin < 1e-4 || tmin >= maxT || (best && tmin >= best.t)) continue
      const n = [0, 0, 0]; n[axis] = d[axis] > 0 ? -1 : 1
      best = { t: tmin, normal: n, box: b }
    }
    return best
  }

  // Видно ли b из a (ничего твёрдого между).
  function sees(a, b) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const len = Math.hypot(d[0], d[1], d[2])
    if (len < 1e-3) return true
    return !raycast(a, [d[0] / len, d[1] / len, d[2] / len], len - 0.05)
  }

  return { boxes, add, near, collide, ground, headroom, raycast, sees }
}

// Мир карты из её данных (maps/builder.js → buildMap).
export function buildWorld(data) {
  const world = makeWorld(data.bounds)
  for (const b of data.boxes) world.add(b)
  return world
}
