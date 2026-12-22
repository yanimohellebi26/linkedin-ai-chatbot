import { useState } from 'react'
import { Button, Card, Form, Spinner } from 'react-bootstrap'
import { previewPrompt } from '../api.js'

// `readOnly` et `loadPrompt` servent à la démo, qui rejoue des réglages
// enregistrés sans backend.
function SettingsPanel({
  options,
  settings,
  onChange,
  readOnly = false,
  loadPrompt = previewPrompt,
}) {
  const [prompt, setPrompt] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const isInvitation = settings.message_type === 'invitation'
  const maxChars = isInvitation
    ? options.accounts.find((o) => o.value === settings.account)?.invitation_max_chars
    : options.message_types.find((o) => o.value === settings.message_type)?.max_chars

  const update = (field) => (event) => {
    onChange({ ...settings, [field]: event.target.value })
    setPrompt(null)
  }

  const togglePrompt = async () => {
    if (prompt !== null) {
      setPrompt(null)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const data = await loadPrompt(settings)
      setPrompt(data.system_prompt)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card className="h-100 shadow-sm">
      <Card.Header as="h2" className="h6 mb-0">
        Réglages du brouillon
      </Card.Header>
      <Card.Body>
        <Form as="fieldset" disabled={readOnly}>
          <Form.Group className="mb-3" controlId="message_type">
            <Form.Label>Type de texte</Form.Label>
            <Form.Select value={settings.message_type} onChange={update('message_type')}>
              {options.message_types.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Form.Select>
            <Form.Text>
              Longueur visée : {maxChars} caractères au plus.
            </Form.Text>
          </Form.Group>

          {isInvitation && (
            <Form.Group className="mb-3" controlId="account">
              <Form.Label>Compte LinkedIn</Form.Label>
              <Form.Select value={settings.account} onChange={update('account')}>
                {options.accounts.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label} ({o.invitation_max_chars} caractères)
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
          )}

          {settings.message_type === 'reponse' && (
            <Form.Group className="mb-3" controlId="received_message">
              <Form.Label>Message reçu</Form.Label>
              <Form.Control
                as="textarea"
                rows={4}
                maxLength={4000}
                required
                placeholder="Collez ici le message auquel vous répondez."
                value={settings.received_message}
                onChange={update('received_message')}
              />
            </Form.Group>
          )}

          <div className="d-flex gap-2 mb-3">
            <Form.Group className="flex-fill" controlId="tone">
              <Form.Label>Ton</Form.Label>
              <Form.Select value={settings.tone} onChange={update('tone')}>
                {options.tones.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
            <Form.Group className="flex-fill" controlId="language">
              <Form.Label>Langue</Form.Label>
              <Form.Select value={settings.language} onChange={update('language')}>
                {options.languages.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
          </div>

          <Form.Group className="mb-3" controlId="recipient">
            <Form.Label>Destinataire</Form.Label>
            <Form.Control
              as="textarea"
              rows={3}
              maxLength={2000}
              placeholder="Poste, entreprise, parcours, centres d'intérêt…"
              value={settings.recipient}
              onChange={update('recipient')}
            />
          </Form.Group>

          <Form.Group className="mb-3" controlId="goal">
            <Form.Label>Objectif</Form.Label>
            <Form.Control
              as="textarea"
              rows={2}
              maxLength={1000}
              placeholder="Proposer un échange, remercier, annoncer un projet…"
              value={settings.goal}
              onChange={update('goal')}
            />
          </Form.Group>
        </Form>

        <Button
          data-testid="toggle-prompt" variant="outline-secondary" size="sm" onClick={togglePrompt} disabled={loading}>
          {loading && <Spinner size="sm" className="me-2" />}
          {prompt === null ? 'Voir le prompt système' : 'Masquer le prompt système'}
        </Button>
        {error && <div className="text-danger small mt-2">{error}</div>}
        {prompt !== null && <pre className="prompt-preview mt-2">{prompt}</pre>}
      </Card.Body>
    </Card>
  )
}

export default SettingsPanel
