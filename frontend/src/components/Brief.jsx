import { useContext, useState } from 'react'
import { explain, previewPrompt } from '../api.js'
import { Language, useText } from '../i18n.js'

function Field({ id, label, ...props }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} {...props} />
    </div>
  )
}

function Pick({ id, label, values, names, ...props }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} {...props}>
        {values.map(({ value }) => (
          <option key={value} value={value}>
            {names[value]}
          </option>
        ))}
      </select>
    </div>
  )
}

export default function Brief({
  options,
  scenarios,
  scenario,
  settings,
  onChange,
  onScenario,
  onWrite,
  pending,
  live,
}) {
  const t = useText()
  const language = useContext(Language)
  const [prompt, setPrompt] = useState(null)
  const { message_type: kind } = settings
  const missing = kind === 'reponse' && !settings.received_message.trim()
  const limit = (type) =>
    type.value === 'invitation'
      ? options.accounts.find((a) => a.value === settings.account).invitation_max_chars
      : type.max_chars
  // Les exemples écrits dans la langue de l'interface d'abord.
  const examples = [...scenarios].sort(
    (a, b) => (b.settings.language === language) - (a.settings.language === language),
  )

  const update = (field) => (event) => {
    setPrompt(null)
    onChange({ ...settings, [field]: event.target.value })
  }
  const showPrompt = async (event) => {
    if (!event.target.open || prompt) return
    try {
      setPrompt((await previewPrompt(settings)).system_prompt)
    } catch (err) {
      setPrompt(explain(err, t))
    }
  }

  return (
    <section className="brief" aria-label={t.brief}>
      <div className="field start">
        <label htmlFor="example">{t.example}</label>
        <select
          id="example"
          value={scenario?.id ?? ''}
          onChange={(event) => onScenario(scenarios.find((s) => s.id === event.target.value) ?? null)}
        >
          <option value="">{t.blank}</option>
          {examples.map((s) => (
            <option key={s.id} value={s.id}>
              {language === 'en' ? s.title_en : s.title}
            </option>
          ))}
        </select>
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault()
          onWrite()
        }}
      >
        <fieldset className="kinds">
          <legend>{t.kind}</legend>
          <div>
            {options.message_types.map((type) => (
              <label key={type.value}>
                <input
                  type="radio"
                  name="kind"
                  value={type.value}
                  checked={type.value === kind}
                  onChange={update('message_type')}
                />
                <span>{t.kinds[type.value]}</span>
                <small>{t.atMost(limit(type).toLocaleString(t.locale))}</small>
              </label>
            ))}
          </div>
        </fieldset>

        {kind === 'invitation' && (
          <Pick
            id="account"
            label={t.account}
            values={options.accounts}
            names={t.accounts}
            value={settings.account}
            onChange={update('account')}
          />
        )}
        {kind === 'reponse' && (
          <Field
            id="received"
            label={t.received}
            rows={4}
            maxLength={4000}
            required
            placeholder={t.receivedHint}
            value={settings.received_message}
            onChange={update('received_message')}
          />
        )}
        <Field
          id="recipient"
          label={kind === 'post' ? t.readers : t.recipient}
          rows={3}
          maxLength={2000}
          placeholder={t.recipientHint}
          value={settings.recipient}
          onChange={update('recipient')}
        />
        <Field
          id="goal"
          label={t.goal}
          rows={2}
          maxLength={1000}
          placeholder={t.goalHint}
          value={settings.goal}
          onChange={update('goal')}
        />
        <div className="pair">
          <Pick
            id="tone"
            label={t.tone}
            values={options.tones}
            names={t.tones}
            value={settings.tone}
            onChange={update('tone')}
          />
          <Pick
            id="language"
            label={t.writtenIn}
            values={options.languages}
            names={t.languages}
            value={settings.language}
            onChange={update('language')}
          />
        </div>

        <button className="write" disabled={pending || missing || !live}>
          {pending ? t.writing : t.write}
        </button>
        <p className="hint" role="status">
          {live === false ? t.offline : missing ? t.needReceived : t.privacy}
        </p>
      </form>

      <details key={JSON.stringify(settings)} onToggle={showPrompt}>
        <summary>{t.prompt}</summary>
        <pre lang="fr">{prompt ?? t.loading}</pre>
      </details>
    </section>
  )
}
