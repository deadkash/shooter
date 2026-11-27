// Материалы карт. Текстуры рисуем на холсте — файлов нет. У каждого материала
// масштаб: scale — сколько метров на один повтор текстуры (UV из мировых
// координат, без растяжения на длинных стенах), 'box' — текстура на всю грань
// (ящики, блоки). tint — один профлист разных цветов (контейнеры).
import * as THREE from 'three'

function canvasTex(size, paint) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  paint(c.getContext('2d'), size)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  return t
}
const rnd = (a, b) => a + Math.random() * (b - a)
function speckle(g, s, n, dark, light, alpha) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(${Math.random() < 0.5 ? dark : light},${Math.random() * alpha})`
    const r = rnd(1, 3)
    g.fillRect(Math.random() * s, Math.random() * s, r, r)
  }
}
function stains(g, s, n, rgb, alpha, rmax) {
  for (let i = 0; i < n; i++) {
    const x = Math.random() * s, y = Math.random() * s, r = rnd(rmax * 0.3, rmax)
    const gr = g.createRadialGradient(x, y, 0, x, y, r)
    gr.addColorStop(0, `rgba(${rgb},${alpha})`); gr.addColorStop(1, `rgba(${rgb},0)`)
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2)
  }
}
function hazard(g, x, y, w, h, step = 24) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip()
  g.fillStyle = '#c9a227'; g.fillRect(x, y, w, h)
  g.fillStyle = '#1a1a1a'
  for (let i = -h; i < w + h; i += step * 2) {
    g.beginPath(); g.moveTo(x + i, y + h); g.lineTo(x + i + step, y + h); g.lineTo(x + i + step + h, y); g.lineTo(x + i + h, y); g.fill()
  }
  g.restore()
}
function drips(g, s, n, alpha = 0.35) {
  for (let i = 0; i < n; i++) {
    const x = Math.random() * s, len = rnd(40, 260)
    const gr = g.createLinearGradient(0, 0, 0, len)
    gr.addColorStop(0, `rgba(30,28,25,${alpha})`); gr.addColorStop(1, 'rgba(30,28,25,0)')
    g.fillStyle = gr; g.fillRect(x, 0, rnd(2, 6), len)
  }
}
// Плитка/кладка рядами: w×h штук на текстуру, со сдвигом через ряд.
function bricks(g, s, cols, rows, joint, color, shift = true) {
  const bw = s / cols, bh = s / rows
  for (let r = 0; r < rows; r++) for (let c = -1; c < cols; c++) {
    const x = c * bw + (shift && r % 2 ? bw / 2 : 0), y = r * bh
    g.fillStyle = color(); g.fillRect(x + joint / 2, y + joint / 2, bw - joint, bh - joint)
  }
}

// ——— рисунки ———
const P = {
  // Бетонная стена с цоколем и полосой (повтор 3.6 м по высоте — полоса внизу стены).
  concreteBand: (g, s) => {
    g.fillStyle = '#6d7073'; g.fillRect(0, 0, s, s)
    stains(g, s, 40, '40,42,44', 0.25, 90); stains(g, s, 20, '150,150,145', 0.15, 70)
    speckle(g, s, 9000, '20,20,20', '200,200,200', 0.2)
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, s * 0.42, s, 3); g.fillRect(s / 2 - 1, 0, 3, s * 0.75)
    g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(0, s * 0.42 + 3, s, 2)
    drips(g, s, 26)
    g.fillStyle = '#3a3d40'; g.fillRect(0, s * 0.75, s, s * 0.25)
    hazard(g, 0, s * 0.75, s, 14)
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, s * 0.75 + 14, s, 3)
    stains(g, s, 12, '15,15,15', 0.3, 60)
  },
  // Бетон без полосы: панели с швами.
  concrete: (g, s) => {
    g.fillStyle = '#74777a'; g.fillRect(0, 0, s, s)
    stains(g, s, 40, '40,42,44', 0.22, 90); stains(g, s, 20, '160,160,155', 0.15, 70)
    speckle(g, s, 9000, '20,20,20', '200,200,200', 0.2)
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, s / 2, s, 3); g.fillRect(s / 2, 0, 3, s); g.fillRect(0, 0, s, 2); g.fillRect(0, 0, 2, s)
    for (const [x, y] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(x * s, y * s, 4, 0, 7); g.fill() }
    drips(g, s, 14, 0.25)
  },
  // Пол: тёмная плитка, потёртости.
  floor: (g, s) => {
    g.fillStyle = '#3c4044'; g.fillRect(0, 0, s, s)
    bricks(g, s, 2, 2, 4, () => `hsl(210, 6%, ${rnd(27, 35)}%)`, false)
    speckle(g, s, 8000, '0,0,0', '160,160,160', 0.18)
    stains(g, s, 18, '0,0,0', 0.25, 80); stains(g, s, 6, '70,55,35', 0.2, 60)
  },
  // Потолок: решётка панелей.
  ceiling: (g, s) => {
    g.fillStyle = '#3c3f42'; g.fillRect(0, 0, s, s)
    g.fillStyle = '#4a4d50'; g.fillRect(6, 6, s - 12, s - 12)
    speckle(g, s, 2500, '0,0,0', '120,120,120', 0.2)
    g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 4; g.strokeRect(3, 3, s - 6, s - 6)
  },
  // Кирпич: рыжий обжиг, светлый раствор, копоть.
  brick: (g, s) => {
    g.fillStyle = '#6f6458'; g.fillRect(0, 0, s, s)
    bricks(g, s, 4, 12, 5, () => `hsl(${rnd(10, 24)}, ${rnd(30, 45)}%, ${Math.random() < 0.08 ? rnd(15, 20) : rnd(26, 36)}%)`)
    speckle(g, s, 7000, '30,15,8', '230,170,130', 0.15)
    stains(g, s, 14, '20,15,10', 0.3, 70)
  },
  // Штукатурка: светлая, с пятнами и сколами.
  plaster: (g, s) => {
    g.fillStyle = '#b9b2a2'; g.fillRect(0, 0, s, s)
    stains(g, s, 30, '120,110,95', 0.2, 80); stains(g, s, 15, '230,225,215', 0.2, 60)
    speckle(g, s, 6000, '90,85,75', '240,235,225', 0.15)
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(140,90,60,0.5)'; const x = rnd(0, s), y = rnd(0, s); g.fillRect(x, y, rnd(6, 20), rnd(4, 12)) }
    drips(g, s, 10, 0.2)
  },
  // Профлист: вертикальные рёбра, светлый — красится в цвет контейнера.
  corrugated: (g, s) => {
    g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, s, s)
    const n = 16, w = s / n
    for (let i = 0; i < n; i++) {
      const gr = g.createLinearGradient(i * w, 0, (i + 1) * w, 0)
      gr.addColorStop(0, '#9a9a9a'); gr.addColorStop(0.3, '#e2e2e2'); gr.addColorStop(0.6, '#b8b8b8'); gr.addColorStop(1, '#8c8c8c')
      g.fillStyle = gr; g.fillRect(i * w, 0, w, s)
    }
    stains(g, s, 25, '90,50,25', 0.35, 50); speckle(g, s, 4000, '40,30,20', '255,255,255', 0.12)
    drips(g, s, 20, 0.3)
  },
  // Доски пола и стен.
  planks: (g, s) => {
    g.fillStyle = '#4a3420'; g.fillRect(0, 0, s, s)
    const n = 8, h = s / n
    for (let i = 0; i < n; i++) {
      g.fillStyle = `hsl(28, ${rnd(30, 42)}%, ${rnd(22, 32)}%)`; g.fillRect(0, i * h + 1, s, h - 2)
      for (let k = 0; k < 50; k++) { g.fillStyle = `rgba(30,15,5,${rnd(0.05, 0.2)})`; g.fillRect(Math.random() * s, i * h + rnd(2, h - 2), rnd(10, 80), 1) }
      g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(rnd(0, s), i * h, 2, h)
    }
    speckle(g, s, 2000, '0,0,0', '200,160,110', 0.1)
  },
  // Асфальт: тёмное зерно, трещины, выцветшая разметка.
  asphalt: (g, s) => {
    g.fillStyle = '#3a3b3c'; g.fillRect(0, 0, s, s)
    speckle(g, s, 20000, '15,15,15', '120,120,115', 0.35)
    stains(g, s, 20, '20,20,20', 0.3, 90); stains(g, s, 10, '90,90,85', 0.15, 70)
    g.strokeStyle = 'rgba(15,15,15,0.6)'; g.lineWidth = 1.5
    for (let i = 0; i < 6; i++) { g.beginPath(); let x = rnd(0, s), y = rnd(0, s); g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += rnd(-30, 30); y += rnd(-30, 30); g.lineTo(x, y) } g.stroke() }
  },
  // Песок / утоптанная земля.
  sand: (g, s) => {
    g.fillStyle = '#b39a72'; g.fillRect(0, 0, s, s)
    stains(g, s, 40, '150,125,90', 0.3, 90); stains(g, s, 30, '200,180,145', 0.25, 70)
    speckle(g, s, 16000, '110,90,60', '230,215,185', 0.3)
  },
  // Черепица / кровля рядами.
  roof: (g, s) => {
    g.fillStyle = '#4a2a20'; g.fillRect(0, 0, s, s)
    bricks(g, s, 6, 8, 3, () => `hsl(${rnd(8, 18)}, ${rnd(35, 50)}%, ${rnd(24, 34)}%)`)
    stains(g, s, 20, '20,20,20', 0.3, 60); speckle(g, s, 3000, '0,0,0', '200,140,110', 0.12)
  },
  // Крупная плитка (офис, станция).
  tile: (g, s) => {
    g.fillStyle = '#7d817f'; g.fillRect(0, 0, s, s)
    bricks(g, s, 4, 4, 3, () => `hsl(160, 4%, ${rnd(62, 70)}%)`, false)
    speckle(g, s, 4000, '40,40,40', '255,255,255', 0.1); stains(g, s, 10, '40,40,35', 0.18, 70)
  },
  // Стальная решётка-настил (мостки).
  grating: (g, s) => {
    g.fillStyle = '#1d1f21'; g.fillRect(0, 0, s, s)
    const n = 16, w = s / n
    g.fillStyle = '#55595d'
    for (let i = 0; i < n; i++) { g.fillRect(i * w, 0, 3, s); g.fillRect(0, i * w, s, 3) }
    stains(g, s, 15, '110,60,25', 0.35, 40)
  },
  // Ящик: доски, рама и крест.
  crate: (g, s) => {
    g.fillStyle = '#7a5a34'; g.fillRect(0, 0, s, s)
    for (let i = 0; i < 6; i++) {
      g.fillStyle = `hsl(30, ${rnd(30, 45)}%, ${rnd(28, 38)}%)`; g.fillRect(0, i * s / 6 + 1, s, s / 6 - 2)
      for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(40,20,5,${rnd(0.05, 0.2)})`; g.fillRect(Math.random() * s, i * s / 6 + rnd(2, s / 6 - 2), rnd(10, 60), 1) }
    }
    g.fillStyle = '#5a3e20'
    const f = 26
    g.fillRect(0, 0, s, f); g.fillRect(0, s - f, s, f); g.fillRect(0, 0, f, s); g.fillRect(s - f, 0, f, s)
    g.save(); g.translate(s / 2, s / 2); g.rotate(Math.PI / 4); g.fillRect(-s * 0.7, -f / 2, s * 1.4, f); g.restore()
    g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 2; g.strokeRect(f, f, s - 2 * f, s - 2 * f)
    speckle(g, s, 1500, '0,0,0', '200,170,120', 0.12)
  },
  // Бетонный блок с жёлто-чёрными полосами.
  block: (g, s) => {
    g.fillStyle = '#8c8c86'; g.fillRect(0, 0, s, s)
    speckle(g, s, 5000, '30,30,30', '220,220,210', 0.25); stains(g, s, 10, '40,40,40', 0.25, 50)
    hazard(g, 0, s * 0.15, s, s * 0.2, 20)
  },
  // Мешки с песком: ряды «подушек».
  sandbags: (g, s) => {
    g.fillStyle = '#5d553f'; g.fillRect(0, 0, s, s)
    const rows = 4, cols = 3
    for (let r = 0; r < rows; r++) for (let c = -1; c < cols; c++) {
      const w = s / cols, h = s / rows, x = c * w + (r % 2 ? w / 2 : 0), y = r * h
      const gr = g.createRadialGradient(x + w / 2, y + h / 2, 2, x + w / 2, y + h / 2, w * 0.6)
      gr.addColorStop(0, `hsl(45, 22%, ${rnd(42, 50)}%)`); gr.addColorStop(1, 'hsl(45, 20%, 22%)')
      g.fillStyle = gr; g.beginPath(); g.ellipse(x + w / 2, y + h / 2, w / 2 - 2, h / 2 - 2, 0, 0, 7); g.fill()
    }
    speckle(g, s, 3000, '30,25,15', '200,190,150', 0.15)
  },
  // Тёмный металл без рисунка (перила, балки, трубы).
  steel: (g, s) => {
    g.fillStyle = '#3a3d41'; g.fillRect(0, 0, s, s)
    speckle(g, s, 3000, '10,10,10', '150,150,150', 0.15); stains(g, s, 12, '110,60,25', 0.3, 30)
  },
  // Окраска жёлтым (балки стройки, отбойники).
  yellow: (g, s) => {
    g.fillStyle = '#b8901f'; g.fillRect(0, 0, s, s)
    speckle(g, s, 4000, '40,30,10', '240,220,140', 0.2); stains(g, s, 12, '60,40,20', 0.3, 40)
  }
}

// key → { paint, scale (м) | 'box', tint, rough, metal }
export const MATERIALS = {
  concreteBand: { paint: 'concreteBand', scale: 3.6 },
  concrete: { paint: 'concrete', scale: 3 },
  concreteDark: { paint: 'concrete', scale: 3, tint: '#8d8f93' },
  floor: { paint: 'floor', scale: 2 },
  ceiling: { paint: 'ceiling', scale: 1.5 },
  brick: { paint: 'brick', scale: 2 },
  brickDark: { paint: 'brick', scale: 2, tint: '#9a8f8a' },
  plaster: { paint: 'plaster', scale: 3 },
  plasterWarm: { paint: 'plaster', scale: 3, tint: '#e8c9a0' },
  metal: { paint: 'corrugated', scale: 2.4, tint: '#9aa0a6', metal: 0.5, rough: 0.55 },
  containerRed: { paint: 'corrugated', scale: 2.4, tint: '#9b3428', metal: 0.4, rough: 0.6 },
  containerBlue: { paint: 'corrugated', scale: 2.4, tint: '#2e5a8a', metal: 0.4, rough: 0.6 },
  containerGreen: { paint: 'corrugated', scale: 2.4, tint: '#3d6b3a', metal: 0.4, rough: 0.6 },
  containerOrange: { paint: 'corrugated', scale: 2.4, tint: '#c0702a', metal: 0.4, rough: 0.6 },
  planks: { paint: 'planks', scale: 2 },
  asphalt: { paint: 'asphalt', scale: 5 },
  sand: { paint: 'sand', scale: 5 },
  roof: { paint: 'roof', scale: 2 },
  tile: { paint: 'tile', scale: 2 },
  grating: { paint: 'grating', scale: 1, metal: 0.6, rough: 0.5 },
  crate: { paint: 'crate', scale: 'box' },
  block: { paint: 'block', scale: 'box' },
  sandbags: { paint: 'sandbags', scale: 1.2 },
  steel: { paint: 'steel', scale: 1, metal: 0.7, rough: 0.45 },
  yellow: { paint: 'yellow', scale: 1, metal: 0.3, rough: 0.6 },
  // Отделка (dress.js): карнизы и рамы, цоколь и плинтус, стекло окон.
  trimLight: { paint: 'plaster', scale: 3, tint: '#d9d5cc' },
  trimDark: { paint: 'concrete', scale: 3, tint: '#5d5b57' },
  glass: { paint: 'steel', scale: 1, tint: '#3c4c5a', metal: 0.8, rough: 0.12 },
  door: { paint: 'planks', scale: 1.2, tint: '#6b4a32' },
  tileMetro: { paint: 'tile', scale: 2, tint: '#9fb0a2' },      // кафель метро — приглушённый зеленоватый
  // Оттенки фасадов: соседние здания одного материала — разного цвета (level.js).
  brickRed: { paint: 'brick', scale: 2, tint: '#c98f7c' },
  brickPale: { paint: 'brick', scale: 2, tint: '#e0c8b0' },
  plasterSand: { paint: 'plaster', scale: 3, tint: '#d9b98c' },
  plasterOchre: { paint: 'plaster', scale: 3, tint: '#cfa574' },
  plasterGrey: { paint: 'plaster', scale: 3, tint: '#b9bab6' },
  plasterBlue: { paint: 'plaster', scale: 3, tint: '#a9b8c2' }
}

const cache = {}
// Материал three.js по ключу (один на ключ на всю игру).
export function material(key) {
  if (cache[key]) return cache[key]
  const def = MATERIALS[key] || MATERIALS.concrete
  const texKey = def.paint + (def.scale === 'box' ? '' : '')
  cache['tex:' + texKey] ??= canvasTex(def.scale === 'box' ? 256 : 512, P[def.paint])
  return (cache[key] = new THREE.MeshStandardMaterial({
    map: cache['tex:' + texKey], color: def.tint || '#ffffff',
    roughness: def.rough ?? 0.9, metalness: def.metal ?? 0.05
  }))
}

// Бочка: крашеный металл, обручи, ржавчина.
export function barrelMaterial() {
  cache.barrel ??= new THREE.MeshStandardMaterial({
    map: canvasTex(256, (g, s) => {
      g.fillStyle = '#2f4f6e'; g.fillRect(0, 0, s, s)
      stains(g, s, 20, '110,60,25', 0.4, 30); speckle(g, s, 3000, '0,0,0', '150,180,200', 0.15)
      for (const y of [0.12, 0.5, 0.88]) { g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(0, s * y - 5, s, 10); g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(0, s * y - 5, s, 2) }
    }), roughness: 0.55, metalness: 0.5
  })
  return cache.barrel
}
