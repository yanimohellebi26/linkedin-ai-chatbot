import { useMemo, useRef, useState } from 'react'
import { holes, length, segments } from '../text.js'

const IDEAS = {
  invitation: ['Plus direct', 'Termine par une question', 'Moins formel'],
  relance: ['Trois phrases au plus', 'Propose deux créneaux', 'Plus chaleureux'],
  reponse: ['Plus court', 'Propose un appel jeudi', 'Plus chaleureux'],
  post: ['500 caractères au plus', 'Sans émoji', 'Plus factuel'],
}

function Ruler({ count, max, note }) {
  const scale = Math.max(max, count)
  const over = count - max
  return (
    <div className="ruler" data-over={over > 0 || undefined}>
      <div className="track" style={{ '--step': `${(100 * max) / scale / 20}%` }}>
        <span className="fill" style={{ width: `${(100 * Math.min(count, max)) / scale}%` }} />
        {over > 0 && <span className="excess" style={{ width: `${(100 * over) / scale}%` }} />}
      </div>
      <p>
        <span>
          <strong>{count.toLocaleString('fr-FR')}</strong> sur {max.toLocaleString('fr-FR')} caractères
          {over > 0 && `, ${over} de trop`}
        </span>
        {note && <span>{note}</span>}
      </p>
    </div>
  )
}

function Hole({ text, onFill }) {
  const [editing, setEditing] = useState(false)
  const label = text.slice(1, -1)
  if (!editing)
    return (
      <button type="button" className="hole" onClick={() => setEditing(true)}>
        {label}
      </button>
    )
  return (
    <input
      className="hole"
      autoFocus
      aria-label={label}
      placeholder={label}
      onBlur={(event) => {
        setEditing(false)
        if (event.target.value.trim()) onFill(event.target.value)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.target.blur()
        if (event.key === 'Escape') setEditing(false)
      }}
    />
  )
}

function Copy({ text }) {
  const [state, setState] = useState('Copier le texte')
  return (
    <button
      type="button"
      className="copy"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
          setState('Texte copié')
        } catch {
          setState('Copie refusée par le navigateur')
        }
        setTimeout(() => setState('Copier le texte'), 1800)
      }}
    >
      {state}
    </button>
  )
}

export default function Sheet({
  ref,
  versions,
  current,
  onSelect,
  onFill,
  onRefine,
  pending,
  error,
  onReplay,
  live,
  firstRequest,
  recordedOn,
}) {
  const [request, setRequest] = useState('')
  const [marks, setMarks] = useState(true)
  const input = useRef(null)
  const version = versions[current]
  const previous = versions[current - 1]
  const { parts, ratio } = useMemo(
    () => (version ? segments(version.text, { max: version.max, previous: previous?.text }) : { parts: [], ratio: 0 }),
    [version, previous],
  )
  const rewritten = ratio > 0.75
  const showMarks = marks && previous && !rewritten
  const left = version ? holes(version.text).length : 0
  const kind = !version ? 'invitation' : version.max === 3000 ? 'post' : version.max === 800 ? 'relance' : 'invitation'

  const refine = async (text) => {
    const content = text.trim()
    if (!content || pending) return
    setRequest('')
    if (!(await onRefine(content))) setRequest(content)
  }

  return (
    <section className="work" ref={ref} aria-label="Brouillon">
      {versions.length > 0 && (
        <nav className="versions" aria-label="Versions du brouillon">
          {versions.map((v, i) => (
            <button
              key={i}
              type="button"
              aria-current={i === current || undefined}
              onClick={() => onSelect(i)}
            >
              <b>Version {i + 1}</b>
              <span>{v.request === firstRequest ? 'Premier jet' : v.request}</span>
            </button>
          ))}
        </nav>
      )}

      <article className="sheet" data-pending={pending !== null || undefined}>
        {version ? (
          <>
            <div
              key={`${current}-${versions.length}-${version.live}`}
              className="draft"
              data-size={version.max > 300 ? 'long' : 'short'}
              data-marks={showMarks || undefined}
              aria-live="polite"
            >
              {parts.map((p, i) =>
                p.hole ? (
                  <Hole
                    key={i}
                    text={p.hole}
                    onFill={(value) => onFill(p.hole, value)}
                  />
                ) : p.over ? (
                  <del key={i}>{p.text}</del>
                ) : p.isNew ? (
                  <mark key={i}>{p.text}</mark>
                ) : (
                  p.text
                ),
              )}
            </div>
            <footer>
              <Ruler
                count={length(version.text)}
                max={version.max}
                note={
                  version.live
                    ? null
                    : `Exemple enregistré le ${new Date(recordedOn).toLocaleDateString('fr-FR')}`
                }
              />
              <div className="actions">
                {previous && !rewritten && (
                  <label>
                    <input type="checkbox" checked={marks} onChange={() => setMarks(!marks)} />
                    Surligner les changements
                  </label>
                )}
                {previous && rewritten && <span>Texte presque entièrement réécrit</span>}
                {left > 0 && (
                  <span className="left">
                    {left > 1 ? `${left} informations à compléter` : '1 information à compléter'}
                  </span>
                )}
                <Copy text={version.text} />
              </div>
            </footer>
          </>
        ) : (
          <p className="blank">
            Dites à qui vous écrivez et dans quel but. Le brouillon s'affichera ici, avec sa longueur
            et les informations qu'il vous reste à compléter.
          </p>
        )}
        {pending !== null && (
          <p className="pending" role="status">
            {pending === firstRequest ? 'Le modèle écrit un premier jet' : `Reprise : ${pending}`}
          </p>
        )}
      </article>

      {error && (
        <p className="error" role="alert">
          {error}{' '}
          {onReplay && (
            <button type="button" onClick={onReplay}>
              Lire les versions enregistrées de cet exemple
            </button>
          )}
        </p>
      )}

      {version && (
        <form
          className="refine"
          onSubmit={(event) => {
            event.preventDefault()
            refine(request)
          }}
        >
          <label htmlFor="request">Que faut-il changer ?</label>
          <div>
            <input
              id="request"
              ref={input}
              value={request}
              maxLength={600}
              placeholder="Mentionne notre rencontre au salon"
              onChange={(event) => setRequest(event.target.value)}
              disabled={!live}
            />
            <button disabled={!live || pending !== null || !request.trim()}>Reprendre le texte</button>
          </div>
          <ul>
            {IDEAS[kind].map((idea) => (
              <li key={idea}>
                <button type="button" disabled={!live || pending !== null} onClick={() => refine(idea)}>
                  {idea}
                </button>
              </li>
            ))}
          </ul>
        </form>
      )}
    </section>
  )
}
