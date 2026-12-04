// import { Box } from 'lucide-react'

// /** Split-screen layout used by Login and Registration (PDF pages 1 and 3). */
// export default function AuthLayout({ children }) {
//   return (
//     <div className="auth-shell">
//       <section className="auth-brand">
//         <Box size={60} strokeWidth={2.2} />
//         <h1>Mothys</h1>
//         <p className="auth-brand-sub">Inventory Management</p>
//         <p className="auth-brand-text">Track products, units, entries, billing and stock in one place.</p>
//       </section>
//       <section className="auth-panel">
//         <div className="auth-card">{children}</div>
//       </section>
//     </div>
//   )
// }




// import PWAInstallButton from '../components/PWAInstallButton'

export default function AuthLayout({ children }) {
  return (
    <div className="auth-shell">
      <section className="auth-brand">
        <div className="auth-brand-logo-wrap">
          <img
            src="/icons/mothys-logo-wide.png"
            alt="Mothys Logo"
            className="auth-brand-logo"
            draggable="false"
          />
        </div>

        <h1>Mothys Application</h1>

        <div className="auth-brand-divider">
          <span />
        </div>

        <p className="auth-brand-tagline">
          EXCELLENCE IN EVERY DETAIL
        </p>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          {children}
        </div>
      </section>
    </div>
  )
}
