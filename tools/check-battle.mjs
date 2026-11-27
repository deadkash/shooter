// Бой без браузера — как его будет считать сервер. На каждой карте командного
// боя боты играют 3 минуты (такт 1/30 с): бой не падает, убийства идут у обеих
// команд, такт укладывается в бюджет сервера.
// Запуск: node tools/check-battle.mjs [id карты]
import { makeBattle } from '../src/game/battle.js'
import { MAPS } from '../src/game/maps/index.js'

const TICK = 1 / 30, SECONDS = 180
const only = process.argv.slice(2).find(a => !a.startsWith('--'))
let bad = 0
for (const def of MAPS.filter(m => !only || m.id === only)) {
  const t0 = performance.now()
  const b = makeBattle(def, { teamSize: 7, humans: [], scoreLimit: 1e9, timeLimit: 1e9 })
  const built = performance.now() - t0
  b.start()
  let worst = 0, err = null
  const t1 = performance.now()
  try {
    for (let i = 0; i < SECONDS / TICK; i++) {
      const s = performance.now()
      b.update(TICK)
      worst = Math.max(worst, performance.now() - s)
    }
  } catch (e) { err = e }
  const ms = (performance.now() - t1) / (SECONDS / TICK)
  const { a, b: bb } = b.rules.st.scores
  const ok = !err && a > 0 && bb > 0
  if (!ok) bad++
  console.log(`${ok ? '✓' : '✗'} ${def.id.padEnd(13)} счёт ${String(a).padStart(3)}:${String(bb).padEnd(3)} карта ${built.toFixed(0)} мс, такт ${ms.toFixed(2)} мс (худший ${worst.toFixed(1)})${err ? '  ОШИБКА ' + err.stack.split('\n').slice(0, 3).join(' ') : ''}`)
}
process.exit(bad ? 1 : 0)
