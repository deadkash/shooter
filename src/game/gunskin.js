// Обшивка стволов из пака: вместо однотонной заливки — оружейный металл,
// полимер и дерево с зерном, микрорельефом и царапинами. Развёрток у моделей
// нет, поэтому шум считается в координатах самой модели (метры, дуло к −Z):
// узор одинаков у всех копий и не плывёт, когда ствол двигается.
import * as THREE from 'three'

// Название материала в паке → какой это материал на самом деле.
// metal — металличность, rough — шероховатость, kind — какой узор.
const SKINS = {
  Main: { color: '#2b2d31', metal: 0.65, rough: 0.42, kind: 'steel' },
  MainDark: { color: '#1b1c1f', metal: 0.55, rough: 0.5, kind: 'steel' },
  MainLight: { color: '#3c3f44', metal: 0.7, rough: 0.38, kind: 'steel' },
  Metal: { color: '#47494d', metal: 0.9, rough: 0.32, kind: 'steel' },
  DarkMetal: { color: '#25262a', metal: 0.85, rough: 0.42, kind: 'steel' },
  LightMetal: { color: '#6b6e73', metal: 0.92, rough: 0.28, kind: 'steel' },
  Black: { color: '#151516', metal: 0.05, rough: 0.72, kind: 'poly' },
  Black2: { color: '#0e0e0f', metal: 0.05, rough: 0.78, kind: 'poly' },
  Wood: { color: '#55321c', metal: 0, rough: 0.5, kind: 'wood' },
  DarkWood: { color: '#3a2213', metal: 0, rough: 0.55, kind: 'wood' },
  Grey: { color: '#3a3c40', metal: 0.1, rough: 0.65, kind: 'poly' },
  Green: { color: '#3a4230', metal: 0.05, rough: 0.7, kind: 'poly' },
  Glass: { color: '#0b1216', metal: 0.3, rough: 0.08, kind: 'poly' }
}
const KIND = { steel: 0, poly: 1, wood: 2 }

const NOISE = /* glsl */`
varying vec3 vObjPos;
varying vec3 vBary;
varying vec3 vHard;
float gsHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float gsNoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(gsHash(i), gsHash(i + vec3(1,0,0)), f.x), mix(gsHash(i + vec3(0,1,0)), gsHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(gsHash(i + vec3(0,0,1)), gsHash(i + vec3(1,0,1)), f.x), mix(gsHash(i + vec3(0,1,1)), gsHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float gsFbm(vec3 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * gsNoise(p); p *= 2.03; a *= 0.5; } return v; }
// Рельеф по высоте h (как у карты рельефа three, только без текстуры).
vec3 gsPerturb(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDir) {
  vec3 sx = normalize(dFdx(surf_pos)), sy = normalize(dFdy(surf_pos));
  vec3 r1 = cross(sy, surf_norm), r2 = cross(surf_norm, sx);
  float det = dot(sx, r1) * faceDir;
  vec3 grad = sign(det) * (dHdxy.x * r1 + dHdxy.y * r2);
  return normalize(abs(det) * surf_norm - grad);
}
// Узор: цвет (множитель), шероховатость (сдвиг), высота рельефа.
void gsPattern(int kind, vec3 p, out float tint, out float rough, out float height) {
  if (kind == 2) {
    // Дерево: волокна вдоль ствола (ось Z), годовые полосы поперёк.
    float warp = gsFbm(p * vec3(30.0, 30.0, 3.0)) * 6.0;
    float rings = pow(sin((p.y * 260.0 + p.x * 120.0 + p.z * 8.0) + warp * 4.0) * 0.5 + 0.5, 2.0);
    float fibre = gsNoise(p * vec3(500.0, 500.0, 10.0));
    tint = mix(1.15, 0.55, rings) * mix(0.85, 1.08, fibre) * mix(0.8, 1.1, gsFbm(p * 12.0));
    rough = (1.0 - rings) * 0.15;
    height = rings * 0.4 + fibre * 0.6;
  } else if (kind == 1) {
    // Полимер: мелкая шагрень.
    float g = gsNoise(p * 900.0);
    tint = mix(0.85, 1.08, gsFbm(p * 30.0));
    rough = g * 0.12;
    height = g;
  } else {
    // Металл: пятна воронения, мелкое зерно, блестящие царапины вдоль ствола.
    float blot = gsFbm(p * 25.0);
    float grain = gsNoise(p * 1400.0);
    float scratch = smoothstep(0.78, 0.86, gsNoise(p * vec3(700.0, 700.0, 6.0))) * smoothstep(0.45, 0.7, gsFbm(p * 9.0));
    tint = mix(0.78, 1.12, blot) + scratch * 0.9;
    rough = (grain - 0.5) * 0.12 + (blot - 0.5) * 0.25 - scratch * 0.3;
    height = grain * 0.4 + scratch;
  }
}
`

function skin(m) {
  const name = m.name.replace(/\.\d+$/, '')
  const def = SKINS[name] || SKINS.Main
  m.color.set(def.color)
  m.metalness = def.metal
  m.roughness = def.rough
  m.opacity = 1                       // в паке альфа цвета — ноль: меш иначе не рисуется
  m.flatShading = false
  const kind = KIND[def.kind]
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObjPos;\nattribute vec3 gsBary;\nattribute vec3 gsHard;\nvarying vec3 vBary;\nvarying vec3 vHard;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObjPos = position; vBary = gsBary; vHard = gsHard;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + NOISE + `\nfloat gsTint, gsRough, gsHeight;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        gsPattern(${kind}, vObjPos, gsTint, gsRough, gsHeight);
        // Острые рёбра (найдены при загрузке, см. hardEdges): тонкая светлая
        // потёртость в 1–2 пикселя — на металле ярче, на дереве и пластике слабее.
        vec3 gsE = (1.0 - smoothstep(vec3(0.0), fwidth(vBary) * 1.6, vBary)) * vHard;
        float gsEdge = max(max(gsE.x, gsE.y), gsE.z);
        diffuseColor.rgb = mix(diffuseColor.rgb, ${kind === 0 ? 'vec3(0.34, 0.35, 0.37), gsEdge * 0.8' : kind === 2 ? 'vec3(0.32, 0.2, 0.11), gsEdge * 0.55' : 'vec3(0.12), gsEdge * 0.5'});
        diffuseColor.rgb *= gsTint;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + gsRough - gsEdge * ${kind === 0 ? '0.3' : '0.1'}, 0.08, 1.0);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float gsH = gsHeight * ${kind === 2 ? '0.0035' : kind === 1 ? '0.0012' : '0.0018'};
        normal = gsPerturb(-vViewPosition, normal, vec2(dFdx(gsH), dFdy(gsH)) * 60.0, faceDirection);`)
  }
  m.customProgramCacheKey = () => 'gunskin' + kind
  m.needsUpdate = true
}

// Острые рёбра: ребро треугольника острое, если соседа по нему нет или сосед
// повёрнут больше чем на 25°. Каждой вершине — барицентрика (1,0,0)/(0,1,0)/
// (0,0,1) и флаги «острое ли ребро напротив неё» — по ним шейдер рисует край.
function hardEdges(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone()
  const pos = g.attributes.position, tris = pos.count / 3
  const key = i => `${Math.round(pos.getX(i) * 1e4)},${Math.round(pos.getY(i) * 1e4)},${Math.round(pos.getZ(i) * 1e4)}`
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3()
  const normals = [], edges = new Map()
  const edgeKey = (i, j) => { const p = key(i), q = key(j); return p < q ? p + '|' + q : q + '|' + p }
  for (let t = 0; t < tris; t++) {
    a.fromBufferAttribute(pos, t * 3); b.fromBufferAttribute(pos, t * 3 + 1); c.fromBufferAttribute(pos, t * 3 + 2)
    normals.push(new THREE.Triangle(a, b, c).getNormal(new THREE.Vector3()))
    for (let k = 0; k < 3; k++) {
      const ek = edgeKey(t * 3 + (k + 1) % 3, t * 3 + (k + 2) % 3)
      if (!edges.has(ek)) edges.set(ek, [])
      edges.get(ek).push(t)
    }
  }
  const bary = new Float32Array(pos.count * 3), hard = new Float32Array(pos.count * 3)
  const cos = Math.cos(THREE.MathUtils.degToRad(25))
  for (let t = 0; t < tris; t++) {
    const flags = [0, 1, 2].map(k => {
      const users = edges.get(edgeKey(t * 3 + (k + 1) % 3, t * 3 + (k + 2) % 3))
      return users.length < 2 || users.some(u => u !== t && normals[u].dot(normals[t]) < cos) ? 1 : 0
    })
    for (let k = 0; k < 3; k++) {
      bary[(t * 3 + k) * 3 + k] = 1
      hard.set(flags, (t * 3 + k) * 3)
    }
  }
  g.setAttribute('gsBary', new THREE.BufferAttribute(bary, 3))
  g.setAttribute('gsHard', new THREE.BufferAttribute(hard, 3))
  return g
}

// Обшить все стволы сцены guns.glb (материалы общие у игрока и врагов).
export function skinGuns(root) {
  const done = new Set()
  root.traverse(o => {
    if (!o.isMesh) return
    o.geometry = hardEdges(o.geometry)
    for (const m of [o.material].flat()) if (!done.has(m)) { done.add(m); skin(m) }
  })
}
