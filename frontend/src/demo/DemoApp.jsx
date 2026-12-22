import { useState } from 'react'
import { Alert, Badge, Button, Card, Col, Container, Form, Navbar, Row } from 'react-bootstrap'
import Message from '../components/Message.jsx'
import SettingsPanel from '../components/SettingsPanel.jsx'
import recording from './recordings.json'
import '../App.css'

// Démo publique en mode relecture : aucun backend, aucun appel à un LLM. Les
// réponses viennent de recordings.json, produit par backend/demo/record.py.

const REPO = 'https://github.com/yanimohellebi26/linkedin-ai-chatbot'
const { model, options, scenarios } = recording
const recordedOn = new Date(`${recording.recorded_on}T12:00:00`).toLocaleDateString('fr-FR', {
  dateStyle: 'long',
})

function DemoApp() {
  const [index, setIndex] = useState(0)
  const [shown, setShown] = useState(0)
  const { id, settings, system_prompt: systemPrompt, turns } = scenarios[index]

  const open = (next) => {
    setIndex(next)
    setShown(0)
  }

  const messages = turns.slice(0, shown).flatMap(({ request, reply, ...meta }) => [
    { role: 'user', content: request },
    { role: 'assistant', content: reply, meta: { ...meta, model } },
  ])
  const nextTurn = turns[shown]

  return (
    <>
      <Navbar expand={false} bg="white" className="border-bottom shadow-sm">
        <Container fluid="lg">
          <Navbar.Brand className="fw-semibold">
            <span className="brand-mark">in</span> LinkedIn AI Chatbot
          </Navbar.Brand>
          <Badge bg="secondary">Réponses enregistrées</Badge>
        </Container>
      </Navbar>

      <Container fluid="lg" as="main" className="py-4">
        <Alert variant="info" className="small">
          Cette démo rejoue des réponses de <strong>{model}</strong> enregistrées le{' '}
          {recordedOn}, au premier essai et sans retouche. Elle n'appelle aucun modèle.
          Personnes et entreprises sont fictives. Pour écrire vos propres textes,{' '}
          <Alert.Link href={REPO}>installez l'application</Alert.Link>.
        </Alert>

        <Form.Group className="mb-4" controlId="scenario">
          <Form.Label className="fw-semibold">Scénario</Form.Label>
          <Form.Select value={index} onChange={(event) => open(Number(event.target.value))}>
            {options.message_types.map((type) => (
              <optgroup key={type.value} label={type.label}>
                {scenarios.map((s, i) =>
                  s.settings.message_type === type.value ? (
                    <option key={s.id} value={i}>
                      {s.title}
                    </option>
                  ) : null,
                )}
              </optgroup>
            ))}
          </Form.Select>
        </Form.Group>

        <Row className="g-4">
          <Col lg={4}>
            <SettingsPanel
              key={id}
              options={options}
              settings={settings}
              readOnly
              loadPrompt={async () => ({ system_prompt: systemPrompt })}
            />
          </Col>
          <Col lg={8}>
            <Card className="h-100 shadow-sm">
              <Card.Header className="d-flex align-items-center">
                <h2 className="h6 mb-0">Conversation</h2>
                <Button
                  variant="outline-secondary"
                  size="sm"
                  className="ms-auto"
                  onClick={() => setShown(0)}
                  disabled={shown === 0}
                >
                  Recommencer
                </Button>
              </Card.Header>
              <Card.Body aria-live="polite">
                {shown === 0 && (
                  <p className="text-muted">
                    Les réglages de gauche décrivent le destinataire et l'objectif. Affichez
                    le premier brouillon, puis la demande d'affinage.
                  </p>
                )}
                {messages.map((message, i) => (
                  <Message key={`${id}-${i}`} message={message} />
                ))}
                <div className="text-center">
                  {nextTurn ? (
                    <Button data-testid="next" onClick={() => setShown(shown + 1)}>
                      {shown === 0 ? 'Afficher le premier brouillon' : `Affiner : « ${nextTurn.request} »`}
                    </Button>
                  ) : (
                    <Button
                      data-testid="next-scenario"
                      variant="outline-primary"
                      onClick={() => open((index + 1) % scenarios.length)}
                    >
                      Scénario suivant
                    </Button>
                  )}
                </div>
              </Card.Body>
            </Card>
          </Col>
        </Row>
      </Container>
    </>
  )
}

export default DemoApp
