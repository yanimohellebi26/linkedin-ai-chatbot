import { useMemo, useState } from 'react'
import { useText } from '../i18n.js'
import { REWRITTEN, holes, segments, unknowns } from '../text.js'

function Part({ part, ids, marked }) {
  if (part.hole)
    return (
      <label className="hole" htmlFor={ids.get(part.hole)}>
        {part.hole.slice(1, -1)}
      </label>
    )
  let node = part.text
  if (part.check) node = <span className="check">{node}</span>
  if (part.over) return <del>{node}</del>
  return part.isNew && marked ? <mark>{node}</mark> : node
}

function Editor({ text, onSave, onCancel }) {
  const t = useText()
  const [value, setValue] = useState(text)
  return (
    <form
      className="editor"
      onSubmit={(event) => {
        event.preventDefault()
        if (value.trim() && value !== text) onSave(value.trim())
        else onCancel()
      }}
    >
      <textarea
        autoFocus
        aria-label={t.editLabel}
        maxLength={6000}
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />
      <div>
        <button className="solid">{t.save}</button>
        <button type="button" className="quiet" onClick={onCancel}>
          {t.cancel}
        </button>
      </div>
    </form>
  )
}

export default function Sheet({
  ref,
  versions,
  current,
  source,
  kind,
  marks,
  onSelect,
  onRefine,
  onEdit,
  pending,
  error,
  live,
  recordedOn,
}) {
  const t = useText()
  const [request, setRequest] = useState('')
  const [editing, setEditing] = useState(null)
  const version = versions[current]
  const previous = versions[current - 1]
  const { parts, ratio } = useMemo(
    () =>
      version
        ? segments(version.text, {
            max: version.max,
            previous: previous?.text,
            checks: unknowns(version.text, source),
          })
        : { parts: [], ratio: 0 },
    [version, previous, source],
  )
  const ids = new Map(version ? holes(version.text).map((hole, i) => [hole, `hole-${i}`]) : [])
  const marked = marks && previous && ratio <= REWRITTEN
  const isEditing = version && editing === version

  const refine = async (text) => {
    const content = text.trim()
    if (!content || pending) return
    setEditing(null)
    setRequest('')
    if (!(await onRefine(content))) setRequest(content)
  }

  return (
    <section className="work" ref={ref} aria-label={t.draft}>
      {versions.length > 0 && (
        <nav className="versions" aria-label={t.versions}>
          {versions.map((v, i) => (
            <button
              key={i}
              type="button"
              aria-current={i === current || undefined}
              onClick={() => onSelect(i)}
            >
              <b>{i + 1}</b>
              <span>{v.label === 'first' ? t.firstDraft : v.label === 'hand' ? t.byHand : v.request}</span>
            </button>
          ))}
        </nav>
      )}

      <article className="sheet" data-pending={pending !== null || undefined}>
        {isEditing ? (
          <Editor
            text={version.text}
            onSave={(text) => {
              setEditing(null)
              onEdit(text)
            }}
            onCancel={() => setEditing(null)}
          />
        ) : version ? (
          <>
            <div
              key={`${current}-${versions.length}-${version.live}`}
              className="draft"
              data-size={version.max > 300 ? 'long' : 'short'}
              aria-live="polite"
            >
              {parts.map((part, i) => (
                <Part key={i} part={part} ids={ids} marked={marked} />
              ))}
            </div>
            <footer>
              <button type="button" className="quiet" onClick={() => setEditing(version)}>
                {t.edit}
              </button>
              {!version.live && recordedOn && (
                <span>
                  {t.recorded(
                    new Date(recordedOn).toLocaleDateString(t.locale, {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    }),
                  )}
                </span>
              )}
            </footer>
          </>
        ) : (
          <p className="blank">{t.empty}</p>
        )}
        {pending && (
          <p className="pending" role="status">
            {pending.first ? t.pendingFirst : t.pendingNext(pending.request)}
          </p>
        )}
      </article>

      {error && (
        <p className="error" role="alert">
          {error}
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
          <label htmlFor="request">{t.change}</label>
          <div>
            <input
              id="request"
              value={request}
              maxLength={600}
              placeholder={t.changeHint}
              onChange={(event) => setRequest(event.target.value)}
              disabled={!live}
            />
            <button className="solid" disabled={!live || pending !== null || !request.trim()}>
              {t.rewrite}
            </button>
          </div>
          <ul>
            {t.ideas[kind].map((idea) => (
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
