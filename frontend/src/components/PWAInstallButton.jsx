
// import { useEffect, useState } from 'react'
// import { Download } from 'lucide-react'

// export default function PWAInstallButton() {
//   const [installPrompt, setInstallPrompt] = useState(null)
//   const [installed, setInstalled] = useState(false)

//   useEffect(() => {
//     const handleBeforeInstall = (event) => {
//       event.preventDefault()
//       setInstallPrompt(event)
//     }

//     const handleInstalled = () => {
//       setInstalled(true)
//       setInstallPrompt(null)
//     }

//     window.addEventListener('beforeinstallprompt', handleBeforeInstall)
//     window.addEventListener('appinstalled', handleInstalled)

//     // Check whether already running as an installed app
//     if (window.matchMedia('(display-mode: standalone)').matches) {
//       setInstalled(true)
//     }

//     return () => {
//       window.removeEventListener('beforeinstallprompt', handleBeforeInstall)
//       window.removeEventListener('appinstalled', handleInstalled)
//     }
//   }, [])

//   const handleInstall = async () => {
//     if (!installPrompt) {
//       alert(
//         'Installation is not available yet. Please check Chrome PWA installability.'
//       )
//       return
//     }

//     await installPrompt.prompt()
//     const result = await installPrompt.userChoice

//     if (result.outcome === 'accepted') {
//       setInstallPrompt(null)
//     }
//   }

//   if (installed) return null

//   return (
//     <button
//       type="button"
//       className="pwa-install-button"
//       onClick={handleInstall}
//     >
//       <Download size={18} />
//       Install App
//     </button>
//   )
// }
