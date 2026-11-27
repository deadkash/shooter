// Кампания: уровни-коридоры по порядку. Каждый — карта из maps/builder.js
// плюс start, exit, enemies, pickups; loadout — с чем начинаем (нож всегда),
// armor — броня на старте, killAll — выход открыт, только когда врагов нет.
import basement from './basement.js'
import sewer from './sewer.js'
import depot from './depot.js'
import tunnel from './tunnel.js'
import canyon from './canyon.js'
import sniper from './sniper.js'
import plant from './plant.js'
import bunker2 from './bunker2.js'
import docks from './docks.js'
import hq from './hq.js'

export const LEVELS = [basement, sewer, depot, tunnel, canyon, sniper, plant, bunker2, docks, hq]
export const levelById = id => LEVELS.find(l => l.id === id) || LEVELS[0]
