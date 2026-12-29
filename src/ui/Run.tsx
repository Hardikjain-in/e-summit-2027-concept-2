import { useEffect, useRef, useState } from 'react'
import { Runner, type Hud } from '../games/runner'
import type { World } from '../world/world'
import { dj } from '../games/dj'

const best = () => { try { return +(localStorage.getItem('es27-run') || 0) } catch { return 0 } }
export const rupees = (n: number) => n < 100 ? `₹${n} lakh` : `₹${(n / 100).toFixed(2)} crore`
export function Run({ world, onClose, onPass }: { world: World; onClose: () => void; onPass: () => void }) {
  const [h, setH] = useState<Hud | null>(null), [over, setOver] = useState<(Hud & { record: boolean }) | null>(null), [tip, setTip] = useState(true), [mute, setMute] = useState(false), g = useRef<Runner | null>(null), root = useRef<HTMLDivElement>(null)
  const again = () => { setOver(null); g.current!.start() }
  useEffect(() => {
    const r = (g.current = new Runner(world, setH, x => { const record = x.raised > best(); if (record) try { localStorage.setItem('es27-run', String(x.raised)) } catch { /* private mode */ } setOver({ ...x, record }) })); r.start(); root.current!.focus()
    const tt = setTimeout(() => setTip(false), 5200)
    const key = (e: KeyboardEvent) => { const k = e.key; if (k === 'Escape') return onClose(); const m = k === 'ArrowLeft' || k === 'a' ? 'left' : k === 'ArrowRight' || k === 'd' ? 'right' : k === 'ArrowUp' || k === 'w' || k === ' ' ? 'up' : k === 'ArrowDown' || k === 's' ? 'down' : null; if (!m || k === ' ' && (e.target as HTMLElement).closest('button')) return; e.preventDefault(); if (!e.repeat) r[m]() }
    let sx = 0, sy = 0, used = true
    const el = root.current!, dn = (e: PointerEvent) => { sx = e.clientX; sy = e.clientY; used = false }, mv = (e: PointerEvent) => { if (used) return; const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return; used = true; if (Math.abs(dx) > Math.abs(dy)) dx > 0 ? r.right() : r.left(); else dy > 0 ? r.down() : r.up() }, up = (e: PointerEvent) => { if (!used && !(e.target as HTMLElement).closest('button')) { used = true; r.up() } }
    addEventListener('keydown', key); el.addEventListener('pointerdown', dn); el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up)
    return () => { dj.mute(false); clearTimeout(tt); removeEventListener('keydown', key); r.stop() }
  }, [world])
  return <div className="run" ref={root} tabIndex={-1} role="application" aria-label="Runner game">
    <div className="run-top"><div><b>{h ? rupees(h.raised) : ''}</b><span>raised</span></div><div><b>{h?.round}</b><span>{h?.metres} m</span></div><div><b>{h?.team}</b><span>{h?.team === 1 ? 'solo' : 'in team'}</span></div><button type="button" className="btn line" onClick={onClose}>Exit</button></div>
    {h?.say && !over && <p className="say" key={h.say}>{h.say}</p>}
    {tip && !over && <p className="tip"><span className="t">Swipe left, right, up to jump, down to slide.</span><span className="k">Arrow keys to move, jump and slide.</span> Pick up teammates. They take the hits.</p>}
    <button type="button" className="btn line snd" aria-pressed={!mute} onClick={() => { dj.mute(!mute); setMute(!mute) }}>{mute ? 'Sound off' : 'Sound on'}</button>
    {over && <div className="over" role="status"><h2>{rupees(over.raised)}</h2><p>{over.record ? 'New best. ' : best() ? `Your best is ${rupees(best())}. ` : ''}{over.metres} metres, {over.round} stage.</p><div><button type="button" className="btn hot" autoFocus onClick={again}>Run again</button><button type="button" className="btn line" onClick={onPass}>Pitch it for real</button></div></div>}
  </div>
}
