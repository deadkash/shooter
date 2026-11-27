// Оружие бойца без графики: магазин и запас каждого ствола, темп, смена,
// перезарядка, разброс. Работает и в браузере, и на сервере. Модель в руках
// (weapons.js) смотрит на это состояние и на события update — сама ничего
// не решает. Куда попала пуля, решает бой (battle.js): здесь только зовём
// ctx.fire(def, spread, i) столько раз, сколько дробин.

// spread — разброс в радианах от бедра, aim — в прицеле, bloom — сколько
// добавляет каждый выстрел (очередь разлетается), recoil — подброс камеры,
// kick — отдача модели (≥0.8 — сильная, ствол бьёт назад), price — цена в
// меню покупки (0 — есть всегда), fov — угол в прицеле (null — без приближения),
// slot — 1 основное, 2 пистолет, 3 нож: в слоте один ствол, купил — заменил.
// scope — оптика: в прицеле вместо модели чёрная рамка. melee — нож: без
// патронов, левая кнопка — взмах dmg, правая — удар stab.
export const WEAPONS = [
  { id: 'pistol', name: 'Пистолет', slot: 2, dmg: 28, pellets: 1, rate: 0.2, auto: false, mag: 12, reload: 1.15, spread: 0.014, aim: 0.003, bloom: 0.012, recoil: 0.022, kick: 0.55, flash: 0.2, range: 90, start: 48, max: 120, price: 0, fov: 60 },
  { id: 'revolver', name: 'Револьвер', slot: 2, dmg: 55, pellets: 1, rate: 0.45, auto: false, mag: 6, reload: 2.0, spread: 0.012, aim: 0.002, bloom: 0.03, recoil: 0.05, kick: 0.8, flash: 0.26, range: 100, start: 24, max: 48, price: 700, fov: 55 },
  { id: 'smg', name: 'ПП', slot: 1, dmg: 15, pellets: 1, rate: 0.07, auto: true, mag: 30, reload: 1.6, spread: 0.03, aim: 0.012, bloom: 0.004, recoil: 0.009, kick: 0.25, flash: 0.18, range: 70, start: 90, max: 210, price: 1250, fov: 55 },
  { id: 'shotgun', name: 'Дробовик', slot: 1, dmg: 14, pellets: 9, rate: 0.85, auto: false, mag: 6, reload: 2.1, spread: 0.075, aim: 0.055, bloom: 0, recoil: 0.075, kick: 1, flash: 0.32, range: 40, start: 12, max: 36, price: 1200, fov: 65 },
  { id: 'sawedoff', name: 'Обрез', slot: 1, dmg: 16, pellets: 10, rate: 0.3, auto: false, mag: 2, reload: 1.8, spread: 0.11, aim: 0.095, bloom: 0, recoil: 0.1, kick: 1, flash: 0.38, range: 25, start: 12, max: 30, price: 900, fov: 68 },
  { id: 'rifle', name: 'Автомат', slot: 1, dmg: 20, pellets: 1, rate: 0.095, auto: true, mag: 30, reload: 1.9, spread: 0.022, aim: 0.006, bloom: 0.006, recoil: 0.014, kick: 0.32, flash: 0.2, range: 120, start: 60, max: 240, price: 2700, fov: 50 },
  { id: 'bullpup', name: 'Буллпап', slot: 1, dmg: 22, pellets: 1, rate: 0.1, auto: true, mag: 30, reload: 2.1, spread: 0.02, aim: 0.003, bloom: 0.005, recoil: 0.012, kick: 0.3, flash: 0.2, range: 140, start: 60, max: 180, price: 3100, fov: 32 },
  { id: 'sniper', name: 'Снайперка', slot: 1, dmg: 170, pellets: 1, rate: 1.5, auto: false, mag: 5, reload: 3.0, spread: 0.1, aim: 0, bloom: 0, recoil: 0.09, kick: 1, flash: 0.34, range: 250, start: 15, max: 30, price: 4750, fov: 14, scope: true },
  { id: 'knife', name: 'Нож', slot: 3, melee: true, dmg: 50, stab: 95, pellets: 1, rate: 0.45, stabRate: 1.0, auto: true, mag: 0, reload: 0, spread: 0, aim: 0, bloom: 0, recoil: 0.006, kick: 0, range: 2, start: 0, max: 0, price: 0, fov: null }
]
export const weaponIndex = id => WEAPONS.findIndex(w => w.id === id)
export const SWITCH = 0.22         // смена ствола, с

// Стволы одного бойца. on(ev, w) — события для модели и звука:
//   'switch' — начал смену, 'reload' — начал перезарядку, 'empty' — щёлк
//   пустым, 'fire' — выстрел, 'swing' — взмах ножом (s.stab — удар).
export function makeGuns(on = null) {
  const emit = (ev, w) => self.on?.(ev, w)
  const slots = WEAPONS.map(def => ({ def, mag: def.mag, reserve: def.start, owned: def.price === 0 }))
  const s = {
    cur: 0, next: -1, cooldown: 0, reloadT: 0, switchT: 0, raise: 1,
    bloom: 0, released: true, aimK: 0, autoReload: 0,
    swingDur: 1, stab: false, swingSide: 1
  }
  const slot = () => slots[s.cur]

  // Клавиши 1–3: основное, пистолет, нож.
  function selectSlot(n) {
    const i = slots.findIndex(w => w.owned && w.def.slot === n)
    if (i >= 0) select(i)
  }
  function select(i) {
    if (i < 0 || i >= slots.length || i === s.cur || s.next >= 0 || !slots[i].owned) return
    s.next = i; s.switchT = SWITCH; s.reloadT = 0
    emit('switch', slot())
  }
  function reload() {
    const w = slot()
    if (w.def.melee || s.reloadT > 0 || s.next >= 0 || w.mag >= w.def.mag || w.reserve <= 0) return
    s.reloadT = w.def.reload
    emit('reload', w)
  }
  // Куплен ствол: полный магазин и запас, сразу в руки. Прежний ствол того
  // же слота выбрасывается.
  function give(id) {
    const i = slots.findIndex(x => x.def.id === id), w = slots[i]
    for (const o of slots) if (o !== w && o.def.slot === w.def.slot) o.owned = false
    w.owned = true; w.mag = w.def.mag; w.reserve = w.def.start
    select(i)
  }
  // Подобрал ствол с земли (кампания): со своими патронами. Если в слоте
  // уже был другой — вернёт его { id, mag, reserve }, движок бросит его на пол.
  function take(id, mag, reserve) {
    const i = slots.findIndex(x => x.def.id === id), w = slots[i]
    const old = slots.find(o => o !== w && o.owned && o.def.slot === w.def.slot)
    const dropped = old && { id: old.def.id, mag: old.mag, reserve: old.reserve }
    if (old) old.owned = false
    w.owned = true; w.mag = Math.min(w.def.mag, mag); w.reserve = Math.min(w.def.max, reserve)
    if (old && s.cur === slots.indexOf(old)) { s.cur = i; s.raise = 0; s.reloadT = 0; emit('swap', w) }
    else select(i)
    return dropped
  }
  // Патроны к своему стволу id (n штук, не больше запаса). Вернёт, сколько взял.
  function addAmmo(id, n) {
    const w = slots.find(x => x.def.id === id)
    if (!w?.owned || w.def.melee) return 0
    const k = Math.max(0, Math.min(n, w.def.max - w.reserve))
    w.reserve += k
    return k
  }
  // Патроны: запас всех своих стволов до полного.
  function refill() { for (const w of slots) if (w.owned) w.reserve = w.def.max }
  // Следующий/предыдущий свой ствол (колесо мыши).
  function cycle(dir) {
    for (let k = 1; k <= slots.length; k++) {
      const i = (s.cur + dir * k + slots.length * 2) % slots.length
      if (slots[i].owned) return select(i)
    }
  }

  // ctx: { trigger, aiming, moveK (0..1 скорость), air, fire(def, spread, i) }
  function update(dt, ctx) {
    const w = slot()
    s.cooldown = Math.max(0, s.cooldown - dt)
    s.bloom = Math.max(0, s.bloom - dt * (ctx.trigger ? 0.04 : 0.12))

    // Смена ствола: опустить старый, поднять новый.
    if (s.next >= 0) {
      s.switchT -= dt
      s.raise = Math.max(0, s.switchT / SWITCH)
      if (s.switchT <= 0) {
        s.cur = s.next; s.next = -1
        s.raise = 0; s.cooldown = 0.25
        emit('drawn', slot())
      }
    } else s.raise = Math.min(1, s.raise + dt / SWITCH)

    // Перезарядка: патроны появляются в конце.
    if (s.reloadT > 0) {
      s.reloadT -= dt
      if (s.reloadT <= 0) {
        const take = Math.min(w.def.mag - w.mag, w.reserve)
        w.mag += take; w.reserve -= take
        s.reloadT = 0
      }
    }

    if (s.autoReload > 0 && (s.autoReload -= dt) <= 0) reload()
    if (!ctx.trigger) s.released = true
    const ready = s.next < 0 && s.reloadT <= 0 && s.cooldown <= 0 && s.raise >= 1
    // Нож: левая — быстрый взмах, правая — сильный удар. Попадание сразу.
    if (w.def.melee) {
      if (ready && (ctx.trigger || ctx.aiming)) {
        const stab = !ctx.trigger
        s.cooldown = s.swingDur = stab ? w.def.stabRate : w.def.rate
        s.stab = stab; s.swingSide = -s.swingSide || 1
        ctx.fire({ ...w.def, dmg: stab ? w.def.stab : w.def.dmg }, 0, 0)
        emit('swing', w)
      }
    } else if (ctx.trigger && ready && (w.def.auto || s.released)) {
      if (w.mag <= 0) {
        if (s.released) emit('empty', w)
        s.released = false
        if (w.reserve > 0) reload()
      } else {
        s.released = false
        w.mag--
        s.cooldown = w.def.rate
        // Разброс: база (бедро или прицел) + очередь + бег + прыжок.
        const spread = w.def.spread + (w.def.aim - w.def.spread) * s.aimK + s.bloom + ctx.moveK * w.def.spread * 1.2 + (ctx.air ? 0.05 : 0)
        for (let i = 0; i < w.def.pellets; i++) ctx.fire(w.def, spread, i)
        s.bloom = Math.min(0.06, s.bloom + w.def.bloom)
        emit('fire', w)
        if (w.mag === 0 && w.reserve > 0) s.autoReload = 0.25
      }
    }
    // Прицеливание: плавно, не во время перезарядки и смены.
    s.aimK += ((ctx.aiming && !w.def.melee && s.reloadT <= 0 && s.next < 0 ? 1 : 0) - s.aimK) * Math.min(1, dt * 12)
  }

  // Текущий разброс (для прицела на экране).
  function spreadNow(moveK, air) {
    const d = slot().def
    return d.spread + (d.aim - d.spread) * s.aimK + s.bloom + moveK * d.spread * 1.2 + (air ? 0.05 : 0)
  }

  const self = {
    on, slots, s, update, select, selectSlot, reload, give, take, addAmmo, refill, cycle, spreadNow,
    get cur() { return s.cur },
    get def() { return slot().def },
    get reloading() { return s.reloadT > 0 },
    get aimK() { return s.aimK },
    // Снимок стволов и патронов (контрольная точка кампании) и возврат к нему.
    save() { return { cur: s.cur, slots: slots.map(w => ({ owned: w.owned, mag: w.mag, reserve: w.reserve })) } },
    load(snap) {
      slots.forEach((w, i) => Object.assign(w, snap.slots[i]))
      Object.assign(s, { cur: snap.cur, next: -1, cooldown: 0, reloadT: 0, raise: 0, bloom: 0, autoReload: 0, aimK: 0 })
    },
    // После смерти — снова только пистолет и нож. loadout — список id для
    // начала уровня кампании (нож есть всегда); в руки — лучший из них.
    reset(loadout = null) {
      slots.forEach(w => { w.mag = w.def.mag; w.reserve = w.def.start; w.owned = loadout ? w.def.melee || loadout.includes(w.def.id) : w.def.price === 0 })
      const first = [1, 2, 3].map(n => slots.findIndex(w => w.owned && w.def.slot === n)).find(i => i >= 0)
      Object.assign(s, { cur: first, next: -1, cooldown: 0, reloadT: 0, raise: 0, bloom: 0, autoReload: 0, aimK: 0 })
    }
  }
  return self
}
