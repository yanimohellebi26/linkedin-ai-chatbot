import { useEffect, useRef, useState } from 'react'
import { explain, getHealth, sendChat } from './api.js'
import Brief from './components/Brief.jsx'
import Evidence from './components/Evidence.jsx'
import Review from './components/Review.jsx'
import Sheet from './components/Sheet.jsx'
import recording from './demo/recordings.json'
import { Language, UI } from './i18n.js'
import { fill } from './text.js'

// Demandes envoyées au modèle, toujours en français comme la consigne.
const FIRST_REQUEST = 'Rédige une première version.'
const MANUAL_REQUEST = "J'ai corrigé le texte moi-même."
const REPO = 'https://github.com/yanimohellebi26/linkedin-ai-chatbot'
const { scenarios, options } = recording

// Ce que le visiteur a lui-même donné : sert à repérer les faits ajoutés.
const given = (s) => [s.recipient, s.goal, s.received_message].join('\n')

const recorded = (scenario) =>
  scenario.turns.map(({ request, reply, max_chars: max }, i) => ({
    request,
    label: i === 0 ? 'first' : null,
    text: reply,
    max,
    source: given(scenario.settings),
    live: false,
  }))

const FIRST_EXAMPLE = { fr: 'relance-candidature', en: 'invitation-recruteur' }
const exampleFor = (language) => scenarios.find((s) => s.id === FIRST_EXAMPLE[language])

const store = (key, value) => {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Stockage refusé : le choix ne vaut que pour cette visite.
  }
}

export default function App({ startLanguage, startTheme }) {
  const [language, setLanguage] = useState(startLanguage)
  const [theme, setTheme] = useState(startTheme)
  const [scenario, setScenario] = useState(() => exampleFor(startLanguage))
  const [settings, setSettings] = useState(() => scenario.settings)
  const [versions, setVersions] = useState(() => recorded(scenario))
  const [current, setCurrent] = useState(versions.length - 1)
  const [filled, setFilled] = useState([])
  const [marks, setMarks] = useState(true)
  const [pending, setPending] = useState(null)
  const [error, setError] = useState(null)
  const [live, setLive] = useState(null)
  const sheet = useRef(null)
  const t = UI[language]

  useEffect(() => {
    getHealth()
      .then((health) => setLive(health.llm_configured))
      .catch(() => setLive(false))
  }, [])

  useEffect(() => {
    document.documentElement.lang = language
    document.title = t.title
    document.querySelector('meta[name="description"]').content = t.description
  }, [language, t])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  const isExample = scenario && settings === scenario.settings
  const untouched = isExample && versions.every((v) => !v.live) && !filled.length

  const openScenario = (next, uiLanguage = language) => {
    const list = next ? recorded(next) : []
    setScenario(next)
    setSettings(
      next
        ? next.settings
        : { ...settings, language: uiLanguage, recipient: '', goal: '', received_message: '' },
    )
    setVersions(list)
    setCurrent(list.length - 1)
    setFilled([])
    setError(null)
  }

  const changeLanguage = (next) => {
    if (next === language) return
    setLanguage(next)
    store('langue', next)
    window.history.replaceState(null, '', `?lang=${next}`)
    // Un exemple pas encore modifié laisse la place à un exemple dans la langue choisie.
    if (untouched && !pending) openScenario(exampleFor(next), next)
  }

  const changeTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    store('theme', next)
  }

  const add = (base, version) => {
    setVersions([...base, version])
    setCurrent(base.length)
  }

  // Écrit une version à partir de `base` (les versions jusqu'à celle affichée).
  const write = async (request, base) => {
    const first = base.length === 0
    setPending({ first, request })
    setError(null)
    if (first) setFilled([])
    if (window.innerWidth < 860) sheet.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    const history = base.flatMap((v) => [
      { role: 'user', content: v.request },
      { role: 'assistant', content: v.text },
    ])
    try {
      const data = await sendChat(settings, [...history, { role: 'user', content: request }])
      add(base, {
        request,
        label: first ? 'first' : null,
        text: data.reply,
        max: data.max_chars,
        source: given(settings),
        live: true,
      })
      return true
    } catch (err) {
      setError(err)
      return false
    } finally {
      setPending(null)
    }
  }

  const version = versions[current]
  const upToNow = versions.slice(0, current + 1)
  // Les demandes de reprise, les corrections à la main et les champs remplis comptent aussi.
  const source = [
    version?.source,
    ...upToNow.map((v) => (v.label === 'hand' ? v.text : v.request)),
    ...filled,
  ].join('\n')

  return (
    <Language.Provider value={language}>
      <header className="bar">
        <h1>LinkedIn AI Chatbot</h1>
        <div className="languages" role="group" aria-label={t.uiLanguage}>
          {Object.keys(UI).map((l) => (
            <button
              key={l}
              type="button"
              lang={l}
              aria-pressed={l === language}
              onClick={() => changeLanguage(l)}
            >
              {l === 'fr' ? 'Français' : 'English'}
            </button>
          ))}
        </div>
        <button type="button" className="quiet" onClick={changeTheme}>
          {theme === 'dark' ? t.toLight : t.toDark}
        </button>
        <a className="quiet source" href={REPO}>
          {t.source}
        </a>
      </header>

      <main className="desk">
        <Brief
          options={options}
          scenarios={scenarios}
          scenario={isExample ? scenario : null}
          settings={settings}
          onChange={setSettings}
          onScenario={openScenario}
          onWrite={() => write(FIRST_REQUEST, [])}
          pending={pending !== null}
          live={live}
        />
        <Sheet
          ref={sheet}
          versions={versions}
          current={current}
          source={source}
          kind={settings.message_type}
          marks={marks}
          onSelect={setCurrent}
          onRefine={(request) => write(request, upToNow)}
          onEdit={(text) => add(upToNow, { ...version, request: MANUAL_REQUEST, label: 'hand', text })}
          pending={pending}
          error={error && explain(error, t)}
          live={live}
          recordedOn={scenario?.recorded_on}
        />
        {version && (
          <Review
            version={version}
            previous={versions[current - 1]}
            source={source}
            marks={marks}
            onMarks={setMarks}
            onFill={(hole, value) => {
              setFilled([...filled, value])
              setVersions(versions.map((v) => ({ ...v, text: fill(v.text, hole, value) })))
            }}
            hidden={pending !== null}
          />
        )}
      </main>
      <Evidence />
    </Language.Provider>
  )
}
