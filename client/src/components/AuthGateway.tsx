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
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [inviteCode, setInviteCode] = useState('')
  const [verificationPending, setVerificationPending] = useState(false)
  const [verificationCode, setVerificationCode] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    setError('')

    try {
      const isCustomer = entryPath === 'customer'
      const authBase = isCustomer ? '/api/customer/auth' : '/api/staff/auth'

      if (verificationPending) {
        await apiRequest(`${authBase}/verify-email`, {
          method: 'POST',
          body: JSON.stringify({ email, code: verificationCode }),
        })
        await apiRequest(`${authBase}/login`, {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        })
        if (entryPath === 'team') {
          await apiRequest('/api/staff/invitations/accept', {
            method: 'POST',
            body: JSON.stringify({ code: inviteCode.trim() }),
          })
        }
        setVerificationPending(false)
        if (isCustomer) await onCustomerAuthenticated()
        else await onAuthenticated()
        return
      }

      if (entryPath === 'team' && !inviteCode.trim() && mode === 'register') {
        throw new Error('Enter the invitation code supplied by your workshop owner.')
      }

      const endpoint = `${authBase}/${mode === 'register' ? 'register' : 'login'}`
      const credentials = mode === 'register' ? { name, email, password } : { email, password }
      await apiRequest(endpoint, { method: 'POST', body: JSON.stringify(credentials) })

      if (mode === 'register') {
        setVerificationPending(true)
        setVerificationCode('')
        setError('A 6-digit verification code has been sent to your email. Enter it below to activate your account.')
        return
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
      const message = err instanceof Error ? err.message : 'Unable to continue. Please try again.'
      if (message.toLowerCase().includes('verify your email')) {
        setVerificationPending(true)
        setError('Your email address is not verified. Request a code and enter it below.')
      } else {
        setError(message)
      }
    } finally {
      setLoading(false)
    }
  }

  async function resendVerificationCode() {
    setLoading(true)
    setError('')
    try {
      const authBase = entryPath === 'customer' ? '/api/customer/auth' : '/api/staff/auth'
      await apiRequest(`${authBase}/resend-verification`, {
        method: 'POST',
        body: JSON.stringify({ email }),
      })
      setError('If this account needs verification, a new code has been sent. Check your inbox and spam folder.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to resend the code.')
    } finally {
      setLoading(false)
    }
  }

  function choosePath(path: EntryPath) {
    setEntryPath(path)
    setError('')
    document.getElementById('gateway-form-heading')?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    })
  }

  return (
    <main
      className={`gateway theme-light ${mode === 'login' ? 'is-login' : 'is-register'}`}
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
        <div className="gateway-main-inner">
          <div className="gateway-mobile-brand">
            <BrandMark />
            <strong>WorkshopOS</strong>
          </div>

          <div className="gateway-heading">
            <span className="gateway-kicker">{mode === 'login' ? 'YOUR WORKSPACE IS READY' : 'GET STARTED WITH WORKSHOPOS'}</span>
            <h2>{mode === 'login'
              ? 'Welcome back.'
              : entryPath === 'owner'
                ? 'Set up your workshop.'
                : entryPath === 'team'
                  ? 'Join your team.'
                  : 'Create your customer account.'}</h2>
            <p>{mode === 'login'
              ? entryPath === 'owner'
                ? 'Sign in to manage your workshop, team and daily operations.'
                : entryPath === 'team'
                  ? 'Sign in to continue to the workshop you were invited to join.'
                  : 'Sign in to view your service requests and follow repair progress.'
              : entryPath === 'owner'
                ? 'Create an owner account, then set up your workshop workspace.'
                : entryPath === 'team'
                  ? 'Create your account with the invitation code provided by your workshop.'
                  : 'Create an account to request services and keep track of your repairs.'}</p>
          </div>

          <div className="gateway-paths" role="group" aria-label="Choose how to join WorkshopOS">
            <button type="button" className={entryPath === 'owner' ? 'gateway-path is-active' : 'gateway-path'} onClick={() => choosePath('owner')} disabled={verificationPending}>
              <span className="gateway-path-icon">⌂</span>
              <span><strong>I'm setting up a workshop</strong><small>Create an owner account and workspace</small></span>
              <span className="gateway-path-arrow">→</span>
            </button>
            <button type="button" className={entryPath === 'team' ? 'gateway-path is-active' : 'gateway-path'} onClick={() => choosePath('team')} disabled={verificationPending}>
              <span className="gateway-path-icon">↗</span>
              <span><strong>I'm joining a team</strong><small>Use an invitation from your workshop</small></span>
              <span className="gateway-path-arrow">→</span>
            </button>
            <button type="button" className={entryPath === 'customer' ? 'gateway-path is-active' : 'gateway-path'} onClick={() => choosePath('customer')} disabled={verificationPending}>
              <span className="gateway-path-icon">♙</span>
              <span><strong>I'm a customer</strong><small>Request service and track repairs</small></span>
              <span className="gateway-path-arrow">→</span>
            </button>
          </div>

          <div id="gateway-form-heading" className="gateway-form-heading" tabIndex={-1}>
            <div>
              <h3>{mode === 'login'
                ? entryPath === 'owner' ? 'Owner sign in' : entryPath === 'team' ? 'Team member sign in' : 'Customer sign in'
                : entryPath === 'owner' ? 'Create owner account' : entryPath === 'team' ? 'Create team account' : 'Create customer account'}</h3>
              <p>{mode === 'login'
                ? entryPath === 'owner'
                  ? 'Use your owner credentials to open your workshop.'
                  : entryPath === 'team'
                    ? 'Use the account linked to your workshop invitation.'
                    : 'Access your customer dashboard with your registered email.'
                : entryPath === 'owner'
                  ? 'Your account will be ready to create a workshop.'
                  : entryPath === 'team'
                    ? 'Enter your details and the invitation code from your workshop owner.'
                    : 'Use your details to create a customer profile.'}</p>
            </div>
            <span className="gateway-step">01 / 02</span>
          </div>

          <form className="gateway-form" onSubmit={submit}>
            {error && <div className="form-error" role="alert">{error}</div>}

            {!verificationPending && mode === 'register' && (
              <label>Full name
                <input value={name} onChange={event => setName(event.target.value)} placeholder="Your full name" autoComplete="name" minLength={2} maxLength={80} required />
              </label>
            )}

            <label>Email address
              <input type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="name@company.com" autoComplete="email" readOnly={verificationPending} required />
            </label>

            {!verificationPending && (
              <label>Password
                <div className="gateway-password">
                  <input type={showPassword ? 'text' : 'password'} value={password} onChange={event => setPassword(event.target.value)} placeholder={mode === 'register' ? 'At least 8 characters' : 'Your password'} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} minLength={mode === 'register' ? 8 : undefined} maxLength={72} required />
                  <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)}>{showPassword ? 'Hide' : 'Show'}</button>
                </div>
              </label>
            )}

            {verificationPending && (
              <label>Email verification code
                <input inputMode="numeric" autoComplete="one-time-code" value={verificationCode} onChange={event => setVerificationCode(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="Enter 6-digit code" minLength={6} maxLength={6} required />
              </label>
            )}

            {!verificationPending && entryPath === 'team' && (
              <label>Workshop invitation code
                <input value={inviteCode} onChange={event => setInviteCode(event.target.value.toUpperCase())} placeholder="Enter the code from your owner" minLength={8} maxLength={32} required />
              </label>
            )}

            <button className="gateway-submit" type="submit" disabled={loading}>
              {loading ? 'Please wait…' : verificationPending ? 'Verify email and continue' : mode === 'login' ? 'Sign in to WorkshopOS' : entryPath === 'owner' ? 'Create owner account' : entryPath === 'customer' ? 'Create customer account' : 'Create account and join'}
              <span>→</span>
            </button>
            {verificationPending && (
              <button className="gateway-submit" type="button" disabled={loading} onClick={resendVerificationCode}>
                Resend verification code
              </button>
            )}
          </form>

          {!verificationPending && <div className="gateway-switch">
            {mode === 'login' ? "New to WorkshopOS?" : 'Already have an account?'}
            <button type="button" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError('') }}>
              {mode === 'login' ? 'Create an account' : 'Sign in'}
            </button>
          </div>}

          <p className="gateway-security">Workshop access is protected. Team roles are assigned by the workshop owner.</p>
        </div>
      </section>
    </main>
  )
}
