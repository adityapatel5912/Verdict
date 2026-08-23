import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { api } from './api'

// Global Watchdog Client Error Telemetry
window.addEventListener('error', (event) => {
  try {
    api.watchdogSendClientLog({
      level: 'ERROR',
      source: 'frontend',
      message: event.message || 'Uncaught browser script error',
      endpoint: window.location.pathname,
      stack: event.error?.stack || String(event.filename) + ':' + event.lineno,
      details: {
        lineno: event.lineno,
        colno: event.colno,
        filename: event.filename,
      },
    }).catch(() => {});
  } catch {
    // ignore
  }
});

window.addEventListener('unhandledrejection', (event) => {
  try {
    const reason = event.reason;
    api.watchdogSendClientLog({
      level: 'ERROR',
      source: 'frontend',
      message: `Unhandled promise rejection: ${reason?.message || reason}`,
      endpoint: window.location.pathname,
      stack: reason?.stack,
      details: {
        reason: String(reason),
      },
    }).catch(() => {});
  } catch {
    // ignore
  }
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// PWA: register service worker in production builds only
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* unsupported — app works without SW */
    })
  })
}
