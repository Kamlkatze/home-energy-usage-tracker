import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './index.css'

// Retry once per tab session when a deployment invalidated a lazy chunk.
// Leaving later failures untouched avoids an automatic reload loop.
const PRELOAD_RELOAD_KEY = 'vite:preload-error-reloaded'
window.addEventListener('vite:preloadError', (event) => {
  if (window.sessionStorage.getItem(PRELOAD_RELOAD_KEY)) return
  event.preventDefault()
  window.sessionStorage.setItem(PRELOAD_RELOAD_KEY, 'true')
  window.location.reload()
})

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)