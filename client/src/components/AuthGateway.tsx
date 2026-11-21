import { useState, type FormEvent } from 'react'
import { apiRequest } from '../lib/api'
import BrandMark from './BrandMark'

type AuthGatewayProps = {
  onAuthenticated: () => Promise<void>
  onCustomerAuthenticated: () => Promise<void>
  onViewHome: () => void
}

type EntryPath = 'owner' | 'team' | 'customer'

export default function AuthGateway({ onAuthenticated, onCustomerAuthenticated, onViewHome }: AuthGatewayProps) {
  const [entryPath, setEntryPath] = useState<EntryPath>('owner')
  const [mode, setMode] = useState<'login' | 'register'>('register')
  const [theme, setTheme] = useState<'dark' | 'light'>(() => window.localStorage.getItem('workshopos-theme') === 'dark' ? 'dark' : 'light')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [inviteCode, setInviteCode] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    setError('')

    try {
      if (entryPath === 'team' && !inviteCode.trim()) {
        throw new Error('Enter the invitation code supplied by your workshop owner.')
      }

      const isCustomer = entryPath === 'customer'
      const endpoint = isCustomer
        ? (mode === 'register' ? '/api/customer/auth/register' : '/api/customer/auth/login')
        : (mode === 'register' ? '/api/staff/auth/register' : '/api/staff/auth/login')
      const credentials = mode === 'register' ? { name, email, password } : { email, password }
      await apiRequest(endpoint, { method: 'POST', body: JSON.stringify(credentials) })
      if (!isCustomer && mode === 'register') {
        await apiRequest('/api/staff/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) })
      }
      if (entryPath === 'team') {
        await apiRequest('/api/staff/invitations/accept', {
          method: 'POST',
          body: JSON.stringify({ code: inviteCode.trim() }),
        })
      }

      if (isCustomer) await onCustomerAuthenticated()
      else await onAuthenticated()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to continue. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  function toggleTheme() {
    setTheme(current => {
      const next = current === 'dark' ? 'light' : 'dark'
      window.localStorage.setItem('workshopos-theme', next)
      document.documentElement.dataset.theme = next
      document.documentElement.style.colorScheme = next
      window.dispatchEvent(new CustomEvent('workshopos-theme-change', { detail: next }))
      return next
    })
  }

  function choosePath(path: EntryPath) {
    setEntryPath(path)
    setMode('register')
    setError('')
  }

  return (
    <main
      className={`gateway theme-${theme} ${mode === 'login' ? 'is-login' : 'is-register'}`}
      onPointerMove={event => {
        const bounds = event.currentTarget.getBoundingClientRect()
        event.currentTarget.style.setProperty('--pointer-x', String((event.clientX - bounds.left) / bounds.width - 0.5))
        event.currentTarget.style.setProperty('--pointer-y', String((event.clientY - bounds.top) / bounds.height - 0.5))
      }}
      onPointerLeave={event => {
        event.currentTarget.style.setProperty('--pointer-x', '0')
        event.currentTarget.style.setProperty('--pointer-y', '0')
      }}
    >
      <section className="gateway-visual" aria-label="WorkshopOS workshop operations">
        <div className="gateway-visual-image" style={{ backgroundImage: "url('https://images.unsplash.com/photo-1747999359057-7b5bb6646a12?auto=format&fit=crop&fm=jpg&q=85&w=2200')" }} aria-hidden="true" />
        <div className="gateway-visual-shade" />
        <div className="gateway-depth-scene" aria-hidden="true">
          <span className="gateway-depth-object gateway-depth-object-one"><span /></span>
          <span className="gateway-depth-object gateway-depth-object-two"><span /></span>
          <span className="gateway-depth-object gateway-depth-object-three"><span /></span>
          <span className="gateway-depth-object gateway-depth-object-four"><span /></span>
        </div>
        <div className="gateway-brand">
          <button type="button" className="gateway-home-link" onClick={onViewHome} aria-label="Explore WorkshopOS">
            <BrandMark />
            <span>WorkshopOS</span>
          </button>
          <button className="gateway-theme-toggle" type="button" onClick={toggleTheme} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`} title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}>
            <span aria-hidden="true">{theme === 'dark' ? '☼' : '◐'}</span>
            <small>{theme === 'dark' ? 'Light' : 'Dark'}</small>
          </button>
        </div>
        <div className="gateway-story">
          <span className="gateway-kicker">WORKSHOP OPERATIONS, CONNECTED</span>
          <h1>A better way to run the work that keeps you moving.</h1>
          <p>Bring your team, maintenance, inventory and customer service into one clear, connected workspace.</p>
          <div className="gateway-proof">
            <span><b>01</b> Work orders and maintenance</span>
            <span><b>02</b> Team and inventory control</span>
            <span><b>03</b> Customer service tracking</span>
          </div>
        </div>
        <span className="gateway-visual-caption">A clearer view of the work behind every repair.</span>
        <a className="gateway-photo-credit" href="https://unsplash.com/photos/a-man-is-working-on-machinery-in-a-workshop-S_ftpdQvhpI" target="_blank" rel="noreferrer">Photo: TECNIC Bioprocess Solutions / Unsplash</a>
      </section>

      <section className="gateway-main">
        <div className="gateway-main-inner" key={`${mode}-${entryPath}`}>
          <div className="gateway-mobile-brand">
            <BrandMark />
            <strong>WorkshopOS</strong>
          </div>

          <div className="gateway-heading">
            <span className="gateway-kicker">YOUR WORKSPACE STARTS HERE</span>
            <h2>{mode === 'login' ? 'Welcome back.' : 'How will you use WorkshopOS?'}</h2>
            <p>{mode === 'login'
              ? 'Sign in to continue to your workshop workspace.'
              : 'Start with the account that fits your role. Your workspace and permissions follow from there.'}</p>
          </div>

          <div className="gateway-paths" role="group" aria-label="Choose how to join WorkshopOS">
            <button type="button" className={entryPath === 'owner' ? 'gateway-path is-active' : 'gateway-path'} onClick={() => choosePath('owner')}>
              <span className="gateway-path-icon">⌂</span>
              <span><strong>I'm setting up a workshop</strong><small>Create an owner account and workspace</small></span>
              <span className="gateway-path-arrow">→</span>
            </button>
            <button type="button" className={entryPath === 'team' ? 'gateway-path is-active' : 'gateway-path'} onClick={() => choosePath('team')}>
              <span className="gateway-path-icon">↗</span>
              <span><strong>I'm joining a team</strong><small>Use an invitation from your workshop</small></span>
              <span className="gateway-path-arrow">→</span>
            </button>
            <button type="button" className={entryPath === 'customer' ? 'gateway-path is-active' : 'gateway-path'} onClick={() => choosePath('customer')}>
              <span className="gateway-path-icon">♙</span>
              <span><strong>I'm a customer</strong><small>Request service and track repairs</small></span>
              <span className="gateway-path-arrow">→</span>
            </button>
          </div>

          <div className="gateway-form-heading">
            <div>
              <h3>{mode === 'login' ? (entryPath === 'customer' ? 'Customer sign in' : 'Sign in to your account') : entryPath === 'owner' ? 'Create your owner account' : entryPath === 'customer' ? 'Create your customer account' : 'Join your workshop'}</h3>
              <p>{entryPath === 'team' ? 'Your workshop owner assigns your role through the invitation.' : entryPath === 'customer' ? 'Find your workshop, request a service and follow its progress.' : 'You can create your workshop after your account is ready.'}</p>
            </div>
            <span className="gateway-step">01 / 02</span>
          </div>

          <form className="gateway-form" onSubmit={submit}>
            {error && <div className="form-error" role="alert">{error}</div>}

            {mode === 'register' && (
              <label>Full name
                <input value={name} onChange={event => setName(event.target.value)} placeholder="Your full name" autoComplete="name" minLength={2} maxLength={80} required />
              </label>
            )}

            <label>Email address
              <input type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="name@company.com" autoComplete="email" required />
            </label>

            <label>Password
              <div className="gateway-password">
                <input type={showPassword ? 'text' : 'password'} value={password} onChange={event => setPassword(event.target.value)} placeholder={mode === 'register' ? 'At least 8 characters' : 'Your password'} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} minLength={mode === 'register' ? 8 : undefined} maxLength={72} required />
                <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)}>{showPassword ? 'Hide' : 'Show'}</button>
              </div>
            </label>

            {entryPath === 'team' && (
              <label>Workshop invitation code
                <input value={inviteCode} onChange={event => setInviteCode(event.target.value.toUpperCase())} placeholder="Enter the code from your owner" minLength={8} maxLength={32} required />
              </label>
            )}

            <button className="gateway-submit" type="submit" disabled={loading}>
              {loading ? 'Please wait…' : mode === 'login' ? 'Sign in to WorkshopOS' : entryPath === 'owner' ? 'Create owner account' : entryPath === 'customer' ? 'Create customer account' : 'Create account and join'}
              <span>→</span>
            </button>
          </form>

          <div className="gateway-switch">
            {mode === 'login' ? "New to WorkshopOS?" : 'Already have an account?'}
            <button type="button" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError('') }}>
              {mode === 'login' ? 'Create an account' : 'Sign in'}
            </button>
          </div>

          <p className="gateway-security">Workshop access is protected. Team roles are assigned by the workshop owner.</p>
        </div>
      </section>
    </main>
  )
}
