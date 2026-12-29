import { useEffect, useRef, useState, type FormEvent } from 'react'
import { config } from '../config'

type State = 'form' | 'sending' | 'done' | 'demo' | 'error'
export function Register({ open, picks, toggle, onClose, onDone }: { open: boolean; picks: string[]; toggle: (id: string) => void; onClose: () => void; onDone: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), [state, setState] = useState<State>('form'), [f, setF] = useState({ name: '', email: '', phone: '', college: '' })
  const { endpoint } = config.registration
  useEffect(() => { if (!open) return; const d = ref.current!; setState('form'); d.showModal(); d.scrollTop = 0; return () => d.close() }, [open])
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!endpoint) { setState('demo'); onDone(); return }
    setState('sending')
    try { // text/plain keeps Google Apps Script free of a CORS preflight.
      const r = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...f, events: picks, at: new Date().toISOString() }) })
      setState(r.ok ? 'done' : 'error'); if (r.ok) onDone()
    } catch { setState('error') }
  }
  const input = (k: keyof typeof f, label: string, type: string, auto: string, extra = {}) => <label className="field"><span>{label}</span><input type={type} autoComplete={auto} value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} required maxLength={80} {...extra} /></label>
  const fin = state === 'done' || state === 'demo'
  return <dialog ref={ref} className="sheet" data-lenis-prevent aria-labelledby="reg" onClose={onClose} onClick={e => e.target === ref.current && onClose()}>
    <div className="sheet-in">
      <button type="button" className="btn line close" onClick={onClose}>Close</button>
      <div className="lanyard" aria-hidden>
        <div className="card"><span className="hole" /><p>E SUMMIT<br />2027</p><strong>{f.name || 'Your name'}</strong><span>{f.college || 'Your college'}</span><ul>{config.events.filter(e => picks.includes(e.id)).map(e => <li key={e.id}>{e.name}</li>)}</ul></div>
      </div>
      {fin ? <div className="end" role="status"><h2 id="reg">{state === 'done' ? 'You are in.' : 'That is the whole form.'}</h2><p>{state === 'done' ? `${f.name.split(' ')[0]}, we have your registration. Details go to ${f.email}.` : 'This is a demo, so nothing was sent or saved. Connect the sign-up link and it goes live.'}</p><button type="button" className="btn hot" onClick={onClose}>Back to the arena</button></div>
        : <form onSubmit={submit}>
          <h2 id="reg">Get your pass</h2>{!endpoint && <p className="note">Demo form. Sign-ups are not saved yet.</p>}
          {input('name', 'Name', 'text', 'name')}{input('email', 'Email', 'email', 'email')}{input('phone', 'Phone', 'tel', 'tel', { inputMode: 'tel', pattern: '[0-9+ \\-]{10,16}', title: 'Enter a phone number with at least 10 digits' })}{input('college', 'College or company', 'text', 'organization')}
          <fieldset><legend>What are you coming for?</legend>{config.events.map(e => <button key={e.id} type="button" aria-pressed={picks.includes(e.id)} className="chip" onClick={() => toggle(e.id)}>{e.name}</button>)}</fieldset>
          {state === 'error' && <p role="alert" className="err">That did not go through. Check your connection and send it again.</p>}
          <button type="submit" disabled={state === 'sending'} className="btn hot wide">{state === 'sending' ? 'Sending' : 'Register'}</button>
        </form>}
    </div>
  </dialog>
}
