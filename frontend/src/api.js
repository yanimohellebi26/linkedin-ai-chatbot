// Appels à l'API FastAPI. En développement, Vite relaie /api vers le backend ;
// en ligne, l'API est sur la même origine. VITE_API_URL permet une autre adresse.
const BASE = import.meta.env.VITE_API_URL || ''

// `status` est nul quand le serveur n'a pas répondu.
class ApiError extends Error {
  constructor(status, detail, options) {
    super(detail ?? '', options)
    this.status = status
  }
}

// L'API écrit ses erreurs en français ; les autres langues partent du code.
export function explain(error, { errors }) {
  if (!error.status) return errors.network
  return errors[error.status] ?? ((!errors[502] && error.message) || errors.other(error.status))
}

async function request(path, body) {
  let response
  try {
    response = await fetch(`${BASE}${path}`, {
      ...(body && {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
      signal: AbortSignal.timeout(60_000),
    })
  } catch (cause) {
    throw new ApiError(null, null, { cause })
  }
  const data = await response.json().catch(() => null)
  if (!response.ok || !data) {
    const detail = Array.isArray(data?.detail)
      ? data.detail.map((d) => d.msg).join(' ; ')
      : data?.detail
    throw new ApiError(response.status, detail)
  }
  return data
}

export const getHealth = () => request('/api/health')
export const previewPrompt = (settings) => request('/api/prompt', { settings })
export const sendChat = (settings, messages) => request('/api/chat', { settings, messages })
