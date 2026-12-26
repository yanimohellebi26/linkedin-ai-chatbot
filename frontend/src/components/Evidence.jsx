import { useContext, useState } from 'react'
import quality from '../demo/quality.json'
import recording from '../demo/recordings.json'
import { Language, useText } from '../i18n.js'

const RESULTS = 'https://github.com/yanimohellebi26/linkedin-ai-chatbot/blob/main/backend/evaluation/results'
// Chiffres de results/report.md (64 cas fictifs par consigne) : application, une ligne.
const COUNTS = [
  [64, 0],
  [64, 41],
  [52, 44],
]
const CRITERIA = ['fidele', 'demande', 'envoyable']
const VARIANTS = ['application', 'ligne']

function Row({ label, values, total }) {
  const t = useText()
  return (
    <tr>
      <th scope="row">{label}</th>
      {values.map((value, i) => (
        <td key={i}>
          <span>{t.outOf(value, total)}</span>
          <i aria-hidden="true" style={{ '--part': value / total }} data-app={i === 0 || undefined} />
        </td>
      ))}
    </tr>
  )
}

function Table({ caption, children }) {
  const t = useText()
  return (
    <table>
      <caption>{caption}</caption>
      <thead>
        <tr>
          <td />
          <th scope="col">{t.app}</th>
          <th scope="col">{t.plain}</th>
        </tr>
      </thead>
      {children}
    </table>
  )
}

function Compare() {
  const t = useText()
  const language = useContext(Language)
  const cases = [...quality.cases].sort(
    (a, b) => (b.settings.language === language) - (a.settings.language === language),
  )
  const [id, setId] = useState(null)
  const shown = cases.find((c) => c.id === id) ?? cases.find((c) => c.settings.message_type === 'post')
  return (
    <div className="compare">
      <div className="field">
        <label htmlFor="case">{t.compare}</label>
        <select id="case" value={shown.id} onChange={(event) => setId(event.target.value)}>
          {cases.map((c) => (
            <option key={c.id} value={c.id}>
              {`${t.kinds[c.settings.message_type]}${t.colon}${c.settings.goal}`}
            </option>
          ))}
        </select>
      </div>
      <p>{shown.settings.recipient}</p>
      <div className="texts">
        {VARIANTS.map((variant) => {
          const { draft, scores } = shown.texts[variant]
          return (
            <article key={variant} data-app={variant === 'application' || undefined}>
              <h3>{variant === 'application' ? t.app : t.plain}</h3>
              <blockquote tabIndex={0} lang={shown.settings.language}>
                {draft}
              </blockquote>
              <dl>
                {CRITERIA.map((name) => (
                  <div key={name}>
                    <dt>{t.criteria[name]}</dt>
                    <dd>
                      Gemini {scores[0][name]}/2, Claude {scores[1][name]}/2
                    </dd>
                  </div>
                ))}
              </dl>
            </article>
          )
        })}
      </div>
    </div>
  )
}

export default function Evidence() {
  const t = useText()
  return (
    <section className="evidence">
      <div className="intro">
        <h2>{t.evidence}</h2>
        <p>{t.evidenceLead}</p>
        <p>{t.verdict}</p>
        <Table caption={t.measured}>
          <tbody>
            {COUNTS.map((values, i) => (
              <Row key={i} label={t.measures[i]} values={values} total={64} />
            ))}
          </tbody>
        </Table>
      </div>
      <div>
        <Table caption={t.judged}>
          {quality.results.map((result, judge) => (
            <tbody key={judge}>
              <tr className="judge">
                <th scope="rowgroup" colSpan={3}>
                  {t.judges[judge]}
                </th>
              </tr>
              {CRITERIA.map((name) => (
                <Row
                  key={name}
                  label={t.criteria[name]}
                  values={VARIANTS.map((v) => result[name].full[v])}
                  total={20}
                />
              ))}
            </tbody>
          ))}
        </Table>
      </div>
      <Compare />
      <footer>
        <a href={`${RESULTS}/report.md`}>{t.report64}</a>
        <a href={`${RESULTS}/quality.md`}>{t.report20}</a>
        <span>
          {recording.model}. {t.disclaimer}
        </span>
      </footer>
    </section>
  )
}
