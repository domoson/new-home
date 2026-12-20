import {doubleStudy,doubleBikes} from './doubleStudy'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {doubleStudy && <aside className="double-study-menu" aria-label="Carport-Variante">
      <strong>Doppelcarport · Studie</strong><a href="?variante=doppelcarport" aria-current={doubleBikes?'page':undefined}>Auto + Räder</a><a href="?variante=doppelcarport&belegung=pkw" aria-current={!doubleBikes?'page':undefined}>2 Autos</a><a href="?">Zur Standardansicht</a>
    </aside>}
    <App />
  </StrictMode>,
)
