import { useEffect, useRef, useState } from 'react'
import { getHealth, sendChat } from './api.js'
import Brief from './components/Brief.jsx'
import Evidence from './components/Evidence.jsx'
import Sheet from './components/Sheet.jsx'
import recording from './demo/recordings.json'
import { fill } from './text.js'

const FIRST_REQUEST = 'Rédige une première version.'
const { scenarios, options } = recording

const recorded = (scenario) =>
  scenario.turns.map(({ request, reply, max_chars: max }) => ({
    request,
    text: reply,
    max,
    live: false,
  }))

export default function App() {
  const [scenario, setScenario] = useState(scenarios[0])
  const [settings, setSettings] = useState(scenarios[0].settings)
  const [versions, setVersions] = useState(() => recorded(scenarios[0]))
  const [current, setCurrent] = useState(versions.length - 1)
  const [pending, setPending] = useState(null)
  const [error, setError] = useState(null)
  const [live, setLive] = useState(null)
  const sheet = useRef(null)

  useEffect(() => {
    getHealth()
      .then((health) => setLive(health.llm_configured))
      .catch(() => setLive(false))
  }, [])

  const isExample = scenario && settings === scenario.settings

  const openScenario = (next) => {
    const list = next ? recorded(next) : []
    setScenario(next)
    setSettings(next ? next.settings : { ...settings, recipient: '', goal: '', received_message: '' })
    setVersions(list)
    setCurrent(list.length - 1)
    setError(null)
  }

  // Écrit une version à partir de `base` (les versions jusqu'à celle affichée).
  const write = async (request, base) => {
    setPending(request)
    setError(null)
    if (window.innerWidth < 960) sheet.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    const history = base.flatMap((v) => [
      { role: 'user', content: v.request },
      { role: 'assistant', content: v.text },
    ])
    try {
      const data = await sendChat(settings, [...history, { role: 'user', content: request }])
      setVersions([...base, { request, text: data.reply, max: data.max_chars, live: true }])
      setCurrent(base.length)
      return true
    } catch (err) {
      setError(err.message)
      return false
    } finally {
      setPending(null)
    }
  }

  return (
    <>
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
          onSelect={setCurrent}
          onFill={(hole, value) =>
            setVersions(versions.map((v) => ({ ...v, text: fill(v.text, hole, value) })))
          }
          onRefine={(request) => write(request, versions.slice(0, current + 1))}
          pending={pending}
          error={error}
          onReplay={isExample && !versions.some((v) => !v.live) ? () => openScenario(scenario) : null}
          live={live}
          firstRequest={FIRST_REQUEST}
          recordedOn={recording.recorded_on}
        />
      </main>
      <Evidence model={recording.model} />
    </>
  )
}
