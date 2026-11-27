// Звук синтезом: выстрелы, перезарядка, подбор, попадания. Файлов нет.
// Выстрел: резкий щелчок (ударная волна), удар низких, шум тела выстрела —
// через насыщение (громкость и «плотность») и эхо помещения (свёртка).
let ctx = null, master = null, noise = null, drive = null, room = null

function audio() {
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = 0.5
    master.connect(ctx.destination)
    noise = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate)
    const d = noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    // Насыщение → компрессор → общий выход.
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -10; comp.ratio.value = 6; comp.attack.value = 0.002; comp.release.value = 0.15
    comp.connect(master)
    const shaper = ctx.createWaveShaper(), curve = new Float32Array(1024)
    for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; curve[i] = Math.tanh(x * 2.6) / Math.tanh(2.6) }
    shaper.curve = curve; shaper.oversample = '2x'
    shaper.connect(comp)
    drive = ctx.createGain(); drive.gain.value = 0.9; drive.connect(shaper)
    // Эхо: стерео-отклик из затухающего шума, к концу глуше.
    const len = Math.floor(ctx.sampleRate * 1.6), ir = ctx.createBuffer(2, len, ctx.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const o = ir.getChannelData(ch)
      let lp = 0
      for (let i = 0; i < len; i++) {
        const t = i / ctx.sampleRate, k = 0.5 * Math.exp(-t * 7)
        lp += (Math.random() * 2 - 1 - lp) * k
        o[i] = lp * Math.exp(-t * 3.2) * (t < 0.012 ? t / 0.012 : 1)
      }
    }
    const conv = ctx.createConvolver(); conv.buffer = ir
    room = ctx.createGain(); room.gain.value = 1
    room.connect(conv).connect(comp)
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {})
  return ctx
}
export const unlockAudio = () => audio()

// Шум через фильтр с быстрым спадом.
function burst({ freq = 1200, q = 0.8, type = 'lowpass', dur = 0.2, gain = 1, at = 0, dest }) {
  const c = audio(), t = c.currentTime + at
  const src = c.createBufferSource(); src.buffer = noise
  src.playbackRate.value = 0.8 + Math.random() * 0.4
  const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q
  const g = c.createGain()
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur)
  src.connect(f).connect(g).connect(dest || master)
  src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02)
}
// Тон со сползанием высоты (удар, писк).
function tone({ from = 200, to = 50, dur = 0.15, gain = 0.6, type = 'sine', at = 0, dest }) {
  const c = audio(), t = c.currentTime + at
  const o = c.createOscillator(); o.type = type
  o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + dur)
  const g = c.createGain()
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur)
  o.connect(g).connect(dest || master)
  o.start(t); o.stop(t + dur + 0.02)
}

// Выстрел. crack — щелчок; lp/body — шум тела (частота среза, длительность);
// low — удар [от Гц, до Гц, сек, громкость]; mid — «рык» [Гц, сек, громкость];
// rev — сколько в эхо; tail — механика после (затвор, помпа) [[сек, Гц]].
function gunshot({ crack = 1, lp = 5000, body = 0.16, bodyGain = 1, low = [140, 45, 0.12, 1], mid = [1000, 0.1, 0.5], rev = 0.4, tail = [], gain = 1 }, dest) {
  const c = audio(), g = c.createGain()
  g.gain.value = gain
  g.connect(dest || drive)
  const wet = c.createGain(); wet.gain.value = rev; g.connect(wet).connect(room)
  const v = 0.9 + Math.random() * 0.2
  burst({ freq: 3000 * v, type: 'highpass', q: 0.7, dur: 0.018, gain: crack * 1.6, dest: g })
  burst({ freq: lp * v, dur: body, gain: bodyGain, dest: g })
  burst({ freq: mid[0] * v, type: 'bandpass', q: 1.1, dur: mid[1], gain: mid[2], dest: g })
  tone({ from: low[0] * v, to: low[1], dur: low[2], gain: low[3], dest: g })
  for (const [at, f] of tail) burst({ freq: f, type: 'bandpass', q: 5, dur: 0.05, gain: 0.25, at, dest: master })
}
const GUN_SOUND = {
  pistol: { crack: 0.9, lp: 4500, body: 0.12, low: [170, 50, 0.09, 0.9], mid: [1300, 0.08, 0.5], rev: 0.35 },
  revolver: { crack: 1.1, lp: 3800, body: 0.22, bodyGain: 1.1, low: [120, 38, 0.16, 1.1], mid: [900, 0.14, 0.6], rev: 0.5 },
  smg: { crack: 0.7, lp: 5200, body: 0.07, bodyGain: 0.8, low: [180, 60, 0.06, 0.7], mid: [1500, 0.05, 0.4], rev: 0.25, gain: 0.85 },
  shotgun: { crack: 1.2, lp: 2600, body: 0.32, bodyGain: 1.2, low: [100, 32, 0.22, 1.3], mid: [600, 0.2, 0.7], rev: 0.55, tail: [[0.42, 2600], [0.55, 1800]] },
  sawedoff: { crack: 1.3, lp: 2200, body: 0.4, bodyGain: 1.3, low: [90, 28, 0.26, 1.4], mid: [500, 0.24, 0.8], rev: 0.6 },
  rifle: { crack: 1.1, lp: 6000, body: 0.11, low: [150, 45, 0.09, 1], mid: [1100, 0.08, 0.55], rev: 0.35 },
  bullpup: { crack: 1, lp: 5800, body: 0.1, low: [155, 48, 0.08, 0.95], mid: [1200, 0.07, 0.5], rev: 0.32 },
  sniper: { crack: 1.5, lp: 3500, body: 0.35, bodyGain: 1.3, low: [95, 26, 0.3, 1.4], mid: [700, 0.25, 0.8], rev: 0.8, tail: [[0.6, 2400], [0.82, 1700]] }
}
const SHOTS = { knife: () => burst({ freq: 1700, type: 'bandpass', q: 1.2, dur: 0.18, gain: 0.35 }) }
for (const [id, p] of Object.entries(GUN_SOUND)) SHOTS[id] = () => gunshot(p)
export const sfxShot = kind => SHOTS[kind]?.()

// Выстрел врага: тот же звук его ствола, глуше и тише с расстоянием, вдали
// больше эха.
export function sfxEnemyShot(dist, kind = 'rifle') {
  const c = audio()
  const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(600, 9000 - dist * 160)
  f.connect(drive)
  const p = GUN_SOUND[kind] || GUN_SOUND.rifle
  const near = Math.max(0.06, 1 - dist / 45) * 0.55
  gunshot({ ...p, gain: (p.gain || 1) * near, crack: p.crack * Math.max(0.2, 1 - dist / 25), rev: p.rev + Math.min(0.8, dist / 40), tail: [] }, f)
}
export const sfxEmpty = () => burst({ freq: 4000, type: 'bandpass', q: 6, dur: 0.04, gain: 0.5 })
export function sfxReload(dur) {
  burst({ freq: 2500, type: 'bandpass', q: 5, dur: 0.05, gain: 0.5, at: 0.1 })
  burst({ freq: 1600, type: 'bandpass', q: 4, dur: 0.06, gain: 0.5, at: dur * 0.55 })
  burst({ freq: 3200, type: 'bandpass', q: 6, dur: 0.05, gain: 0.6, at: dur * 0.9 })
}
export const sfxSwitch = () => burst({ freq: 2000, type: 'bandpass', q: 4, dur: 0.05, gain: 0.35 })
export function sfxPickup(health) {
  tone({ from: health ? 520 : 700, to: health ? 520 : 700, dur: 0.08, gain: 0.25, type: 'triangle' })
  tone({ from: health ? 780 : 1050, to: health ? 780 : 1050, dur: 0.12, gain: 0.25, type: 'triangle', at: 0.08 })
}
// Попадание во врага: глухой шлепок (в голову — чуть звонче), без писка.
export const sfxHit = head => { burst({ freq: head ? 900 : 450, dur: 0.07, gain: 0.35 }); tone({ from: head ? 220 : 140, to: 60, dur: 0.06, gain: 0.25 }) }
export const sfxHurt = () => { tone({ from: 90, to: 40, dur: 0.25, gain: 0.8 }); burst({ freq: 500, dur: 0.15, gain: 0.4 }) }
export const sfxImpact = () => burst({ freq: 3500, type: 'bandpass', q: 2, dur: 0.05, gain: 0.12 })
export const sfxStep = () => burst({ freq: 300, dur: 0.07, gain: 0.12 })
