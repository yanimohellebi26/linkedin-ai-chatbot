import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/atkinson-hyperlegible-next/wght.css'
import './index.css'
import App from './App.jsx'
import { initialLanguage } from './i18n.js'

const saved = (key) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App
      startLanguage={initialLanguage(window.location.search, saved('langue'), navigator.language)}
      startTheme={saved('theme') === 'light' ? 'light' : 'dark'}
    />
  </StrictMode>,
)
