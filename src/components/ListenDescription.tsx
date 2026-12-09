import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import type { Product } from '@/types'
import ProductImage from './ProductImage'
import Icon from './Icon'
import { mmss, speechChunks, speechSeconds } from '@/utils/speech'

interface Props {
  product: Product
  /** Texto a leer (ver productSpeech). */
  text: string
  /** Id de la sección con la descripción, para «Leer descripción». */
  readTargetId: string
}

type Status = 'idle' | 'playing' | 'paused'

/** Voz en español del equipo: primero Chile, luego Latinoamérica, luego cualquiera. */
function pickVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  const es = voices.filter((v) => v.lang.toLowerCase().startsWith('es'))
  const by = (re: RegExp) => es.find((v) => re.test(v.lang))
  return by(/^es[-_]cl/i) ?? by(/^es[-_](419|us|mx|ar|co|pe)/i) ?? es.find((v) => v.localService) ?? es[0]
}

/**
 * «Escuchar descripción general»: lee la ficha con la voz del navegador
 * (Web Speech API, sin servidor ni costo). Reproductor flotante con pausa,
 * avance, «Leer descripción» y cerrar. Si el equipo no tiene voz en español,
 * el botón no aparece. La duración es estimada: el navegador no la informa.
 */
export default function ListenDescription({ product, text, readTargetId }: Props) {
  const [supported, setSupported] = useState(false)
  const [voice, setVoice] = useState<SpeechSynthesisVoice | undefined>()
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState<Status>('idle')
  const [chunk, setChunk] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  // Cada lectura nueva sube el turno: los avisos de una lectura cancelada se ignoran.
  const turn = useRef(0)

  const chunks = useMemo(() => speechChunks(text), [text])
  const durations = useMemo(() => chunks.map(speechSeconds), [chunks])
  const total = durations.reduce((a, b) => a + b, 0)
  const startOf = (i: number) => durations.slice(0, i).reduce((a, b) => a + b, 0)

  // Soporte y voces (las voces llegan tarde en Chrome: evento voiceschanged).
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    const synth = window.speechSynthesis
    const load = () => {
      const voices = synth.getVoices()
      if (!voices.length) { setSupported(true); return } // aún cargando: se usa lang es-CL
      const v = pickVoice(voices)
      setVoice(v)
      setSupported(!!v)
    }
    load()
    synth.addEventListener('voiceschanged', load)
    return () => synth.removeEventListener('voiceschanged', load)
  }, [])

  const stop = () => {
    turn.current++
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel()
  }

  // Otro producto o salir de la ficha: se corta la lectura.
  useEffect(() => {
    stop()
    setStatus('idle'); setChunk(0); setElapsed(0); setOpen(false)
    return stop
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text])

  const playFrom = (i: number) => {
    stop()
    const my = turn.current
    const synth = window.speechSynthesis
    const speak = (k: number) => {
      if (my !== turn.current) return
      if (k >= chunks.length) {
        // Terminó la lectura: el reproductor se cierra solo.
        setStatus('idle'); setChunk(0); setElapsed(0); setOpen(false)
        return
      }
      setChunk(k)
      setElapsed(startOf(k))
      const u = new SpeechSynthesisUtterance(chunks[k])
      u.lang = voice?.lang ?? 'es-CL'
      if (voice) u.voice = voice
      u.rate = 1
      u.onend = () => speak(k + 1)
      u.onerror = (e) => {
        if (e.error === 'interrupted' || e.error === 'canceled') return
        if (my === turn.current) setStatus('idle')
      }
      synth.speak(u)
    }
    setOpen(true)
    setStatus('playing')
    speak(i)
  }

  // Avance estimado dentro del trozo que se está leyendo.
  useEffect(() => {
    if (status !== 'playing') return
    const t = setInterval(() => {
      setElapsed((e) => Math.min(e + 0.25, startOf(chunk + 1) - 0.1))
    }, 250)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, chunk])

  // Pausa = cortar y recordar el trozo (pause/resume del navegador falla en varios celulares).
  const pause = () => { stop(); setStatus('paused'); setElapsed(startOf(chunk)) }
  const toggle = () => {
    if (status === 'playing') pause()
    else playFrom(status === 'paused' ? chunk : 0)
  }
  const close = () => { stop(); setStatus('idle'); setChunk(0); setElapsed(0); setOpen(false) }
  const seek = (e: MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const target = ((e.clientX - r.left) / r.width) * total
    let k = 0
    while (k < chunks.length - 1 && startOf(k + 1) <= target) k++
    playFrom(k)
  }
  const readDesc = () => document.getElementById(readTargetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  if (!supported || !chunks.length) return null
  const pct = total ? Math.min(100, (elapsed / total) * 100) : 0

  return (
    <>
      <button className="listen" onClick={() => (open && status !== 'idle' ? toggle() : playFrom(0))} aria-label="Escuchar descripción general del producto">
        <Icon name="speaker" /> Escuchar descripción general <span className="listen__time">{mmss(total)}</span>
      </button>

      {open && createPortal(
        <div className="lplayer" role="region" aria-label="Reproductor de la descripción">
          <div className="lplayer__media"><ProductImage product={product} className="lplayer__img" /></div>
          <div className="lplayer__body">
            <div className="lplayer__top">
              <span className="lplayer__title">{product.name}</span>
              <button className="lplayer__btn" onClick={toggle} aria-label={status === 'playing' ? 'Pausar' : 'Reproducir'}>
                <Icon name={status === 'playing' ? 'pause' : 'play'} />
              </button>
              <button className="lplayer__btn lplayer__btn--close" onClick={close} aria-label="Cerrar reproductor"><Icon name="close" /></button>
            </div>
            <div className="lplayer__bottom">
              <button className="lplayer__read" onClick={readDesc}>Leer descripción</button>
              <span className="lplayer__t">{mmss(elapsed).padStart(5, '0')}</span>
              <div className="lplayer__bar" onClick={seek} role="slider" aria-label="Avance" aria-valuemin={0} aria-valuemax={Math.round(total)} aria-valuenow={Math.round(elapsed)} tabIndex={-1}>
                <span className="lplayer__fill" style={{ width: `${pct}%` }} />
                <span className="lplayer__knob" style={{ left: `${pct}%` }} />
              </div>
              <span className="lplayer__t">{mmss(total).padStart(5, '0')}</span>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}
