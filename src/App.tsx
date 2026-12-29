import { useEffect, useRef, useState, type ReactNode } from 'react'
import Lenis from 'lenis'
import { config } from './config'
import { World } from './world/world'
import { Countdown } from './ui/Countdown'
import { Decks } from './ui/Decks'
import { Register } from './ui/Register'
import { Run } from './ui/Run'
import iic from './assets/logos/iic.webp?inline'
import incubator from './assets/logos/incubator.webp?inline'
import amity from './assets/logos/amity.webp?inline'

const Brand = () => <div className="brand"><img src={iic} width={451} height={194} alt="Institution's Innovation Council" /><img src={incubator} width={568} height={200} alt="Amity Innovation Incubator, E-Cell Jaipur" /><img src={amity} width={501} height={174} alt="Amity University Rajasthan" /></div>
const SCENE: Record<string, number> = { 'big-pitch': 3, 'startup-bazaar': 4, 'funding-arena': 5, sundowner: 6, 'artist-night': 7 }
const days = [...new Set(config.events.map(e => e.day))].sort()
const ev = (id: string) => config.events.find(e => e.id === id)!
export function App() {
  const cv = useRef<HTMLCanvasElement>(null), main = useRef<HTMLElement>(null), lenis = useRef<Lenis | null>(null), wr = useRef<World | null>(null)
  const [world, setWorld] = useState<World | null>(null), [sc, setSc] = useState(0), [reg, setReg] = useState(false), [picks, setPicks] = useState<string[]>([]), [play, setPlay] = useState(false), [fail, setFail] = useState(false), [ready, setReady] = useState(false), [away, setAway] = useState(false)
  const toggle = (id: string) => setPicks(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id])

  useEffect(() => {
    let w: World, dead = false
    const secs = [...main.current!.children] as HTMLElement[]; let tops: number[] = []
    const force = new URLSearchParams(location.search).get('t')
    const measure = () => { tops = secs.map(s => s.offsetTop); tops.push(main.current!.offsetHeight) }
    const read = () => { const y = scrollY; let i = 0; while (i < secs.length - 1 && tops[i + 1] <= y) i++; const end = i === secs.length - 1 ? Math.max(1, tops[i + 1] - innerHeight - tops[i]) : tops[i + 1] - tops[i]; const t = force ? +force : i + Math.min(1, Math.max(0, (y - tops[i]) / end)); if (w) { w.goal = t; setAway(y > tops[secs.length] - innerHeight + 60); w.covered = !force && y > tops[secs.length] + 60 } setSc(Math.min(secs.length - 1, Math.floor(t + .3))) }
    measure(); read()
    try { w = new World(cv.current!) } catch { setFail(true); setReady(true); return }
    let lastW = innerWidth
    const size = () => { measure(); if (innerWidth !== lastW || !matchMedia('(pointer: coarse)').matches) { lastW = innerWidth; w.resize() } read() }
    const move = (e: PointerEvent) => { if (e.pointerType === 'mouse') w.pointer(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2) }
    addEventListener('scroll', read, { passive: true }); addEventListener('resize', size); addEventListener('pointermove', move)
    const ro = new ResizeObserver(() => { measure(); read() }); ro.observe(main.current!)
    if (matchMedia('(pointer: fine)').matches && !w.calm) { const l = (lenis.current = new Lenis({ lerp: .1, wheelMultiplier: .9 })); const raf = (t: number) => { if (!dead) { l.raf(t); requestAnimationFrame(raf) } }; requestAnimationFrame(raf) }
    w.load(config.gallery).then(() => { if (dead) return; read(); w.t = w.goal; if (force) w.intro = 1; w.start(); wr.current = w; setWorld(w); setReady(true); Object.assign(window, { __w: w }) }).catch(e => { console.error(e); setFail(true); setReady(true) })
    return () => { dead = true; w.stop(); ro.disconnect(); removeEventListener('scroll', read); removeEventListener('resize', size); removeEventListener('pointermove', move); lenis.current?.destroy() }
  }, [])
  useEffect(() => { const on = reg || play; document.documentElement.classList.toggle('lock', on); if (on) lenis.current?.stop(); else lenis.current?.start() }, [reg, play])

  const go = (i: number) => { const y = (main.current!.children[i] as HTMLElement).offsetTop + 4; if (lenis.current) lenis.current.scrollTo(y, { duration: 1.6 }); else scrollTo({ top: y, behavior: 'smooth' }) }
  const pick = (id: string) => { const on = picks.includes(id); return <button type="button" className={'btn ' + (on ? 'got' : 'hot')} aria-pressed={on} onClick={() => toggle(id)}>{on ? 'On your pass' : 'Count me in'}</button> }
  const meta = (id: string) => { const e = ev(id), s = [`Day ${e.day}`, e.time, e.place].filter(Boolean).join(', '); return s ? <p className="meta">{s}</p> : null }
  const S = ({ i, h, side = '', children }: { i: number; h: number; side?: string; children: ReactNode }) => <section style={{ ['--h' as string]: h }} className={side}><div className={'stick' + (sc === i ? ' on' : '')}><div className="copy">{children}</div></div></section>
  const event = (id: string) => <><h2>{ev(id).name}</h2><p>{ev(id).line}</p>{meta(id)}{pick(id)}</>

  return <>
    <canvas ref={cv} aria-hidden className={fail ? 'gone' : ''} />
    <div className="shade" aria-hidden />
    <header className={(play ? 'hide' : '') + (sc === 0 ? ' top' : '') + (away ? ' away' : '')}>{sc === 0 ? <Brand /> : <a href="#top" onClick={e => { e.preventDefault(); go(0) }} className="mark on">E SUMMIT 2027</a>}<button type="button" className="btn line" onClick={() => setReg(true)}>{picks.length ? `Get your pass (${picks.length})` : 'Get your pass'}</button></header>
    <main ref={main} id="top" className={(ready ? 'ready ' : '') + (play ? 'hide' : '') + (fail ? ' plain' : '')}>
      {S({ i: 0, h: 150, side: 'first', children: <><h1 className={fail ? '' : 'sr'}>E SUMMIT 2027</h1><div className="open"><div><p className="line">The mic is yours.</p><p>{config.tagline}<br />{[config.dateLabel, config.venue].filter(Boolean).join(', ')}</p><button type="button" className="btn hot" onClick={() => setReg(true)}>Get your pass</button></div><Countdown /></div></> })}
      {S({ i: 1, h: 230, children: <h2>You bring the idea.</h2> })}
      {S({ i: 2, h: 160, children: <><h2>We bring the crowd.</h2><div className="plan">{days.map(d => <div key={d}><h3>Day {d}</h3>{config.events.filter(e => e.day === d).map(e => <button key={e.id} type="button" onClick={() => go(SCENE[e.id] ?? 2)}>{e.name}</button>)}</div>)}</div></> })}
      {S({ i: 3, h: 180, children: event('big-pitch') })}
      {S({ i: 4, h: 190, children: event('startup-bazaar') })}
      {S({ i: 5, h: 190, children: event('funding-arena') })}
      {S({ i: 6, h: 190, children: event('sundowner') })}
      {S({ i: 7, h: 190, children: event('artist-night') })}
      {S({ i: 8, h: 170, side: 'wide', children: <><h2>Your turn on the decks</h2><Decks world={world} active={sc === 8 && !play && !reg} /></> })}
      {S({ i: 9, h: 170, children: <><h2>Outrun every no</h2><p>Dodge rejections, raise money, build a team. How far does your startup get?</p><button type="button" className="btn hot" disabled={!world} onClick={() => setPlay(true)}>Start running</button></> })}
      {S({ i: 10, h: 170, side: 'last', children: <><h2>One of these spots is yours</h2><Countdown big /><button type="button" className="btn hot" onClick={() => setReg(true)}>Get your pass</button></> })}
    </main>
    <footer className={'foot' + (play ? ' hide' : '')}><Brand /><div className="who">
      <div><h3>Organising chair</h3><p>{config.chair.name}</p>{config.chair.roles.map(r => <p key={r}>{r}</p>)}</div>
      <div><h3>For more queries</h3>{config.queries.map(q => <a key={q.phone} href={`tel:${q.phone.replace(/ /g, '')}`}><span>{q.name}</span><span>{q.phone}</span></a>)}{config.contact.email && <a href={`mailto:${config.contact.email}`}>{config.contact.email}</a>}{config.contact.instagram && <a href={`https://instagram.com/${config.contact.instagram.replace('@', '')}`}>{config.contact.instagram}</a>}</div>
    </div></footer>
    {play && world && <Run world={world} onClose={() => setPlay(false)} onPass={() => { setPlay(false); setReg(true) }} />}
    <Register open={reg} picks={picks} toggle={toggle} onClose={() => setReg(false)} onDone={() => wr.current?.drop()} />
  </>
}
