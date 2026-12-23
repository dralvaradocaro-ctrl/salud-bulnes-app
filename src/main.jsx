import React from 'react'
import ReactDOM from 'react-dom/client'
import App from '@/App.jsx'
import '@/index.css'
import '@/styles/dark-contrast.css'
import db from '@/api/base44Client'

// Exponer el cliente real para que todos los archivos con
// `const db = globalThis.__B44_DB__ || { ...stub... }` usen el SDK real
globalThis.__B44_DB__ = db;

// Seleccionar la tipografía antes del primer render, también en Firefox.
const plataforma = navigator.userAgentData?.platform || navigator.platform || navigator.userAgent;
if (/win/i.test(plataforma)) document.documentElement.dataset.platform = 'windows';

ReactDOM.createRoot(document.getElementById('root')).render(
  <App />
)
