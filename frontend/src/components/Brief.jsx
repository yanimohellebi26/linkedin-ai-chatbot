import { useState } from 'react'
import { previewPrompt } from '../api.js'

const REPO = 'https://github.com/yanimohellebi26/linkedin-ai-chatbot'
const KINDS = {
  invitation: 'une demande de connexion',
  relance: 'un message de relance',
  reponse: 'une réponse à un message',
  post: 'une publication',
}

function Choice({ label, value, onChange, children }) {
  return (
    <select className="choice" aria-label={label} value={value} onChange={onChange}>
      {children}
    </select>
  )
}

function Field({ id, label, ...props }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} {...props} />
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
  const [prompt, setPrompt] = useState(null)
  const { message_type: kind } = settings
  const max =
    kind === 'invitation'
      ? options.accounts.find((a) => a.value === settings.account).invitation_max_chars
      : options.message_types.find((t) => t.value === kind).max_chars
  const missing = kind === 'reponse' && !settings.received_message.trim()

  const update = (field) => (event) => {
    setPrompt(null)
    onChange({ ...settings, [field]: event.target.value })
  }
  const showPrompt = async (event) => {
    if (!event.target.open || prompt) return
    try {
      setPrompt((await previewPrompt(settings)).system_prompt)
    } catch (err) {
      setPrompt(err.message)
    }
  }

  return (
    <section className="brief" aria-label="Votre demande">
      <header>
        <h1>LinkedIn AI Chatbot</h1>
        <a href={REPO}>Code source</a>
      </header>

      <form
        onSubmit={(event) => {
          event.preventDefault()
          onWrite()
        }}
      >
        <p className="sentence">
          J'écris{' '}
          <Choice label="Type de texte" value={kind} onChange={update('message_type')}>
            {options.message_types.map((t) => (
              <option key={t.value} value={t.value}>
                {KINDS[t.value]}
              </option>
            ))}
          </Choice>{' '}
          en{' '}
          <Choice label="Langue" value={settings.language} onChange={update('language')}>
            {options.languages.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label.toLowerCase()}
              </option>
            ))}
          </Choice>
          , sur un ton{' '}
          <Choice label="Ton" value={settings.tone} onChange={update('tone')}>
            {options.tones.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label.toLowerCase()}
              </option>
            ))}
          </Choice>
          {kind === 'invitation' && (
            <>
              , depuis un{' '}
              <Choice label="Compte LinkedIn" value={settings.account} onChange={update('account')}>
                {options.accounts.map((a) => (
                  <option key={a.value} value={a.value}>
                    {a.label.replace('Compte', 'compte')}
                  </option>
                ))}
              </Choice>
            </>
          )}
          . {max.toLocaleString('fr-FR')} caractères au plus.
        </p>

        {kind === 'reponse' && (
          <Field
            id="received"
            label="Le message reçu"
            rows={4}
            maxLength={4000}
            required
            placeholder="Collez ici le message auquel vous répondez."
            value={settings.received_message}
            onChange={update('received_message')}
          />
        )}
        <Field
          id="recipient"
          label={kind === 'post' ? 'Qui doit le lire ?' : 'À qui ?'}
          rows={3}
          maxLength={2000}
          placeholder="Son poste, son entreprise, ce que vous avez en commun."
          value={settings.recipient}
          onChange={update('recipient')}
        />
        <Field
          id="goal"
          label="Dans quel but ?"
          rows={2}
          maxLength={1000}
          placeholder="Proposer un échange, remercier, annoncer un projet."
          value={settings.goal}
          onChange={update('goal')}
        />

        <button className="write" disabled={pending || missing || !live}>
          {pending ? 'Rédaction en cours' : 'Écrire le brouillon'}
        </button>
        {live === false && (
          <p className="hint">
            Aucun modèle n'est joignable pour l'instant. Les exemples ci-dessous restent consultables.
          </p>
        )}
        {missing && <p className="hint">Collez d'abord le message reçu.</p>}
      </form>

      <div className="examples">
        <label htmlFor="example">Partir d'un exemple fictif</label>
        <select
          id="example"
          value={scenario?.id ?? ''}
          onChange={(event) => onScenario(scenarios.find((s) => s.id === event.target.value) ?? null)}
        >
          <option value="">Page blanche</option>
          {scenarios.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title}
            </option>
          ))}
        </select>
      </div>

      <details key={JSON.stringify(settings)} onToggle={showPrompt}>
        <summary>Voir la consigne envoyée au modèle</summary>
        <pre>{prompt ?? 'Chargement…'}</pre>
      </details>
    </section>
  )
}
