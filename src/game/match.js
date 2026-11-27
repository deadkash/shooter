// Командный бой: две команды, счёт по убийствам, возрождение через RESPAWN с
// на своей базе. Деньги за убийства; покупать можно на своей базе в первые
// BUY_TIME секунд после появления. Матч до scoreLimit убийств или timeLimit.
export const RULES = { respawn: 3, buyTime: 15, buyRadius: 9, startMoney: 800, killReward: 300, maxMoney: 16000 }

// group — заголовок раздела в меню, key — цифра для покупки.
export const SHOP = [
  { id: 'revolver', name: 'Револьвер', price: 700, key: '1', group: 'Пистолеты' },
  { id: 'smg', name: 'ПП', price: 1250, key: '2', group: 'Пистолеты-пулемёты' },
  { id: 'sawedoff', name: 'Обрез', price: 900, key: '3', group: 'Дробовики' },
  { id: 'shotgun', name: 'Дробовик', price: 1200, key: '4' },
  { id: 'rifle', name: 'Автомат', price: 2700, key: '5', group: 'Винтовки' },
  { id: 'bullpup', name: 'Буллпап', price: 3100, key: '6' },
  { id: 'sniper', name: 'Снайперка', price: 4750, key: '7' },
  { id: 'armor', name: 'Бронежилет', price: 650, key: '8', group: 'Снаряжение' },
  { id: 'ammo', name: 'Патроны', price: 200, key: '9' }
]

// hooks: { units(), spawns(team), spawnUnit(u, point), now() }
export function makeMatch(opts, hooks) {
  const st = { scores: { a: 0, b: 0 }, time: 0, over: false, winner: null, feed: [] }

  // Точка, где дальше всего до живых противников (и не занята своим).
  function pickSpawn(team) {
    const points = hooks.spawns(team), units = hooks.units()
    let best = points[0], bs = -Infinity
    for (const p of points) {
      if (units.some(u => u.alive && u.team === team && Math.hypot(u.pos.x - p.x, u.pos.z - p.z) < 1.2)) continue
      let dmin = 80
      for (const u of units) if (u.alive && u.team !== team) dmin = Math.min(dmin, Math.hypot(u.pos.x - p.x, u.pos.y - p.y, u.pos.z - p.z))
      const score = dmin + Math.random() * 6
      if (score > bs) { bs = score; best = p }
    }
    return best
  }

  function spawn(u) {
    const p = pickSpawn(u.team)
    u.spawnPoint = p
    u.spawnT = 0
    u.respawnT = 0
    hooks.spawnUnit(u, p)
  }

  function killed(victim, attacker, head, weapon) {
    victim.deaths++
    victim.respawnT = RULES.respawn
    victim.killer = attacker
    if (attacker && attacker !== victim && attacker.team !== victim.team) {
      st.scores[attacker.team]++
      attacker.kills++
      attacker.money = Math.min(RULES.maxMoney, attacker.money + RULES.killReward)
    }
    st.feed.push({ id: Math.random(), t: st.time, killer: attacker?.name || '', killerTeam: attacker?.team, victim: victim.name, victimTeam: victim.team, head, weapon })
    if (st.feed.length > 6) st.feed.shift()
    if (!st.over && (st.scores.a >= opts.scoreLimit || st.scores.b >= opts.scoreLimit)) finish()
  }

  function finish() {
    st.over = true
    st.winner = st.scores.a === st.scores.b ? null : st.scores.a > st.scores.b ? 'a' : 'b'
  }

  function update(dt) {
    if (st.over) return
    st.time += dt
    for (const u of hooks.units()) {
      if (u.alive) { u.spawnT += dt; continue }
      if (u.respawnT > 0 && (u.respawnT -= dt) <= 0) spawn(u)
    }
    if (st.time >= opts.timeLimit) finish()
  }

  function canBuy(u) {
    return u.alive && u.spawnT < RULES.buyTime && u.spawnPoint && Math.hypot(u.pos.x - u.spawnPoint.x, u.pos.z - u.spawnPoint.z) < RULES.buyRadius
  }

  return { st, spawn, killed, update, canBuy }
}
