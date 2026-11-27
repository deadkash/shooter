<script setup>
// Экран: холст игры и HUD поверх. Игра живёт в engine.js, сюда — только
// то, что она пишет в hud, выбор карты и клик для захвата мыши.
import { ref, computed, watch, onMounted, onBeforeUnmount, markRaw } from 'vue'
import { hud } from './store.js'
import { createGame } from './game/engine.js'
import { MAPS } from './game/maps/index.js'
import { SHOP } from './game/match.js'
import { LEVELS } from './game/campaign/index.js'

const stage = ref(null)
let game = null
let gone = false
onMounted(async () => {
  const g = await createGame(stage.value, hud)
  if (gone) g.dispose(); else game = markRaw(g)
})
onBeforeUnmount(() => { gone = true; game?.dispose() })
const ready = computed(() => hud.loading >= 1)

// Меню: карта и размер команд (запоминаем у себя в браузере).
const remembered = (() => { try { return JSON.parse(localStorage.getItem('shooter.menu') || '{}') } catch { return {} } })()
const pick = ref(MAPS.some(m => m.id === remembered.map) ? remembered.map : MAPS[0].id)
const size = ref(remembered.size || 5)
const sizes = [3, 5, 7]
function play(mapId = pick.value) {
  if (!ready.value) return
  pick.value = mapId
  try { localStorage.setItem('shooter.menu', JSON.stringify({ top: 'solo', map: mapId, size: size.value, mode: 'tdm', level: pickLevel.value })) } catch { /* приватный режим */ }
  game.start(mapId, { teamSize: size.value, scoreLimit: size.value * 8 })
  game.lock()
}
const resume = () => game?.lock()

// Меню: одиночная игра (кампания или бой с ботами) или сетевая.
const top = ref(remembered.top === 'online' ? 'online' : 'solo')
watch(top, v => { try { localStorage.setItem('shooter.menu', JSON.stringify({ ...JSON.parse(localStorage.getItem('shooter.menu') || '{}'), top: v })) } catch { /* приватный режим */ } })
const mode = ref(remembered.mode === 'tdm' ? 'tdm' : 'campaign')
const pickLevel = ref(LEVELS.some(l => l.id === remembered.level) ? remembered.level : LEVELS[0].id)
// Пройденные уровни и лучшее время: { [id]: секунды }.
const best = ref((() => { try { return JSON.parse(localStorage.getItem('shooter.campaign') || '{}') } catch { return {} } })())
function playLevel(id = pickLevel.value) {
  if (!ready.value) return
  pickLevel.value = id
  try { localStorage.setItem('shooter.menu', JSON.stringify({ ...remembered, top: 'solo', map: pick.value, size: size.value, mode: 'campaign', level: id })) } catch { /* приватный режим */ }
  game.start(id, { campaign: true })
  game.lock()
}
const levelIndex = computed(() => LEVELS.findIndex(l => l.id === hud.map?.id))
const nextLevel = computed(() => LEVELS[levelIndex.value + 1])
const again = () => hud.mode === 'campaign' ? playLevel(hud.map.id) : play(hud.map.id)
watch(() => hud.state, st => {
  if (st !== 'over' || hud.mode !== 'campaign' || !hud.done) return
  const id = hud.map.id
  if (!best.value[id] || hud.time < best.value[id]) best.value = { ...best.value, [id]: hud.time }
  try { localStorage.setItem('shooter.campaign', JSON.stringify(best.value)) } catch { /* приватный режим */ }
})
// После гибели — с контрольной точки, если дошёл до неё.
function fromCheckpoint() { game.checkpoint(); game.lock() }
// R после гибели — с контрольной точки или уровень заново.
const onKey = e => { if (e.code === 'KeyR' && hud.state === 'over' && hud.mode === 'campaign' && hud.failed) hud.checkpoint ? fromCheckpoint() : again() }
onMounted(() => addEventListener('keydown', onKey))
onBeforeUnmount(() => removeEventListener('keydown', onKey))
// Яркость: множитель экспозиции, запоминается в браузере.
function setBrightness(e) {
  hud.brightness = +e.target.value
  try { localStorage.setItem('shooter.brightness', String(hud.brightness)) } catch { /* приватный режим */ }
}
const toMenu = () => { hud.state = 'menu' }

const since = t => hud.now - t
const hit = computed(() => since(hud.hitT) < 0.14)
const killFlash = computed(() => since(hud.killT) < 0.3)
const hurt = computed(() => Math.max(0, 1 - since(hud.hurtT) / 0.6))
const low = computed(() => hud.health < 35 && !hud.dead ? (35 - hud.health) / 35 : 0)
const gap = computed(() => Math.max(4, Math.min(80, hud.spread)))
const weaponName = computed(() => hud.ammo[hud.weapon]?.name || '')
const owned = computed(() => hud.ammo.filter(w => w.owned).sort((a, b) => a.slot - b.slot))
const fmtTime = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const team = t => hud.units.filter(u => u.team === t)
const isOutdoor = m => !!m.env.sky
</script>

<template>
  <div class="root">
    <div ref="stage" class="stage" @click="hud.state === 'ready' || hud.state === 'pause' ? resume() : null" />

    <!-- Урон: красные края, дуга со стороны выстрела, при малом здоровье — пульс. -->
    <div class="vignette" :style="{ opacity: Math.min(1, hurt * 0.7 + low * 0.6) }" :class="{ pulse: low > 0 }" />
    <div v-if="hurt > 0 && !hud.dead" class="hurtdir" :style="{ transform: `rotate(${hud.hurtDir}rad)`, opacity: hurt }"><i /></div>

    <template v-if="hud.state === 'play' || hud.state === 'pause'">
      <template v-if="!hud.dead">
        <div v-if="hud.scope" class="scope"><i class="h" /><i class="v" /></div>
        <div class="cross" :style="{ '--gap': gap + 'px', opacity: 1 - hud.aim * 0.9 }">
          <i class="t" /><i class="b" /><i class="l" /><i class="r" /><b />
        </div>
        <div v-if="hit" class="hitmark" :class="{ kill: killFlash, head: hud.hitHead }"><i /><i /><i /><i /></div>
      </template>

      <!-- Кампания: уровень, враги, цель. -->
      <div v-if="hud.mode === 'campaign'" class="top camp">
        <div class="mid"><span class="lvl">{{ levelIndex + 1 }} · {{ hud.map?.name }}</span><span class="lim">{{ fmtTime(hud.time) }}</span></div>
        <div class="mid"><span class="time">{{ hud.total - hud.left }} / {{ hud.total }}</span><span class="lim">убито</span></div>
        <div class="mid goal" :class="{ shut: !hud.exitOpen }">
          <span class="time">{{ hud.exitOpen ? Math.round(hud.exitDist) + ' м' : hud.left }}</span>
          <span class="lim">{{ hud.exitOpen ? 'до выхода' : 'целей осталось' }}</span>
        </div>
      </div>
      <!-- Счёт команд и время. -->
      <div v-else class="top">
        <span class="team a">{{ hud.scores.a }}</span>
        <div class="mid"><span class="time">{{ fmtTime(hud.timeLeft) }}</span><span class="lim">до {{ hud.scoreLimit }}</span></div>
        <span class="team b">{{ hud.scores.b }}</span>
      </div>

      <!-- Лента убийств. -->
      <div class="feed">
        <TransitionGroup name="feed">
          <div v-for="f in hud.feed" :key="f.id" class="msg" :class="{ mine: f.killer === 'Вы' || f.victim === 'Вы' }">
            <span v-if="f.killer" :class="'n ' + f.killerTeam">{{ f.killer }}</span>
            <span class="gun">{{ f.weapon || 'падение' }}<b v-if="f.head"> · в голову</b></span>
            <span :class="'n ' + f.victimTeam">{{ f.victim }}</span>
          </div>
        </TransitionGroup>
      </div>

      <template v-if="!hud.dead">
        <div class="health">
          <div v-if="hud.mode !== 'campaign'" class="money">$ {{ hud.money }}</div>
          <div class="row">
            <div><span class="lbl">здоровье</span><div class="big" :class="{ red: hud.health < 35 }">{{ hud.health }}</div></div>
            <div v-if="hud.armor > 0" class="arm"><span class="lbl">броня</span><div class="big small">{{ hud.armor }}</div></div>
          </div>
          <div class="bar"><i :style="{ width: hud.health + '%' }" :class="{ red: hud.health < 35 }" /></div>
        </div>

        <div class="weapon">
          <div class="slots">
            <div v-for="w in owned" :key="w.i" class="slot" :class="{ on: w.i === hud.weapon, empty: !w.melee && !w.mag && !w.reserve }">
              <span class="k">{{ w.slot }}</span>{{ w.name }}<span v-if="!w.melee" class="n">{{ w.mag + w.reserve }}</span>
            </div>
          </div>
          <div class="name">{{ weaponName }}</div>
          <div v-if="!hud.melee" class="ammo">
            <span class="big" :class="{ red: hud.mag === 0 }">{{ hud.mag }}</span>
            <span class="res">/ {{ hud.reserve }}</span>
          </div>
          <div v-if="hud.reloading" class="reload">перезарядка</div>
          <div v-else-if="!hud.melee && hud.mag === 0 && hud.reserve === 0" class="reload red">нет патронов · 3 — нож</div>
        </div>

        <div v-if="hud.pickHint" class="buyhint pick">{{ hud.pickHint }}</div>
        <div v-if="hud.cpShow" class="buyhint cp">Контрольная точка</div>
        <div v-if="hud.canBuy && !hud.buyOpen" class="buyhint"><b>B</b> покупка · {{ Math.ceil(hud.buyLeft) }} с</div>
        <div v-if="hud.buyOpen" class="buy">
          <div class="kicker">покупка · {{ Math.ceil(hud.buyLeft) }} с</div>
          <template v-for="s in SHOP" :key="s.id">
            <div v-if="s.group" class="group">{{ s.group }}</div>
            <div class="item" :class="{ poor: hud.money < s.price, have: hud.ammo.find(w => w.owned && w.name === s.name) }">
              <span class="k">{{ s.key }}</span>{{ s.name }}<span class="p">$ {{ s.price }}</span>
            </div>
          </template>
          <div class="hint">цифра — купить · B — закрыть</div>
        </div>
      </template>

      <!-- Убит: кто и чем, отсчёт до возрождения. -->
      <div v-if="hud.dead" class="deadbox">
        <div class="kicker red">убит</div>
        <div class="who" v-if="hud.killer">{{ hud.killer }} <span>· {{ hud.killerGun }}</span></div>
        <div class="who" v-else>упал</div>
        <div v-if="hud.mode !== 'campaign'" class="resp">возрождение через {{ Math.ceil(hud.respawnIn) }}</div>
      </div>
    </template>

    <!-- Таблица счёта: Tab или конец матча. -->
    <div v-if="hud.mode === 'campaign' && hud.state === 'over'" class="board final camp">
      <div class="kicker">{{ levelIndex + 1 }} · {{ hud.map?.name }}</div>
      <h1 :class="{ red: hud.failed }">{{ hud.done ? 'Пройдено' : 'Вы погибли' }}</h1>
      <div class="stats">
        <div><span class="lbl">время</span><b>{{ fmtTime(hud.time) }}</b></div>
        <div><span class="lbl">убито</span><b>{{ hud.total - hud.left }} / {{ hud.total }}</b></div>
        <div v-if="best[hud.map?.id]"><span class="lbl">лучшее</span><b>{{ fmtTime(best[hud.map.id]) }}</b></div>
      </div>
      <div class="actions">
        <button v-if="hud.done && nextLevel" class="go" @click="playLevel(nextLevel.id)">Дальше: {{ nextLevel.name }}</button>
        <button v-if="hud.failed && hud.checkpoint" class="go" @click="fromCheckpoint">Продолжить · R</button>
        <button :class="hud.done && nextLevel || hud.failed && hud.checkpoint ? 'ghost' : 'go'" @click="again">{{ hud.failed ? hud.checkpoint ? 'С начала уровня' : 'Заново · R' : 'Ещё раз' }}</button>
        <button class="ghost" @click="toMenu">Меню</button>
      </div>
    </div>
    <div v-else-if="(hud.board && hud.state === 'play' && hud.mode !== 'campaign') || hud.state === 'over'" class="board" :class="{ final: hud.state === 'over' }">
      <template v-if="hud.state === 'over'">
        <div class="kicker">{{ hud.map?.name }} · матч окончен</div>
        <h1>{{ hud.winner === 'a' ? 'Победа' : hud.winner === 'b' ? 'Поражение' : 'Ничья' }}</h1>
      </template>
      <div class="cols">
        <div v-for="t in ['a', 'b']" :key="t" class="col" :class="t">
          <div class="head"><span>{{ t === 'a' ? 'Синие' : 'Красные' }}</span><b>{{ hud.scores[t] }}</b></div>
          <div class="line legend"><span>боец</span><span>у</span><span>с</span></div>
          <div v-for="u in team(t)" :key="u.name" class="line" :class="{ me: u.me, dead: !u.alive }">
            <span>{{ u.name }}</span><span>{{ u.kills }}</span><span>{{ u.deaths }}</span>
          </div>
        </div>
      </div>
      <div v-if="hud.state === 'over'" class="actions">
        <button class="go" @click="again">Ещё раз</button>
        <button class="ghost" @click="toMenu">Другая карта</button>
      </div>
    </div>

    <!-- Меню: выбор карты. -->
    <div v-if="hud.state === 'menu'" class="overlay menu">
      <div class="menucard">
        <div class="kicker">концепт</div>
        <h1>Коридор</h1>
        <div class="tops">
          <button class="topbtn" :class="{ on: top === 'solo' }" @click="top = 'solo'">Одиночная игра</button>
          <button class="topbtn" :class="{ on: top === 'online' }" @click="top = 'online'">Сетевая игра</button>
        </div>
        <template v-if="top === 'solo'">
        <div class="modes">
          <button class="modebtn" :class="{ on: mode === 'campaign' }" @click="mode = 'campaign'">Кампания</button>
          <button class="modebtn" :class="{ on: mode === 'tdm' }" @click="mode = 'tdm'">Бой с ботами</button>
        </div>
        <template v-if="mode === 'campaign'">
          <div class="maps">
            <button v-for="(l, i) in LEVELS" :key="l.id" class="map" :class="{ on: l.id === pickLevel }" @click="pickLevel = l.id" @dblclick="playLevel(l.id)">
              <span class="num">{{ String(i + 1).padStart(2, '0') }}</span>
              <span class="mname">{{ l.name }}</span>
              <span class="tag" :class="{ done: best[l.id] }">{{ best[l.id] ? 'пройден · ' + fmtTime(best[l.id]) : l.killAll ? 'снайпер' : 'не пройден' }}</span>
              <span class="mdesc">{{ l.desc }}</span>
            </button>
          </div>
          <div class="bottom">
            <label class="bright" @click.stop><span class="lbl">яркость</span><input type="range" min="0.6" max="1.8" step="0.05" :value="hud.brightness" @input="setBrightness"><b>{{ Math.round(hud.brightness * 100) }}%</b></label>
            <button v-if="ready" class="go" @click="playLevel()">Начать</button>
            <div v-else class="loading"><span>загрузка</span><div class="bar"><i :style="{ width: hud.loading * 100 + '%' }" /></div></div>
          </div>
        </template>
        <template v-else>
        <div class="maps">
          <button v-for="(m, i) in MAPS" :key="m.id" class="map" :class="{ on: m.id === pick }" @click="pick = m.id" @dblclick="play(m.id)">
            <span class="num">{{ String(i + 1).padStart(2, '0') }}</span>
            <span class="mname">{{ m.name }}</span>
            <span class="tag">{{ isOutdoor(m) ? 'открытая' : 'закрытая' }}</span>
            <span class="mdesc">{{ m.desc }}</span>
          </button>
        </div>
        <div class="bottom">
          <label class="bright" @click.stop><span class="lbl">яркость</span><input type="range" min="0.6" max="1.8" step="0.05" :value="hud.brightness" @input="setBrightness"><b>{{ Math.round(hud.brightness * 100) }}%</b></label>
          <div class="sizes">
            <span class="lbl">команды</span>
            <button v-for="n in sizes" :key="n" class="size" :class="{ on: n === size }" @click="size = n">{{ n }} × {{ n }}</button>
          </div>
          <button v-if="ready" class="go" @click="play()">Начать</button>
          <div v-else class="loading"><span>загрузка</span><div class="bar"><i :style="{ width: hud.loading * 100 + '%' }" /></div></div>
        </div>
        </template>
        </template>
        <!-- Сетевая игра: матч с людьми, свободные места — боты; карты по кругу. -->
        <template v-else>
          <p class="lead online">Командный бой с живыми игроками: синие против красных, свободные места занимают боты. Карты идут по кругу.</p>
          <div class="maps">
            <div v-for="(m, i) in MAPS" :key="m.id" class="map static">
              <span class="num">{{ String(i + 1).padStart(2, '0') }}</span>
              <span class="mname">{{ m.name }}</span>
              <span class="tag">{{ isOutdoor(m) ? 'открытая' : 'закрытая' }}</span>
              <span class="mdesc">{{ m.desc }}</span>
            </div>
          </div>
          <div class="bottom">
            <label class="bright" @click.stop><span class="lbl">яркость</span><input type="range" min="0.6" max="1.8" step="0.05" :value="hud.brightness" @input="setBrightness"><b>{{ Math.round(hud.brightness * 100) }}%</b></label>
            <span class="lbl">нет связи с сервером</span>
            <button class="go" disabled>В бой</button>
          </div>
        </template>
        <!-- Авторы моделей (CC-BY требует указать). -->
        <div class="credits">
          Оружие с руками — DJMaesen («<a href="https://skfb.ly/6QUPZ" target="_blank" rel="noopener">fps animated smg</a>» и другие модели автора),
          <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>, перенесены в игру с изменениями ·
          стволы врагов — Quaternius (CC0) · бойцы и анимации — Mixamo
        </div>
      </div>
    </div>

    <!-- Перед стартом и пауза: управление. -->
    <div v-if="hud.state === 'ready' || hud.state === 'pause'" class="overlay" @click="resume">
      <div class="card">
        <div class="kicker">{{ hud.map?.name }}</div>
        <h1>{{ hud.state === 'pause' ? 'Пауза' : 'Готовы?' }}</h1>
        <p v-if="hud.mode === 'campaign'" class="lead">{{ hud.map?.desc }} Дойдите до выхода — зелёный столб света. Оружие и патроны — с пола и из убитых врагов; E — взять ствол взамен своего.</p>
        <p v-else class="lead">Вы — в синей команде. Матч до {{ hud.scoreLimit }} убийств или 10 минут. После смерти — возрождение на базе; первые 15 секунд можно купить оружие и броню (B).</p>
        <div class="keys">
          <div><b>WASD</b>движение</div>
          <div><b>Мышь</b>прицел · огонь</div>
          <div><b>ПКМ</b>прицеливание</div>
          <div><b>Shift</b>бег</div>
          <div><b>Ctrl / C</b>присесть</div>
          <div><b>Пробел</b>прыжок</div>
          <div><b>1 2 3</b>оружие · 3 — нож</div>
          <div><b>R</b>перезарядка</div>
          <template v-if="hud.mode === 'campaign'"><div><b>E</b>взять ствол</div><div><b>Esc</b>пауза</div></template>
          <template v-else><div><b>B</b>покупка</div><div><b>Tab</b>счёт</div></template>
        </div>
        <label class="bright" @click.stop><span class="lbl">яркость</span><input type="range" min="0.6" max="1.8" step="0.05" :value="hud.brightness" @input="setBrightness"><b>{{ Math.round(hud.brightness * 100) }}%</b></label>
        <div class="actions">
          <button class="go">{{ hud.state === 'pause' ? 'Продолжить' : 'В бой' }}</button>
          <button v-if="hud.state === 'pause'" class="ghost" @click.stop="toMenu">Выйти в меню</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.root { position: fixed; inset: 0; user-select: none; --blue: #5fa8ff; --red: #ff6b57; }
.stage { position: absolute; inset: 0; }
.lbl { font-size: 11px; letter-spacing: 0.18em; text-transform: uppercase; color: var(--dim); }
.big { font-size: 44px; font-weight: 600; line-height: 1; font-variant-numeric: tabular-nums; text-shadow: 0 2px 8px rgba(0,0,0,0.6); }
.big.small { font-size: 30px; }
.red { color: var(--danger) !important; }
.kicker { font-size: 12px; letter-spacing: 0.24em; text-transform: uppercase; color: var(--accent); }

.cross { position: absolute; left: 50%; top: 50%; pointer-events: none; }
.cross i, .cross b { position: absolute; background: var(--ink); box-shadow: 0 0 2px rgba(0,0,0,0.9); }
.cross i.t, .cross i.b { width: 2px; height: 10px; left: -1px; }
.cross i.l, .cross i.r { width: 10px; height: 2px; top: -1px; }
.cross i.t { bottom: var(--gap); } .cross i.b { top: var(--gap); }
.cross i.l { right: var(--gap); } .cross i.r { left: var(--gap); }
.cross b { width: 2px; height: 2px; left: -1px; top: -1px; }
.hitmark { position: absolute; left: 50%; top: 50%; pointer-events: none; }
.hitmark i { position: absolute; width: 10px; height: 2px; background: #fff; left: -5px; top: -1px; box-shadow: 0 0 2px #000; }
.hitmark i:nth-child(1) { transform: rotate(45deg) translateX(11px); }
.hitmark i:nth-child(2) { transform: rotate(135deg) translateX(11px); }
.hitmark i:nth-child(3) { transform: rotate(225deg) translateX(11px); }
.hitmark i:nth-child(4) { transform: rotate(315deg) translateX(11px); }
.hitmark.head i { background: var(--accent); }
.hitmark.kill i { background: var(--danger); width: 14px; left: -7px; }

.top { position: absolute; top: 14px; left: 50%; transform: translateX(-50%); display: flex; align-items: stretch; background: var(--panel); }
.top .team { min-width: 64px; display: grid; place-items: center; font-size: 30px; font-weight: 600; font-variant-numeric: tabular-nums; padding: 4px 12px; }
.top .team.a { border-bottom: 3px solid var(--blue); color: var(--blue); }
.top .team.b { border-bottom: 3px solid var(--red); color: var(--red); }
.top .mid { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 4px 14px; }
.top .time { font-size: 18px; font-variant-numeric: tabular-nums; }
.top .lim { font-size: 10px; letter-spacing: 0.18em; text-transform: uppercase; color: var(--dim); }

.feed { position: absolute; top: 18px; right: 20px; display: flex; flex-direction: column; align-items: flex-end; gap: 4px; }
.msg { display: flex; gap: 8px; align-items: baseline; padding: 4px 10px; background: var(--panel); font-size: 14px; }
.msg.mine { outline: 1px solid rgba(242, 179, 61, 0.6); }
.msg .n.a { color: var(--blue); } .msg .n.b { color: var(--red); }
.msg .gun { font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--dim); }
.msg .gun b { color: var(--accent); font-weight: 600; }
.feed-enter-from { opacity: 0; transform: translateX(20px); }
.feed-enter-active, .feed-leave-active { transition: all 0.2s; }
.feed-leave-to { opacity: 0; }

.health { position: absolute; left: 28px; bottom: 26px; padding: 12px 16px 14px; background: var(--panel); min-width: 210px; }
.health .money { font-size: 20px; color: #7fd18b; font-variant-numeric: tabular-nums; margin-bottom: 8px; }
.health .row { display: flex; gap: 22px; align-items: flex-end; margin-bottom: 8px; }
.bar { height: 5px; background: rgba(255,255,255,0.12); }
.bar i { display: block; height: 100%; background: var(--ink); transition: width 0.15s; }
.bar i.red { background: var(--danger); }

.weapon { position: absolute; right: 28px; bottom: 26px; padding: 12px 16px 14px; background: var(--panel); min-width: 240px; text-align: right; }
.slots { display: flex; flex-direction: column; gap: 3px; margin-bottom: 10px; }
.slot { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--dim); letter-spacing: 0.06em; }
.slot .k, .item .k { width: 16px; height: 16px; display: inline-grid; place-items: center; font-size: 11px; border: 1px solid currentColor; }
.slot .n { margin-left: auto; font-variant-numeric: tabular-nums; }
.slot.on { color: var(--accent); }
.slot.empty { opacity: 0.4; }
.name { font-size: 12px; letter-spacing: 0.2em; text-transform: uppercase; color: var(--dim); }
.ammo .big { font-size: 52px; }
.ammo .res { font-size: 22px; color: var(--dim); margin-left: 4px; font-variant-numeric: tabular-nums; }
.reload { font-size: 12px; letter-spacing: 0.2em; text-transform: uppercase; color: var(--accent); animation: blink 0.6s infinite alternate; }
@keyframes blink { to { opacity: 0.35; } }

.buyhint { position: absolute; left: 50%; bottom: 120px; transform: translateX(-50%); padding: 6px 14px; background: var(--panel); font-size: 14px; color: var(--dim); }
.buyhint b { color: var(--accent); margin-right: 6px; }
.buyhint.pick { bottom: 160px; color: var(--ink); }
.buyhint.cp { bottom: auto; top: 22%; color: #7dffa8; letter-spacing: 0.12em; text-transform: uppercase; }
.top.camp .mid { padding: 6px 16px; border-bottom: 3px solid rgba(255,255,255,0.12); }
.top.camp .lvl { font-size: 15px; letter-spacing: 0.08em; text-transform: uppercase; }
.top.camp .goal { border-bottom-color: #4dff88; }
.top.camp .goal.shut { border-bottom-color: var(--red); }
.board.camp { width: min(560px, calc(100% - 32px)); }
.stats { display: flex; gap: 34px; margin-bottom: 4px; }
.stats b { display: block; font-size: 28px; font-weight: 600; font-variant-numeric: tabular-nums; margin-top: 2px; }
.modes { display: flex; gap: 8px; margin-top: 14px; }
.tops { display: flex; gap: 0; margin: 4px 0 14px; border-bottom: 1px solid rgba(255,255,255,0.12); }
.topbtn { font: inherit; font-size: 18px; letter-spacing: 0.08em; text-transform: uppercase; padding: 10px 22px 12px; background: transparent; color: var(--dim); border: 0; border-bottom: 2px solid transparent; margin-bottom: -1px; cursor: pointer; }
.topbtn.on { color: var(--text, #fff); border-bottom-color: var(--accent); }
.map.static { cursor: default; }
.lead.online { margin: 0 0 12px; }
.go:disabled { opacity: 0.35; cursor: default; }
.modebtn { font: inherit; font-size: 14px; letter-spacing: 0.16em; text-transform: uppercase; padding: 10px 18px; background: transparent; color: var(--dim); border: 1px solid rgba(255,255,255,0.15); cursor: pointer; }
.modebtn.on { color: var(--accent); border-color: var(--accent); }
.map .tag.done { color: #7fd18b; }
.buy { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); padding: 18px 22px; background: rgba(14,16,19,0.9); border-left: 3px solid var(--accent); min-width: 300px; }
.buy .item { display: flex; align-items: center; gap: 10px; padding: 7px 0; font-size: 16px; border-bottom: 1px solid rgba(255,255,255,0.06); }
.buy .item .p { margin-left: auto; color: #7fd18b; font-variant-numeric: tabular-nums; }
.buy .item.poor { opacity: 0.4; }
.buy .item.have { color: var(--accent); }
.buy .group { margin-top: 10px; font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: var(--dim); }
.buy .group:first-of-type { margin-top: 4px; }
/* Оптика: круг посередине, всё вокруг чёрное, тонкое перекрестие. */
.scope { position: absolute; inset: 0; pointer-events: none; background: radial-gradient(circle at 50% 50%, transparent 0, transparent 34vmin, rgba(0,0,0,0.85) 35vmin, #000 36vmin); }
.scope i { position: absolute; background: rgba(0,0,0,0.9); }
.scope .h { left: 0; right: 0; top: 50%; height: 1px; }
.scope .v { top: 0; bottom: 0; left: 50%; width: 1px; }
.buy .hint { margin-top: 10px; font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--dim); }

.deadbox { position: absolute; left: 50%; bottom: 18%; transform: translateX(-50%); text-align: center; padding: 14px 28px; background: var(--panel); }
.deadbox .who { font-size: 26px; margin: 4px 0; }
.deadbox .who span { color: var(--dim); font-size: 16px; }
.deadbox .resp { font-size: 13px; letter-spacing: 0.16em; text-transform: uppercase; color: var(--dim); }

.board { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(720px, calc(100% - 32px)); padding: 22px 26px; background: rgba(12,14,17,0.92); }
.board.final { border-left: 3px solid var(--accent); }
.board h1 { margin: 4px 0 16px; }
.cols { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
.col .head { display: flex; justify-content: space-between; align-items: baseline; padding-bottom: 6px; margin-bottom: 4px; font-size: 14px; letter-spacing: 0.16em; text-transform: uppercase; }
.col.a .head { color: var(--blue); border-bottom: 2px solid var(--blue); }
.col.b .head { color: var(--red); border-bottom: 2px solid var(--red); }
.col .head b { font-size: 26px; letter-spacing: 0; }
.line { display: grid; grid-template-columns: 1fr 36px 36px; padding: 4px 2px; font-size: 15px; font-variant-numeric: tabular-nums; }
.line span:not(:first-child) { text-align: right; }
.line.legend { font-size: 10px; letter-spacing: 0.16em; text-transform: uppercase; color: var(--dim); }
.line.me { color: var(--accent); }
.line.dead { opacity: 0.45; }
.actions { display: flex; gap: 12px; margin-top: 20px; }

.vignette { position: absolute; inset: 0; pointer-events: none; background: radial-gradient(ellipse at center, transparent 45%, rgba(170, 10, 10, 0.75) 100%); }
.vignette.pulse { animation: pulse 1s infinite; }
@keyframes pulse { 50% { filter: brightness(0.6); } }
.hurtdir { position: absolute; left: 50%; top: 50%; width: 0; height: 0; pointer-events: none; }
.hurtdir i { position: absolute; left: -90px; top: -190px; width: 180px; height: 60px; border-top: 6px solid rgba(230, 40, 30, 0.9); border-radius: 50% / 100% 100% 0 0; filter: drop-shadow(0 0 6px rgba(255, 0, 0, 0.6)); }

.overlay { position: absolute; inset: 0; display: grid; place-items: center; background: radial-gradient(ellipse at center, rgba(7,9,11,0.55), rgba(7,9,11,0.92)); cursor: pointer; padding: 16px; overflow: auto; }
.credits { margin-top: 14px; font-size: 11px; color: #7d8590; line-height: 1.5; }
.credits a { color: #9fb3c8; }
.overlay.menu { cursor: default; background: radial-gradient(ellipse at 30% 20%, #151a20, #07090b 70%); }
.card { width: min(560px, 100%); padding: 32px 36px; background: rgba(14, 16, 19, 0.88); border-left: 3px solid var(--accent); }
h1 { margin: 6px 0 12px; font-size: 64px; font-weight: 700; letter-spacing: 0.02em; text-transform: uppercase; line-height: 1; }
.lead { margin: 0 0 22px; color: var(--dim); font-size: 16px; line-height: 1.5; }
.keys { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 24px; margin-bottom: 26px; font-size: 14px; color: var(--dim); }
.keys b { display: inline-block; min-width: 118px; color: var(--ink); font-weight: 600; letter-spacing: 0.04em; }
.go { font: inherit; font-size: 15px; letter-spacing: 0.2em; text-transform: uppercase; padding: 12px 28px; background: var(--accent); color: #111; border: 0; cursor: pointer; }
.go:hover { filter: brightness(1.1); }
.ghost { font: inherit; font-size: 15px; letter-spacing: 0.2em; text-transform: uppercase; padding: 12px 22px; background: transparent; color: var(--ink); border: 1px solid rgba(255,255,255,0.25); cursor: pointer; }
.ghost:hover { border-color: var(--accent); color: var(--accent); }

.menucard { width: min(1080px, 100%); }
.maps { display: grid; grid-template-columns: repeat(auto-fill, minmax(196px, 1fr)); gap: 10px; margin: 18px 0 22px; }
.map { font: inherit; text-align: left; color: var(--ink); background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); padding: 14px 14px 16px; cursor: pointer; display: grid; grid-template-columns: auto 1fr; gap: 2px 10px; align-content: start; transition: border-color 0.15s, background 0.15s; }
.map:hover { border-color: rgba(242, 179, 61, 0.5); }
.map.on { border-color: var(--accent); background: rgba(242, 179, 61, 0.08); }
.map .num { grid-row: span 2; font-size: 26px; font-weight: 600; color: var(--dim); font-variant-numeric: tabular-nums; }
.map.on .num { color: var(--accent); }
.map .mname { font-size: 18px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; }
.map .tag { font-size: 10px; letter-spacing: 0.16em; text-transform: uppercase; color: var(--dim); }
.map .mdesc { grid-column: 1 / -1; margin-top: 8px; font-size: 13px; line-height: 1.4; color: var(--dim); }
.bottom { display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; }
.sizes { display: flex; align-items: center; gap: 8px; }
.size { font: inherit; font-size: 14px; padding: 8px 14px; background: transparent; color: var(--dim); border: 1px solid rgba(255,255,255,0.15); cursor: pointer; }
.size.on { color: var(--accent); border-color: var(--accent); }
.bright { display: flex; align-items: center; gap: 10px; cursor: default; margin-bottom: 4px; }
.bright input { width: 160px; accent-color: var(--accent); cursor: pointer; }
.bright b { min-width: 44px; font-weight: 600; font-variant-numeric: tabular-nums; color: var(--ink); }
.card .bright { margin-bottom: 20px; }
.loading { display: flex; align-items: center; gap: 14px; font-size: 13px; letter-spacing: 0.2em; text-transform: uppercase; color: var(--dim); min-width: 280px; }
.loading .bar { flex: 1; }
.loading .bar i { background: var(--accent); }
</style>
