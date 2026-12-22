import { useState } from 'react'
import { Badge, Button } from 'react-bootstrap'

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setCopied(false)
    }
  }
  return (
    <Button variant="link" size="sm" className="p-0" onClick={copy}>
      {copied ? 'Copié' : 'Copier'}
    </Button>
  )
}

function Message({ message }) {
  const isUser = message.role === 'user'
  return (
    <div className={`d-flex mb-3 ${isUser ? 'justify-content-end' : ''}`}>
      <div className={`bubble ${isUser ? 'bubble-user' : 'bubble-assistant'}`}>
        <div className="bubble-text">{message.content}</div>
        {!isUser && message.meta && (
          <div className="d-flex align-items-center gap-2 mt-2 small">
            <Badge bg={message.meta.within_limit ? 'success' : 'danger'}>
              {message.meta.chars} / {message.meta.max_chars} car.
            </Badge>
            <span className="text-muted">{message.meta.model}</span>
            <span className="ms-auto">
              <CopyButton text={message.content} />
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

export default Message
