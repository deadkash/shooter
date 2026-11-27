// Отделка стен — только для вида: карта из коробок (maps/*.js) остаётся как
// есть, а к открытым граням стен добавляются тонкие накладки. Ни столкновений,
// ни прострелов они не меняют (в мир не попадают).
//   снаружи: цоколь, карниз по верху, пилястры, окна (рама, стекло,
//            подоконник) на толстых высоких стенах, водосточные трубы;
//   внутри:  плинтус, отбойная полоса, кабельный лоток под потолком.
// «Снаружи» — над гранью открытое небо, «внутри» — есть перекрытие.
// Без three.js: на входе коробки карты и мир, на выходе — новые коробки
// { min, max, mat } для отрисовки.

const CELL = 1                     // шаг проверки, открыта ли грань, м
const WALL = { wall: 1, fill: 0 }  // какие коробки отделываем (fill — заливка невидимая)

// Окна под материал стены: рамы белые у кирпича и штукатурки, деревянные — у
// тёплой штукатурки (деревня), у металла — без окон (склады, ангары).
const STYLE = {
  brick: { frame: 'trimLight', windows: true },
  brickDark: { frame: 'trimLight', windows: true },
  plaster: { frame: 'trimLight', windows: true },
  plasterWarm: { frame: 'planks', windows: true, small: true },
  concreteBand: { frame: 'trimLight', windows: true },
  concrete: { frame: 'trimLight', windows: true },
  concreteDark: { frame: 'trimLight', windows: true }
}

export function dressBoxes(boxes, world) {
  const out = []
  const add = (x0, y0, z0, x1, y1, z1, mat) => out.push({ min: [Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)], max: [Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)], mat, kind: 'trim' })
  const inside = (x, y, z, self) => world.near(x, z).some(b => b !== self && b.solid && x > b.min[0] && x < b.max[0] && z > b.min[2] && z < b.max[2] && y > b.min[1] && y < b.max[1])
  // Есть ли перекрытие над точкой (в пределах up м).
  const roofed = (x, y, z, up) => world.near(x, z).some(b => b.solid && b.min[1] > y && b.min[1] < y + up && x > b.min[0] && x < b.max[0] && z > b.min[2] && z < b.max[2])

  for (const w of boxes) {
    if (!w.mat || !(w.kind in WALL) || !w.solid) continue
    const y0 = w.min[1], y1 = w.max[1], h = y1 - y0
    if (h < 2.4) continue
    const style = STYLE[w.mat]
    const topFree = !world.near((w.min[0] + w.max[0]) / 2, (w.min[2] + w.max[2]) / 2).some(b => b !== w && b.solid && b.min[1] >= y1 - 0.01 && b.min[1] < y1 + 0.5 &&
      b.min[0] < w.max[0] && b.max[0] > w.min[0] && b.min[2] < w.max[2] && b.max[2] > w.min[2])
    // Четыре боковые грани: ось нормали a (0 — x, 2 — z), знак s.
    for (const [a, s] of [[0, -1], [0, 1], [2, -1], [2, 1]]) {
      const u = a === 0 ? 2 : 0                      // ось вдоль грани
      const f = s > 0 ? w.max[a] : w.min[a]
      const thick = w.max[a] - w.min[a]
      const len = w.max[u] - w.min[u]
      if (len < 1) continue
      // Открытые отрезки грани: перед ней на 0.3 м пусто на высоте 1.2 и 2.2.
      const n = Math.max(1, Math.round(len / CELL)), step = len / n
      const runs = []
      let start = -1
      for (let i = 0; i <= n; i++) {
        let open = false
        if (i < n) {
          const c = w.min[u] + (i + 0.5) * step, p = [0, 0, 0]
          p[a] = f + s * 0.3; p[u] = c
          open = !inside(p[0], y0 + 1.2, p[2], w) && !inside(p[0], Math.min(y1 - 0.2, y0 + 2.2), p[2], w)
        }
        if (open && start < 0) start = i
        if (!open && start >= 0) { runs.push([w.min[u] + start * step, w.min[u] + i * step]); start = -1 }
      }
      for (const [r0, r1] of runs) {
        const rl = r1 - r0
        if (rl < 0.8) continue
        const mid = [0, 0, 0]; mid[a] = f + s * 0.3; mid[u] = (r0 + r1) / 2
        const indoor = roofed(mid[0], y0 + 1, mid[2], h + 2.5)
        // Накладка на грань: от r0 до r1 вдоль, от ya до yb по высоте, выступ d.
        const strip = (q0, q1, ya, yb, d, mat) => {
          const lo = [0, 0, 0], hi = [0, 0, 0]
          lo[u] = q0; hi[u] = q1; lo[1] = ya; hi[1] = yb
          lo[a] = f; hi[a] = f + s * d
          add(lo[0], lo[1], lo[2], hi[0], hi[1], hi[2], mat)
        }
        if (indoor) {
          strip(r0, r1, y0, y0 + 0.12, 0.015, 'trimDark')                      // плинтус
          strip(r0, r1, y0 + 0.95, y0 + 1.0, 0.012, 'trimDark')                // отбойная полоса
          if (h >= 2.8 && rl >= 3) strip(r0 + 0.2, r1 - 0.2, y1 - 0.42, y1 - 0.32, 0.12, 'steel')   // лоток
          continue
        }
        strip(r0, r1, y0, y0 + 0.4, 0.035, 'trimDark')                        // цоколь
        if (topFree) strip(r0 - 0.04, r1 + 0.04, y1 - 0.24, y1, 0.07, 'trimLight')   // карниз
        // Пилястры через 5–6 м — делят длинную стену.
        const np = Math.floor(rl / 5.5)
        for (let k = 1; k <= np; k++) {
          const c = r0 + k * rl / (np + 1)
          strip(c - 0.22, c + 0.22, y0 + 0.4, y1 - (topFree ? 0.24 : 0), 0.04, w.mat === 'brick' || w.mat === 'brickDark' ? 'brickDark' : 'trimLight')
        }
        // Водосток на краю длинной стены.
        if (topFree && rl >= 6) strip(r1 - 0.45, r1 - 0.33, y0 + 0.3, y1 - 0.1, 0.1, 'steel')
        // Дверь (декор, закрытая) посередине стены здания — через одну стену.
        if (style?.windows && thick >= 0.5 && h >= 3 && rl >= 4 && ((Math.round(r0 * 7 + f * 3) % 2) === 0)) {
          const c = (r0 + r1) / 2 + ((rl > 8) ? rl * 0.2 : 0)
          strip(c - 0.55, c + 0.55, y0, y0 + 2.2, 0.02, style.small ? 'planks' : 'door')
          strip(c - 0.65, c - 0.55, y0, y0 + 2.3, 0.05, style.frame)
          strip(c + 0.55, c + 0.65, y0, y0 + 2.3, 0.05, style.frame)
          strip(c - 0.65, c + 0.65, y0 + 2.2, y0 + 2.3, 0.05, style.frame)
          strip(c + 0.3, c + 0.42, y0 + 1.0, y0 + 1.06, 0.06, 'steel')          // ручка
        }
        // Окна: толстая высокая стена (здание), окна выше роста человека.
        if (style?.windows && thick >= 0.5 && h >= 3.6) {
          const ww = style.small ? 0.7 : 1.0, wh = style.small ? 0.9 : 1.3
          const wy0 = y0 + Math.max(2.1, (h - wh) / 2 + 0.3), wy1 = wy0 + wh
          if (wy1 > y1 - 0.4) continue
          const nw = Math.floor((rl - 0.6) / 2.8)
          for (let k = 0; k < nw; k++) {
            const c = r0 + (k + 0.5) * rl / nw
            strip(c - ww / 2, c + ww / 2, wy0, wy1, 0.012, 'glass')                          // стекло
            strip(c - ww / 2 - 0.06, c - ww / 2, wy0, wy1, 0.05, style.frame)                // рама
            strip(c + ww / 2, c + ww / 2 + 0.06, wy0, wy1, 0.05, style.frame)
            strip(c - ww / 2 - 0.06, c + ww / 2 + 0.06, wy1, wy1 + 0.07, 0.05, style.frame)
            strip(c - 0.025, c + 0.025, wy0, wy1, 0.03, style.frame)                         // импост
            strip(c - ww / 2 - 0.12, c + ww / 2 + 0.12, wy0 - 0.07, wy0, 0.1, 'trimLight')  // подоконник
          }
        }
      }
    }
  }
  return out
}
