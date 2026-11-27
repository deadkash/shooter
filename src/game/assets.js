// Модели из public/models (собирает blender/build_models.py). Грузятся один
// раз до начала игры; onProgress(0..1) — для полосы загрузки.
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { skinGuns } from './gunskin.js'

const FILES = { enemy: 'models/enemy.glb', guns: 'models/guns.glb' }
// Стволы с руками от первого лица (DJMaesen, CC BY 4.0): на клипы по кадрам
// (анимация в файле одна, 30 к/с). Нет файла — ствол рисуется по-старому.
const FPS_CLIPS = {
  rifle: { fire: [1, 8], reloadEmpty: [8, 98], reload: [98, 154], idle: [200, 222] },
  pistol: { fire: [1, 9], reloadEmpty: [10, 65], reload: [66, 131], idle: [183, 202] },
  smg: { fire: [1, 9], reloadEmpty: [9, 81], reload: [82, 130], idle: [194, 207] },
  shotgun: { fire: [1, 35], reload: [35, 89], reloadEmpty: [35, 128], idle: [132, 157] },
  sawedoff: { fire: [1, 12], reloadEmpty: [15, 106], reload: [107, 194], idle: [224, 248] },
  sniper: { fire: [1, 61], reload: [62, 115], reloadEmpty: [62, 115], idle: [148, 162] },
  knife: { idle: [5, 37], slashA: [42, 61], stab: [62, 81], slashB: [82, 101] },
  revolver: { fire: [1, 14], reload: [15, 224], idle: [273, 293] },
  bullpup: { fire: [1, 7], reloadEmpty: [7, 79], reload: [79, 133], idle: [187, 198] }
}
for (const id in FPS_CLIPS) FILES['fps_' + id] = `models/fps_${id}.glb`

export async function loadAssets(onProgress = () => {}) {
  const loader = new GLTFLoader()
  const done = {}, part = {}
  const report = () => onProgress(Object.values(part).reduce((a, b) => a + b, 0) / Object.keys(FILES).length)
  const out = {}
  await Promise.all(Object.entries(FILES).map(([key, url]) => new Promise((ok, fail) => {
    loader.load(url, g => { part[key] = 1; report(); out[key] = g; done[key] = true; ok() },
      e => { if (e.total) { part[key] = e.loaded / e.total; report() } },
      err => key.startsWith('fps_') ? (part[key] = 1, ok()) : fail(err))   // руки — по желанию
  })))

  // Стволы: по имени, extras (дуло, мушка) — в userData; обшивка — gunskin.js.
  const guns = {}
  skinGuns(out.guns.scene)
  for (const name of ['pistol', 'revolver', 'smg', 'shotgun', 'sawedoff', 'rifle', 'bullpup', 'sniper', 'enemy_rifle']) {
    const node = out.guns.scene.getObjectByName(name)
    guns[name] = {
      object: node,
      muzzle: new THREE.Vector3().fromArray(node.userData.muzzle),
      sight: new THREE.Vector3().fromArray(node.userData.sight)
    }
  }

  // Бег, ходьба и шаги вбок — на месте: горизонтальный сдвиг таза из клипа
  // убираем (движение задаёт ИИ), иначе боец уезжает от своей точки и в конце
  // цикла отскакивает назад. Родитель таза из Blender повёрнут (Z вверх), так
  // что горизонталь — это те оси, что не смотрят вверх в его системе.
  const hips = out.enemy.scene.getObjectByName('mixamorigHips')
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(hips.parent.getWorldQuaternion(new THREE.Quaternion()).invert())
  const ax = [0, 1, 2].filter(k => k !== [0, 1, 2].reduce((a, b) => Math.abs(up.getComponent(b)) > Math.abs(up.getComponent(a)) ? b : a))
  // Шаги вбок с пистолетом скачаны как «Strafe» и его зеркало — какой из них
  // влево, узнаём по тому, куда клип уводит таз (так же, как strafeR).
  const drift = clip => {
    const m = new THREE.AnimationMixer(out.enemy.scene), a = m.clipAction(clip).play()
    const at = t => { m.setTime(t); out.enemy.scene.updateMatrixWorld(true); return hips.getWorldPosition(new THREE.Vector3()) }
    const d = at(clip.duration * 0.9).sub(at(0))
    a.stop(); m.uncacheRoot(out.enemy.scene)
    return d.x
  }
  const anim = Object.fromEntries(out.enemy.animations.map(c => [c.name, c]))
  if (anim.pStrafeA && anim.pStrafeB && anim.strafeR) {
    const right = Math.sign(drift(anim.strafeR)), a = drift(anim.pStrafeA)
    const [r, l] = Math.sign(a) === right ? ['pStrafeA', 'pStrafeB'] : ['pStrafeB', 'pStrafeA']
    anim[r].name = 'pStrafeR'; anim[l].name = 'pStrafeL'
  }
  const clips = {}
  for (const c of out.enemy.animations) {
    if (['walk', 'run', 'strafeL', 'strafeR', 'idle', 'aim', 'fire', 'pIdle', 'pWalk', 'pRun', 'pStrafeL', 'pStrafeR', 'pFire'].includes(c.name)) {
      const t = c.tracks.find(t => t.name.endsWith('Hips.position'))
      if (t) for (let i = 0; i < t.values.length; i += 3) for (const k of ax) t.values[i + k] = t.values[k]
    }
    clips[c.name] = c
  }
  const fps = {}
  for (const [id, cuts] of Object.entries(FPS_CLIPS)) {
    const g = out['fps_' + id]
    if (!g) continue
    const all = new THREE.AnimationClip('all', -1, g.animations.flatMap(a => a.tracks))
    const clips = {}
    for (const [name, [a, b]] of Object.entries(cuts)) clips[name] = THREE.AnimationUtils.subclip(all, name, a - 1, b - 1, 30)
    fps[id] = { scene: g.scene, clips }
  }
  return { enemy: out.enemy.scene, clips, guns, fps }
}
