import { useEffect, useState } from 'react'
import { countdown } from '../config'
const left = () => { const s = Math.max(0, Math.floor((countdown.target - Date.now()) / 1000)); return [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60] }
const L = ['days', 'hrs', 'min', 'sec']
export function Countdown({ big }: { big?: boolean }) {
  const [t, set] = useState(left)
  useEffect(() => { const i = setInterval(() => set(left()), 250); return () => clearInterval(i) }, [])
  const over = t.every(x => !x)
  return <div className={'clock' + (big ? ' big' : '')} role="timer" aria-label={over ? 'It has begun' : `${t[0]} days, ${t[1]} hours, ${t[2]} minutes ${countdown.label}`}>
    <div className="digits" aria-hidden>{t.map((n, i) => <span key={L[i]}><b>{[...String(n).padStart(2, '0')].map((d, j) => <i key={j}><em key={d}>{d}</em></i>)}</b><small>{L[i]}</small></span>)}</div>
    <p>{over ? 'It has begun.' : countdown.label}</p>
  </div>
}
