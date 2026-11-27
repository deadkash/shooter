// Навигация ботов по любым этажам. Карту прощупываем сеткой S м: в каждом
// столбике — все поверхности, на которых можно стоять (верх коробки, над ним
// свободно на рост). Соседние точки связаны, если перепад не больше ступени
// и между ними нет стены и нет дыры. Путь — A*. Без three.js (работает в Node).
// STEP — перепад между соседними точками: сетка шире ступени (0.45 м), и
// соседние точки иногда через ступень (2 × 0.25 м).
const S = 0.5, R = 0.3, STEP = 0.55, HEAD = 1.75

export function buildNav(world, bounds, killY = -8) {
  const x0 = bounds.min[0], z0 = bounds.min[2]
  const nx = Math.ceil((bounds.max[0] - x0) / S), nz = Math.ceil((bounds.max[2] - z0) / S)
  const X = [], Y = [], Z = [], col = new Map()
  const key = (ix, iz) => iz * nx + ix

  for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
    const px = x0 + (ix + 0.5) * S, pz = z0 + (iz + 0.5) * S
    const tops = [], here = []
    for (const b of world.near(px, pz)) {
      if (!b.solid || b.kind === 'fence') continue
      if (px < b.min[0] || px > b.max[0] || pz < b.min[2] || pz > b.max[2]) continue
      here.push(b)
      if (b.kind !== 'ceiling') tops.push(b.max[1])       // по потолку не ходят
    }
    tops.sort((a, c) => a - c)
    const ids = []
    let last = -Infinity
    for (const y of tops) {
      if (y - last < 0.05 || y < killY) continue
      last = y
      if (world.headroom(px, pz, R, y, STEP) < HEAD) continue
      // Точку накрывает коробка (верх стены под потолком) — это не пол.
      if (here.some(b => b.min[1] < y + HEAD && b.min[1] >= y - 0.01 && b.max[1] > y + 0.05)) continue
      ids.push(X.length)
      X.push(px); Y.push(y); Z.push(pz)
    }
    if (ids.length) col.set(key(ix, iz), ids)
  }

  const N = X.length
  const adj = Array.from({ length: N }, () => [])
  const at = (ix, iz) => (ix < 0 || iz < 0 || ix >= nx || iz >= nz) ? null : col.get(key(ix, iz))
  const within = (ids, y) => ids && ids.find(j => Math.abs(Y[j] - y) <= STEP)
  const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]]
  for (const [k, ids] of col) {
    const ix = k % nx, iz = Math.floor(k / nx)
    for (const i of ids) for (const [dx, dz] of DIRS) {
      const other = at(ix + dx, iz + dz)
      if (!other) continue
      for (const j of other) {
        if (Math.abs(Y[j] - Y[i]) > STEP) continue
        // По диагонали — только если оба прямых соседа есть (не срезать угол).
        if (dx && dz && (within(at(ix + dx, iz), Y[i]) == null || within(at(ix, iz + dz), Y[i]) == null)) continue
        const mx = (X[i] + X[j]) / 2, mz = (Z[i] + Z[j]) / 2, my = Math.max(Y[i], Y[j])
        if (world.ground(mx, mz, 0.2, my, STEP) < Math.min(Y[i], Y[j]) - 0.3) continue        // дыра
        if (world.headroom(mx, mz, R * 0.8, my, STEP) < HEAD - 0.1) continue                      // стена
        adj[i].push(j); adj[j].push(i)
      }
    }
  }

  // Связные области: проверка карт и выбор достижимых целей.
  const comp = new Int32Array(N).fill(-1)
  let comps = 0
  for (let s = 0; s < N; s++) {
    if (comp[s] >= 0) continue
    const q = [s]; comp[s] = comps
    while (q.length) { const i = q.pop(); for (const j of adj[i]) if (comp[j] < 0) { comp[j] = comps; q.push(j) } }
    comps++
  }

  // Ближайшая точка сетки к позиции (x, y — ноги, z). Сначала — на своей
  // высоте (±1 м) в радиусе 2 м: иначе у стены или под лестницей ближайшей
  // оказывалась точка этажом выше, и бот бежал на месте к недостижимой цели.
  function nearest(x, y, z) {
    const ix = Math.floor((x - x0) / S), iz = Math.floor((z - z0) / S)
    let best = -1, bd = Infinity, any = -1, ad = Infinity
    for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) {
      for (const j of at(ix + dx, iz + dz) || []) {
        const dy = Y[j] - y, h = (X[j] - x) ** 2 + (Z[j] - z) ** 2
        if (Math.abs(dy) <= 1 && h + dy * dy * 2 < bd) { bd = h + dy * dy * 2; best = j }
        const d = h + (dy > 0.6 ? dy * dy * 9 : dy * dy * 2)
        if (d < ad) { ad = d; any = j }
      }
    }
    return best >= 0 ? best : any
  }

  // A* (взвешенный) с двоичной кучей. Вернёт [[x, y, z], ...] без стартовой точки или null.
  // blocked — необязательно: массив флагов точек, через которые не ходить.
  const g = new Float64Array(N), came = new Int32Array(N), seen = new Int32Array(N)
  // Куча: в ней не больше записей, чем рёбер (по 8 на точку).
  const HI = new Int32Array(N * 8 + 16), HV = new Float64Array(N * 8 + 16)
  let run = 0
  function path(from, to, blocked = null) {
    const s = nearest(from[0], from[1], from[2]), t = nearest(to[0], to[1], to[2])
    if (s < 0 || t < 0 || comp[s] !== comp[t]) return null
    run++
    // Куча — на переиспользуемых типизированных массивах, обмен без
    // временных массивов, расстояния через sqrt (Math.hypot в V8 в разы медленнее):
    // на «Заводе» поиск к подвалу шёл до 30 мс.
    let n = 0
    const push = (i, f) => {
      let c = n++
      while (c > 0) { const p = (c - 1) >> 1; if (HV[p] <= f) break; HI[c] = HI[p]; HV[c] = HV[p]; c = p }
      HI[c] = i; HV[c] = f
    }
    const pop = () => {
      const top = HI[0], li = HI[--n], lv = HV[n]
      let c = 0
      for (;;) {
        const l = c * 2 + 1, r = l + 1
        let m = -1, mv = lv
        if (l < n && HV[l] < mv) { m = l; mv = HV[l] }
        if (r < n && HV[r] < mv) { m = r }
        if (m < 0) break
        HI[c] = HI[m]; HV[c] = HV[m]; c = m
      }
      HI[c] = li; HV[c] = lv
      return top
    }
    const tx = X[t], ty = Y[t], tz = Z[t]
    // Эвристика с запасом 1.3: путь чуть длиннее кратчайшего (на проценты),
    // зато точек перебирается в разы меньше — поиск быстрее.
    const h = i => { const dx = X[i] - tx, dy = Y[i] - ty, dz = Z[i] - tz; return Math.sqrt(dx * dx + dy * dy + dz * dz) * 1.3 }
    seen[s] = run; g[s] = 0; came[s] = -1
    push(s, h(s))
    let found = false
    while (n > 0) {
      const i = pop()
      if (i === t) { found = true; break }
      const xi = X[i], yi = Y[i], zi = Z[i], gi = g[i], A = adj[i]
      for (let k = 0; k < A.length; k++) {
        const j = A[k]
        if (blocked && blocked[j]) continue
        const dx = X[j] - xi, dy = (Y[j] - yi) * 1.5, dz = Z[j] - zi
        const ng = gi + Math.sqrt(dx * dx + dy * dy + dz * dz)
        if (seen[j] === run && ng >= g[j]) continue
        seen[j] = run; g[j] = ng; came[j] = i
        push(j, ng + h(j))
      }
    }
    if (!found) return null
    const out = []
    for (let i = t; i !== s; i = came[i]) out.push([X[i], Y[i], Z[i]])
    return out.reverse()
  }

  // Случайная достижимая точка из той же области, что и (x, y, z).
  function randomFrom(x, y, z, rand = Math.random) {
    const s = nearest(x, y, z)
    if (s < 0) return null
    for (let k = 0; k < 50; k++) {
      const j = Math.floor(rand() * N)
      if (comp[j] === comp[s]) return [X[j], Y[j], Z[j]]
    }
    return null
  }

  // Случайная точка в радиусе r от (x, y, z) — у чужой базы, у укрытия.
  function randomNear(x, y, z, r = 8, rand = Math.random) {
    const s = nearest(x, y, z)
    if (s < 0) return null
    const ix = Math.floor((x - x0) / S), iz = Math.floor((z - z0) / S), cr = Math.ceil(r / S)
    for (let k = 0; k < 30; k++) {
      const ids = at(ix + Math.round((rand() * 2 - 1) * cr), iz + Math.round((rand() * 2 - 1) * cr))
      if (!ids) continue
      const j = ids[Math.floor(rand() * ids.length)]
      if (comp[j] === comp[s]) return [X[j], Y[j], Z[j]]
    }
    return [X[s], Y[s], Z[s]]
  }

  return { count: N, comps, comp, X, Y, Z, nearest, path, randomFrom, randomNear }
}
