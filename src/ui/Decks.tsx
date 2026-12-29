import { useEffect, useRef, useState } from 'react'
import { dj, PADS, type Pad } from '../games/dj'
import type { World } from '../world/world'

const KEYS = ['1', '2', '3', '4', '5', '6']
export function Decks({ world, active }: { world: World | null; active: boolean }) {
  const [on, setOn] = useState<Pad[]>([]), [step, setStep] = useState(-1), [arm, setArm] = useState(false), [f, setF] = useState(1), act = useRef(active)
  act.current = active
  const sync = () => setOn([...dj.on])
  const drop = () => { setArm(true); setF(1); dj.drop() }
  const tap = (p: Pad) => { dj.toggle(p); sync() }
  const stop = () => { dj.stop(); sync(); setStep(-1); setArm(false) }
  useEffect(() => {
    if (!world) return
    dj.onDrop = () => { world.drop(); setArm(false); sync() }; dj.onStep = s => setStep(s)
    const fr = (dt: number) => { world.music = dj.playing && dj.on.size > 0; if (world.music) { world.setBeat(dj.beat); dj.beat *= Math.exp(-dt * 6); world.level = .15 + dj.on.size / 6 * .55 + dj.beat * .3 } }
    world.frames.add(fr)
    const key = (e: KeyboardEvent) => { if (!act.current || e.repeat || (e.target as HTMLElement).closest('input,dialog')) return; const i = KEYS.indexOf(e.key); if (i >= 0) tap(PADS[i]); else if (e.key.toLowerCase() === 'd') drop() }
    addEventListener('keydown', key); const hid = () => { if (document.hidden) stop() }; document.addEventListener('visibilitychange', hid)
    return () => { world.frames.delete(fr); removeEventListener('keydown', key); document.removeEventListener('visibilitychange', hid) }
  }, [world])
  useEffect(() => { if (!active && dj.playing) stop() }, [active])
  return <div className="decks">
    <div className="pads">{PADS.map((p, i) => <button key={p} type="button" aria-pressed={on.includes(p)} className={step >= 0 && step % 4 === 0 && on.includes(p) ? 'pad hit' : 'pad'} onClick={() => tap(p)}><kbd>{i + 1}</kbd>{p}</button>)}</div>
    <button type="button" className={'drop' + (arm ? ' arm' : '')} onClick={drop} disabled={arm}>{arm ? 'Wait for it' : 'DROP'}</button>
    <label className="fader"><span>Filter</span><input type="range" min="0" max="1" step="0.01" value={f} aria-label="Filter" onChange={e => { setF(+e.target.value); dj.sweep(+e.target.value) }} /></label>
    <button type="button" className="btn line" onClick={stop} disabled={!on.length && !arm}>Stop</button>
  </div>
}
