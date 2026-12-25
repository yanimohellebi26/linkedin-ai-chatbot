// Chiffres de backend/evaluation/results/report.md (64 cas fictifs par consigne).
const REPORT =
  'https://github.com/yanimohellebi26/linkedin-ai-chatbot/blob/main/backend/evaluation/results/report.md'
const MEASURES = [
  { title: "Texte prêt à copier, sans préambule ni conseil", app: 64, plain: 0 },
  { title: 'Longueur demandée respectée', app: 64, plain: 41 },
  {
    title: 'Aucun fait inventé, selon le même modèle utilisé comme juge',
    app: 52,
    plain: 44,
    note: "L'écart peut venir du hasard. Un modèle qui juge ses propres textes peut être indulgent : sur 32 textes, une relecture par un autre agent IA trouve davantage d'inventions que lui. Relisez toujours le texte.",
  },
]

function Tally({ label, value }) {
  return (
    <div className="tally">
      <p>
        {label} <strong>{value} sur 64</strong>
      </p>
      <div aria-hidden="true">
        {Array.from({ length: 64 }, (_, i) => (
          <i key={i} className={i < value ? 'on' : undefined} />
        ))}
      </div>
    </div>
  )
}

export default function Evidence({ model }) {
  return (
    <section className="evidence">
      <h2>Ce que la consigne change, mesuré sur 64 demandes</h2>
      <p className="lead">
        Les mêmes demandes fictives ont été envoyées à <code>{model}</code> avec la consigne de cette
        application, puis avec une consigne d'une ligne.
      </p>
      <div className="measures">
        {MEASURES.map((m) => (
          <article key={m.title}>
            <h3>{m.title}</h3>
            <Tally label="Cette application" value={m.app} />
            <Tally label="Une ligne" value={m.plain} />
            {m.note && <p>{m.note}</p>}
          </article>
        ))}
      </div>
      <p className="foot">
        <a href={REPORT}>Lire le rapport et ses limites</a>
        <span>
          L'outil ne se connecte pas à LinkedIn et n'est pas affilié à LinkedIn. Votre demande est
          envoyée au modèle de Google ; n'y mettez rien de confidentiel.
        </span>
      </p>
    </section>
  )
}
