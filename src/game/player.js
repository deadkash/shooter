// Игрок: ходьба, бег, присед, прыжок. Встаёт на низкие укрытия (ящик, блок),
// упирается в высокие. Присевший целиком прячется за низким укрытием.
import * as THREE from 'three'

const R = 0.35, STEP = 0.45, GRAVITY = 20, JUMP = 6.6
const EYE = 1.62, CROUCH_EYE = 1.0, HEIGHT = 1.8, CROUCH_HEIGHT = 1.2
const SPEED = { walk: 4.6, run: 7.2, crouch: 2.3 }

export function makePlayer(world) {
  const p = {
    pos: new THREE.Vector3(), vel: new THREE.Vector3(),
    yaw: 0, pitch: 0, crouchK: 0, onGround: true,
    health: 100, alive: true, stepDist: 0, landed: 0,
    get crouch() { return p.crouchK > 0.5 },
    get eyeY() { return p.pos.y + THREE.MathUtils.lerp(EYE, CROUCH_EYE, p.crouchK) },
    get speed() { return Math.hypot(p.vel.x, p.vel.z) }
  }

  // input: { f, b, l, r, run, crouch, jump, aiming }; вернёт пройденное по земле.
  function update(dt, input) {
    p.crouchK += ((input.crouch ? 1 : 0) - p.crouchK) * Math.min(1, dt * 12)
    const fw = (input.f ? 1 : 0) - (input.b ? 1 : 0), st = (input.r ? 1 : 0) - (input.l ? 1 : 0)
    let wx = -Math.sin(p.yaw) * fw + Math.cos(p.yaw) * st
    let wz = -Math.cos(p.yaw) * fw - Math.sin(p.yaw) * st
    const wl = Math.hypot(wx, wz)
    if (wl > 0) { wx /= wl; wz /= wl }
    let speed = input.crouch ? SPEED.crouch : input.run && fw > 0 && !input.aiming ? SPEED.run : SPEED.walk
    if (input.aiming) speed *= 0.65
    // Разгон: на земле резво, в воздухе почти без управления.
    const acc = p.onGround ? 14 : 2
    p.vel.x += (wx * speed - p.vel.x) * Math.min(1, dt * acc)
    p.vel.z += (wz * speed - p.vel.z) * Math.min(1, dt * acc)
    if (input.jump && p.onGround && !input.crouch) { p.vel.y = JUMP; p.onGround = false }
    p.vel.y -= GRAVITY * dt

    const h = THREE.MathUtils.lerp(HEIGHT, CROUCH_HEIGHT, p.crouchK)
    const ox = p.pos.x, oz = p.pos.z
    p.pos.x += p.vel.x * dt
    p.pos.z += p.vel.z * dt
    world.collide(p.pos, R, p.pos.y + STEP, p.pos.y + h)
    // Потолок: низ ближайшей коробки над головой (выше from). В прыжке
    // упираемся в него, а на ступень/ящик не встаём, если там не помещаемся, —
    // иначе можно залезть в низкий потолок или трубу и провалиться сквозь них.
    const ceilAt = (x, z, from) => {
      let c = Infinity
      for (const b of world.near(x, z)) {
        if (!b.solid || b.min[1] < from - 0.05) continue
        const px = Math.max(b.min[0], Math.min(x, b.max[0])), pz = Math.max(b.min[2], Math.min(z, b.max[2]))
        if ((x - px) ** 2 + (z - pz) ** 2 < R * R * 0.8) c = Math.min(c, b.min[1])
      }
      return c
    }
    const oy = p.pos.y
    const ceil = p.vel.y > 0 ? ceilAt(p.pos.x, p.pos.z, oy + h) : Infinity
    p.pos.y += p.vel.y * dt
    if (p.pos.y + h > ceil) { p.pos.y = ceil - h; p.vel.y = 0 }
    let g = world.ground(p.pos.x, p.pos.z, R, Math.max(p.pos.y, oy), STEP)
    if (g > oy + 0.01 && ceilAt(p.pos.x, p.pos.z, oy + h) < g + h) {
      p.pos.x = ox; p.pos.z = oz; p.vel.x = p.vel.z = 0
      g = world.ground(p.pos.x, p.pos.z, R, Math.max(p.pos.y, oy), STEP)
    }
    const wasAir = !p.onGround
    if (p.pos.y <= g) {
      if (wasAir && p.vel.y < -6) p.landed = Math.min(1, -p.vel.y / 14)
      p.pos.y = g; p.vel.y = 0; p.onGround = true
    } else if (p.pos.y > g + 0.05 || p.vel.y > 0) p.onGround = false
    else p.pos.y = g                                          // с низкого — плавно вниз по шагу
    p.landed = Math.max(0, p.landed - dt * 4)
    return p.onGround ? Math.hypot(p.pos.x - ox, p.pos.z - oz) : 0
  }

  return { p, update, R }
}
