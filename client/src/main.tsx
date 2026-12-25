import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import CustomerPortal from './CustomerPortal'
import ErrorBoundary from './ErrorBoundary'

const application = window.location.pathname.startsWith('/customer')
  ? <CustomerPortal />
  : <App />

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>{application}</ErrorBoundary>
  </StrictMode>,
)
