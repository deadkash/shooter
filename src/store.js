// То, что видно на экране поверх игры. Пишет движок каждый кадр, читает App.vue.
import { reactive } from 'vue'

export const hud = reactive({
  state: 'menu',            // menu | ready | play | pause | over
  loading: 0,               // 0..1, пока грузятся модели
  brightness: (() => { try { return +localStorage.getItem('shooter.brightness') || 1 } catch { return 1 } })(),
  map: null,                // { id, name, desc }
  mode: 'tdm',              // tdm — бой с ботами | campaign — уровень-коридор
  // кампания: врагов осталось / всего, убито, время, до выхода (м), выход открыт
  left: 0, total: 0, kills: 0, time: 0, exitDist: 0, exitOpen: true, failed: false, done: false, pickHint: '', checkpoint: false, cpT: -10, cpShow: false,
  health: 100, armor: 0, money: 0,
  weapon: 0, lastWeapon: 1,
  mag: 0, reserve: 0, reloading: false, melee: false, scope: false,
  ammo: [],
  scores: { a: 0, b: 0 }, scoreLimit: 40, timeLeft: 0, winner: null,
  dead: false, respawnIn: 0, killer: '', killerGun: '',
  canBuy: false, buyLeft: 0, buyOpen: false,
  board: false, units: [],
  spread: 10, aim: 0,
  now: 0,
  hitT: -10, hitHead: false, killT: -10,
  hurtT: -10, hurtDir: 0,
  feed: []
})
