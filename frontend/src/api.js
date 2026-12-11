// Appels au backend FastAPI. En développement, Vite relaie /api vers le
// backend ; en production, VITE_API_URL peut pointer vers une autre origine.
const BASE = import.meta.env.VITE_API_URL || ''

async function request(path, options = {}) {
  const response = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const detail = Array.isArray(data.detail)
      ? data.detail.map((d) => d.msg).join(' ; ')
      : data.detail
    throw new Error(detail || `Erreur HTTP ${response.status}`)
  }
  return data
}

export const getHealth = () => request('/api/health')

export const getOptions = () => request('/api/options')

export const previewPrompt = (settings) =>
  request('/api/prompt', { method: 'POST', body: JSON.stringify({ settings }) })

export const sendChat = (settings, messages) =>
  request('/api/chat', {
    method: 'POST',
    body: JSON.stringify({
      settings,
      messages: messages.map(({ role, content }) => ({ role, content })),
    }),
  })
