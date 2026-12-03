// import { useState } from 'react'
// import PasswordInput from './PasswordInput'
// import useAuth from '../hooks/useAuth'
// import useToast from '../hooks/useToast'
// import { changeMyPassword } from '../services/usersService'
// import { getErrorMessage } from '../services/api'

// const EMPTY = { current: '', next: '', confirm: '' }

// const FIELDS = [
//   ['current', 'Current Password', 'current-password'],
//   ['next', 'New Password', 'new-password'],
//   ['confirm', 'Confirm New Password', 'new-password'],
// ]

// export default function ChangePasswordCard() {
//   const { user } = useAuth()
//   const toast = useToast()
//   const [form, setForm] = useState(EMPTY)
//   const [error, setError] = useState('')
//   const [busy, setBusy] = useState(false)

//   if (user?.auth_provider !== 'NEXUS') return null

//   const handleSubmit = async (e) => {
//     e.preventDefault()

//     if (!form.current || !form.next || !form.confirm) {
//       return setError('Fill in all password fields.')
//     }

//     if (form.next !== form.confirm) {
//       return setError('New passwords do not match.')
//     }

//     setBusy(true)
//     setError('')

//     try {
//       await changeMyPassword(form.current, form.next)
//       toast.success('Password changed. Use the new password at your next login.')
//       setForm(EMPTY)
//     } catch (err) {
//       setError(getErrorMessage(err))
//     } finally {
//       setBusy(false)
//     }
//   }

//   return (
//     <form className="card stack" style={{ gap: 16 }} onSubmit={handleSubmit} noValidate>
//       <strong>Change Password</strong>

//       {error && <div className="form-error">{error}</div>}

//       {FIELDS.map(([key, label, autoComplete]) => (
//         <div className="field" key={key}>
//           <label htmlFor={`cp-${key}`}>{label}</label>
//           <PasswordInput
//             id={`cp-${key}`}
//             value={form[key]}
//             autoComplete={autoComplete}
//             onChange={(e) => {
//               const { value } = e.target
//               setForm((f) => ({ ...f, [key]: value }))
//             }}
//           />
//         </div>
//       ))}

//       <div className="form-actions">
//         <button type="submit" className="btn btn-primary" disabled={busy}>
//           {busy && <span className="spinner" />}
//           Change Password
//         </button>
//       </div>
//     </form>
//   )
// }




import { useState } from 'react'
import PasswordInput from './PasswordInput'
import useAuth from '../hooks/useAuth'
import useToast from '../hooks/useToast'
import { changeMyPassword } from '../services/usersService'
import { getErrorMessage } from '../services/api'

const EMPTY = { current: '', next: '', confirm: '' }

const FIELDS = [
  ['current', 'Current Password', 'current-password'],
  ['next', 'New Password', 'new-password'],
  ['confirm', 'Confirm New Password', 'new-password'],
]

export default function ChangePasswordCard() {
  const { user, logout } = useAuth()
  const toast = useToast()
  const [form, setForm] = useState(EMPTY)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (user?.auth_provider !== 'NEXUS') return null

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!form.current || !form.next || !form.confirm) {
      return setError('Fill in all password fields.')
    }

    if (form.next !== form.confirm) {
      return setError('New passwords do not match.')
    }

    if (form.current === form.next) {
      return setError('New password must be different.')
    }

    setBusy(true)
    setError('')

    try {
      await changeMyPassword(form.current, form.next)
      toast.success('Password changed. Please log in again.')
      setForm(EMPTY)
      logout()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="card stack" style={{ gap: 16 }} onSubmit={handleSubmit} noValidate>
      <strong>Change Password</strong>

      {error && <div className="form-error">{error}</div>}

      {FIELDS.map(([key, label, autoComplete]) => (
        <div className="field" key={key}>
          <label htmlFor={`cp-${key}`}>{label}</label>
          <PasswordInput
            id={`cp-${key}`}
            value={form[key]}
            autoComplete={autoComplete}
            onChange={(e) => {
              const { value } = e.target
              setForm((f) => ({ ...f, [key]: value }))
            }}
          />
        </div>
      ))}

      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy && <span className="spinner" />}
          Change Password
        </button>
      </div>
    </form>
  )
}