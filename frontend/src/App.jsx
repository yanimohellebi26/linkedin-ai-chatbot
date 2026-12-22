import { useEffect, useState } from 'react'
import { Alert, Badge, Col, Container, Navbar, Row, Spinner } from 'react-bootstrap'
import { getHealth, getOptions, sendChat } from './api.js'
import ChatPanel from './components/ChatPanel.jsx'
import SettingsPanel from './components/SettingsPanel.jsx'
import './App.css'

const DEFAULT_SETTINGS = {
  message_type: 'invitation',
  account: 'gratuit',
  tone: 'professionnel',
  language: 'fr',
  recipient: '',
  goal: '',
  received_message: '',
}

function App() {
  const [options, setOptions] = useState(null)
  const [health, setHealth] = useState(null)
  const [loadError, setLoadError] = useState(null)
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [messages, setMessages] = useState([])
  const [pending, setPending] = useState(false)
  const [chatError, setChatError] = useState(null)

  useEffect(() => {
    Promise.all([getOptions(), getHealth()])
      .then(([opts, h]) => {
        setOptions(opts)
        setHealth(h)
      })
      .catch((err) => setLoadError(err.message))
  }, [])

  // Renvoie true si le brouillon est arrivé. En cas d'échec, la demande est
  // retirée du fil (ChatPanel la remet dans la zone de saisie).
  const send = async (content) => {
    const history = [...messages, { role: 'user', content }]
    setMessages(history)
    setPending(true)
    setChatError(null)
    try {
      const data = await sendChat(settings, history)
      setMessages([
        ...history,
        {
          role: 'assistant',
          content: data.reply,
          meta: {
            chars: data.chars,
            max_chars: data.max_chars,
            within_limit: data.within_limit,
            model: data.model,
          },
        },
      ])
      return true
    } catch (err) {
      setMessages(messages)
      setChatError(err.message)
      return false
    } finally {
      setPending(false)
    }
  }

  const reset = () => {
    setMessages([])
    setChatError(null)
  }

  const missingReceivedMessage =
    settings.message_type === 'reponse' && !settings.received_message.trim()

  return (
    <>
      <Navbar expand={false} bg="white" className="border-bottom shadow-sm">
        <Container fluid="lg">
          <Navbar.Brand className="fw-semibold">
            <span className="brand-mark">in</span> LinkedIn AI Chatbot
          </Navbar.Brand>
          {health && (
            <Badge bg={health.llm_configured ? 'success' : 'secondary'}>
              {health.llm_configured ? `LLM : ${health.model}` : 'LLM non configuré'}
            </Badge>
          )}
        </Container>
      </Navbar>

      <Container fluid="lg" className="py-4">
        {loadError && (
          <Alert variant="danger">
            Impossible de joindre le backend ({loadError}). Lancez-le avec{' '}
            <code>uvicorn api.main:app --reload</code> depuis <code>backend/</code>.
          </Alert>
        )}
        {!options && !loadError && (
          <div className="text-center my-5">
            <Spinner />
          </div>
        )}
        {options && (
          <Row className="g-4">
            <Col lg={4}>
              <SettingsPanel options={options} settings={settings} onChange={setSettings} />
            </Col>
            <Col lg={8}>
              <ChatPanel
                messages={messages}
                onSend={send}
                onReset={reset}
                pending={pending}
                error={chatError}
                llmConfigured={health?.llm_configured ?? false}
                missingReceivedMessage={missingReceivedMessage}
              />
            </Col>
          </Row>
        )}
      </Container>
    </>
  )
}

export default App
