// Небо открытых карт: градиент от горизонта к зениту, солнце, облака, ночью
// звёзды. Плюс пресеты освещения: день, закат, пасмурно, ночь.
import * as THREE from 'three'

export const SKIES = {
  day: { zenith: '#3f7fc0', horizon: '#cfe2e6', sun: [0.45, 0.8, 0.35], sunColor: '#fff2dc', sunI: 2.6, hemi: ['#bcd4f0', '#6b5a48', 0.9], fog: ['#b9cde0', 70, 260], clouds: 0.5, stars: 0, exposure: 1.0 },
  sunset: { zenith: '#2b3f70', horizon: '#f2a565', sun: [0.85, 0.16, 0.35], sunColor: '#ffb070', sunI: 2.3, hemi: ['#ffc8a0', '#40302a', 0.65], fog: ['#d9a07a', 50, 200], clouds: 0.45, stars: 0, exposure: 1.05 },
  overcast: { zenith: '#7d8894', horizon: '#b9c0c6', sun: [0.3, 0.9, 0.25], sunColor: '#e6eaf0', sunI: 1.1, hemi: ['#c8d0d8', '#55524c', 1.2], fog: ['#a9b1b9', 35, 160], clouds: 0.85, stars: 0, exposure: 1.05 },
  night: { zenith: '#04060c', horizon: '#18203a', sun: [-0.4, 0.6, 0.3], sunColor: '#9fb4ff', sunI: 0.55, hemi: ['#3a4a70', '#121212', 0.4], fog: ['#0a0f1e', 20, 100], clouds: 0.25, stars: 1, exposure: 1.2 }
}

export function makeSky(preset) {
  const p = SKIES[preset]
  const sunDir = new THREE.Vector3(...p.sun).normalize()
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uZenith: { value: new THREE.Color(p.zenith) }, uHorizon: { value: new THREE.Color(p.horizon) },
      uSun: { value: sunDir }, uSunColor: { value: new THREE.Color(p.sunColor) },
      uClouds: { value: p.clouds }, uStars: { value: p.stars }
    },
    vertexShader: `varying vec3 vDir; void main() { vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `
      uniform vec3 uZenith, uHorizon, uSun, uSunColor; uniform float uClouds, uStars; varying vec3 vDir;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y); }
      float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.1; a *= 0.5; } return v; }
      void main() {
        vec3 d = normalize(vDir);
        float h = max(d.y, 0.0);
        vec3 col = mix(uHorizon, uZenith, pow(h, 0.5));
        col = mix(col, uHorizon * 0.55, smoothstep(0.0, -0.25, d.y));          // ниже горизонта — темнее
        float s = max(dot(d, uSun), 0.0);
        col += uSunColor * (pow(s, 800.0) * 5.0 + pow(s, 10.0) * 0.3);
        vec2 uv = d.xz / (d.y + 0.15);
        float c = fbm(uv * 1.2);
        float cl = smoothstep(1.0 - uClouds, 1.15 - uClouds * 0.5, c) * smoothstep(0.0, 0.25, d.y);
        vec3 cloud = mix(uHorizon, vec3(1.0), 0.5) * (0.75 + 0.35 * s);
        col = mix(col, cloud, cl * 0.85);
        float st = step(0.9975, hash(floor(d.xz / (d.y + 0.3) * 300.0))) * uStars * smoothstep(0.05, 0.3, d.y) * (1.0 - cl);
        col += vec3(st);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), mat)
  mesh.frustumCulled = false
  mesh.renderOrder = -1
  return { mesh, preset: p, sunDir }
}
