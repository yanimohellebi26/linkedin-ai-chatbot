import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'bootstrap/dist/css/bootstrap.min.css'
import './index.css'

// VITE_DEMO=1 (build de la démo publique) remplace l'application par la
// relecture de réponses enregistrées. La condition est résolue au build :
// chaque version n'embarque que son propre code.
const loadRoot =
  import.meta.env.VITE_DEMO === '1'
    ? () => import('./demo/DemoApp.jsx')
    : () => import('./App.jsx')

loadRoot().then((module) => {
  const Root = module.default
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <Root />
    </StrictMode>,
  )
})
