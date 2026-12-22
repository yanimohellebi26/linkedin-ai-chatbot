import { useEffect, useRef, useState } from 'react'
import { Alert, Button, Card, Form, Spinner } from 'react-bootstrap'
import Message from './Message.jsx'

const FIRST_DRAFT = 'Rédige une première version.'

function ChatPanel({
  messages,
  onSend,
  onReset,
  pending,
  error,
  llmConfigured,
  missingReceivedMessage,
}) {
  const [draft, setDraft] = useState('')
  const endRef = useRef(null)

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ behavior: 'smooth' })
  }, [messages, pending])

  const submit = async (text) => {
    const content = text.trim()
    if (!content || pending || missingReceivedMessage) return
    setDraft('')
    const sent = await onSend(content)
    if (!sent && content !== FIRST_DRAFT) setDraft((current) => current || content)
  }

  const onKeyDown = (event) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault()
      submit(draft)
    }
  }

  return (
    <Card className="h-100 shadow-sm chat-card">
      <Card.Header className="d-flex align-items-center">
        <h2 className="h6 mb-0">Conversation</h2>
        <Button
          variant="outline-secondary"
          size="sm"
          className="ms-auto"
          onClick={onReset}
          disabled={messages.length === 0 || pending}
        >
          Nouvelle conversation
        </Button>
      </Card.Header>

      <Card.Body className="chat-body">
        {!llmConfigured && (
          <Alert variant="warning" className="small">
            Aucune clé d'API n'est configurée côté serveur : la génération est
            désactivée. Renseignez <code>OPENAI_API_KEY</code> dans{' '}
            <code>backend/.env</code>. Les réglages et l'aperçu du prompt
            restent utilisables.
          </Alert>
        )}
        {messages.length === 0 && (
          <div className="text-center text-muted my-5">
            <p className="mb-3">
              Décrivez le destinataire et l'objectif à gauche, puis demandez un
              brouillon. Vous pourrez ensuite l'affiner en conversant.
            </p>
            <Button
              onClick={() => submit(FIRST_DRAFT)}
              disabled={pending || !llmConfigured || missingReceivedMessage}
            >
              Générer un premier brouillon
            </Button>
            {missingReceivedMessage && (
              <p className="small mt-2 mb-0">
                Collez d'abord le message reçu dans les réglages.
              </p>
            )}
          </div>
        )}
        {messages.map((m, i) => (
          <Message key={i} message={m} />
        ))}
        {pending && (
          <div className="text-muted small">
            <Spinner size="sm" className="me-2" />
            Rédaction en cours…
          </div>
        )}
        {error && (
          <Alert variant="danger" className="small mt-2">
            {error}
          </Alert>
        )}
        <div ref={endRef} />
      </Card.Body>

      <Card.Footer>
        <Form
          onSubmit={(event) => {
            event.preventDefault()
            submit(draft)
          }}
          className="d-flex gap-2"
        >
          <Form.Control
            as="textarea"
            rows={2}
            aria-label="Votre message"
            placeholder="Ex. : plus court, mentionne notre rencontre au salon… (Ctrl+Entrée pour envoyer)"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onKeyDown}
          />
          <Button type="submit" disabled={pending || !draft.trim() || missingReceivedMessage}>
            Envoyer
          </Button>
        </Form>
      </Card.Footer>
    </Card>
  )
}

export default ChatPanel
