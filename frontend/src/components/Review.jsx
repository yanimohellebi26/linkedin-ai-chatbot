import { useMemo, useState } from 'react'
import { useText } from '../i18n.js'
import { REWRITTEN, changes, holes, length, unknowns } from '../text.js'

function Copy({ text }) {
  const t = useText()
  const [state, setState] = useState('copy')
  return (
    <button
      type="button"
      className="solid copy"
      aria-live="polite"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
          setState('copied')
        } catch {
          setState('copyRefused')
        }
        setTimeout(() => setState('copy'), 1800)
      }}
    >
      {t[state]}
    </button>
  )
}

function Fill({ id, hole, onFill }) {
  const label = hole.slice(1, -1)
  const save = (event) => event.target.value.trim() && onFill(hole, event.target.value.trim())
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        autoComplete="off"
        onBlur={save}
        onKeyDown={(event) => event.key === 'Enter' && event.target.blur()}
      />
    </div>
  )
}

export default function Review({ version, previous, source, marks, onMarks, onFill, hidden }) {
  const t = useText()
  const { text, max } = version
  const count = length(text)
  const missing = holes(text)
  const toCheck = useMemo(() => [...new Set(unknowns(text, source).map((u) => u.text))], [text, source])
  const { passages, ratio } = useMemo(() => {
    if (!previous) return { passages: 0, ratio: 0 }
    const diff = changes(previous.text, text)
    const starts = diff.parts.filter((p, i) => p.isNew && !diff.parts[i - 1]?.isNew)
    return { passages: starts.length, ratio: diff.ratio }
  }, [previous, text])

  return (
    <aside className="review" aria-label={t.review} data-hidden={hidden || undefined}>
      <div>
        <h2>{t.review}</h2>

        <section className="count" data-over={count > max || undefined}>
          <h3>{t.length}</h3>
          <p>
            <strong>{count.toLocaleString(t.locale)}</strong> {t.lengthOf(max.toLocaleString(t.locale))}
            {count > max && <em>{t.over(count - max)}</em>}
          </p>
          <div aria-hidden="true">
            <i style={{ width: `${Math.min(100, (100 * count) / max)}%` }} />
          </div>
        </section>

        {missing.length > 0 && (
          <section className="fill">
            <h3>
              <span className="hole">{t.toFill}</span> {missing.length}
            </h3>
            {missing.map((hole, i) => (
              <Fill key={hole} id={`hole-${i}`} hole={hole} onFill={onFill} />
            ))}
            <p>{t.toFillHint}</p>
          </section>
        )}

        <section>
          <h3>
            <span className="check">{t.toCheck}</span> {toCheck.length}
          </h3>
          {toCheck.length > 0 && (
            <ul>
              {toCheck.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
          <p>{toCheck.length ? t.toCheckHint : t.toCheckNone}</p>
        </section>

        {previous && (
          <section>
            <h3>
              <mark>{t.changed}</mark> {ratio > REWRITTEN ? null : passages}
            </h3>
            {ratio > REWRITTEN ? (
              <p>{t.changedAll}</p>
            ) : (
              <label className="toggle">
                <input type="checkbox" checked={marks} onChange={() => onMarks(!marks)} />
                {t.showChanges}
              </label>
            )}
          </section>
        )}

        <Copy text={text} />
      </div>
    </aside>
  )
}
