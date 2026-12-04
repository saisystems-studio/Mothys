import { useEffect, useState } from 'react'

export default function OfflineBanner() {
  const [online, setOnline] = useState(navigator.onLine)
  const [showBack, setShowBack] = useState(false)

  useEffect(() => {
    const goOnline = () => {
      setOnline(true)
      setShowBack(true)
      setTimeout(() => setShowBack(false), 3000) // hide "back online" after 3s
    }
    const goOffline = () => {
      setOnline(false)
      setShowBack(false)
    }
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    return () => {
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
    }
  }, [])

  if (online && !showBack) return null

  const style = {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 9999,
    padding: '8px 12px',
    textAlign: 'center',
    fontSize: '14px',
    fontWeight: 600,
    color: online ? '#065f46' : '#78350f',
    background: online ? '#d1fae5' : '#fef3c7',
    borderBottom: `1px solid ${online ? '#6ee7b7' : '#fcd34d'}`
  }

  return (
    <div style={style} role="status">
      {online
        ? 'Back online'
        : "You're offline. Changes can't be saved until the connection returns."}
    </div>
  )
}