import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import './App.css'
import App from './App.jsx'
import AuthProvider from './hooks/AuthProvider.jsx'
import ToastProvider from './hooks/ToastProvider.jsx'
import { registerSW } from 'virtual:pwa-register'
// if (import.meta.env.PROD) {
  registerSW({ immediate: true })

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  </StrictMode>,
)
