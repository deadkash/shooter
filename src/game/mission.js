// Миссия кампании: пройти от старта до выхода. Враги стоят на постах и не
// возрождаются; игрок погиб — уровень заново. killAll — выход открывается,
// только когда все враги убиты (снайперская миссия). Тот же набор функций,
// что у makeMatch (match.js), — движок зовёт их одинаково.
// Контрольные точки: вошёл в зону — hooks.checkpoint() запоминает состояние;
// после гибели restart() продолжает с неё (движок возвращает снимок).
//
// hooks: { units(), spawnUnit(u, point), checkpoint(cp) }
export function makeMission(data, opts, hooks) {
  const st = { scores: { a: 0, b: 0 }, time: 0, over: false, winner: null, feed: [], failed: false, done: false, kills: 0, cp: -1 }
  const enemies = () => hooks.units().filter(u => u.isBot)

  function spawn(u) {
    u.spawnT = 0
    u.respawnT = 0
    hooks.spawnUnit(u, u.isPlayer ? data.start : u.post)
  }

  function killed(victim, attacker, head, weapon) {
    victim.deaths++
    victim.respawnT = 0                      // не возрождаемся
    victim.killer = attacker
    if (attacker && attacker !== victim && attacker.team !== victim.team) { attacker.kills++; if (attacker.isPlayer) st.kills++ }
    st.feed.push({ id: Math.random(), t: st.time, killer: attacker?.name || '', killerTeam: attacker?.team, victim: victim.name, victimTeam: victim.team, head, weapon })
    if (st.feed.length > 6) st.feed.shift()
    if (victim.isPlayer) { st.failed = true; st.over = true }
  }

  const left = () => enemies().filter(u => u.alive).length
  const exitOpen = () => !opts.killAll || left() === 0
  const inZone = (e, p) => p.x >= e.min[0] && p.x <= e.max[0] && p.z >= e.min[2] && p.z <= e.max[2] && p.y >= e.min[1] - 0.5 && p.y <= e.max[1]

  function update(dt, player) {
    if (st.over) return
    st.time += dt
    for (const u of hooks.units()) if (u.alive) u.spawnT += dt
    if (!player.alive) return
    for (let i = st.cp + 1; i < data.checkpoints.length; i++) if (inZone(data.checkpoints[i], player.pos)) {
      st.cp = i
      hooks.checkpoint(data.checkpoints[i])
    }
    if (exitOpen() && inZone(data.exit, player.pos)) { st.done = true; st.over = true; st.winner = 'a' }
  }

  // После гибели — снова в игре (снимок контрольной точки возвращает движок).
  function restart() { st.failed = false; st.over = false }

  return { st, spawn, restart, killed, update, canBuy: () => false, left, total: () => enemies().length, exitOpen }
}
