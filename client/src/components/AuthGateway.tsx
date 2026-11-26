import { useState, type FormEvent } from 'react'
import { apiRequest } from '../lib/api'

type EntryPath = 'owner' | 'team' | 'customer' | 'choose'
type TeamRole = 'TECHNICIAN' | 'MANAGER' | 'STOREKEEPER'

type AuthGatewayProps = {
  initialEntryPath?: EntryPath
  onAuthenticated: () => Promise<void>
  onCustomerAuthenticated: () => Promise<void>
  onViewHome: () => void
}

const roleLabels: Record<TeamRole, string> = {
  TECHNICIAN: 'Technician',
  MANAGER: 'Manager',
  STOREKEEPER: 'Storekeeper',
}

export default function AuthGateway({ initialEntryPath = 'owner', onAuthenticated, onCustomerAuthenticated, onViewHome }: AuthGatewayProps) {
  const [entryPath, setEntryPath] = useState<EntryPath>(initialEntryPath)
  const [mode, setMode] = useState<'login' | 'register'>(initialEntryPath === 'choose' ? 'login' : 'register')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [inviteCode, setInviteCode] = useState('')
  const [selectedRole, setSelectedRole] = useState<TeamRole>('TECHNICIAN')
  const [verificationPending, setVerificationPending] = useState(false)
  const [verificationCode, setVerificationCode] = useState('')
  const [passwordResetMode, setPasswordResetMode] = useState(false)
  const [resetCode, setResetCode] = useState('')
  const [resetCodeSent, setResetCodeSent] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const isCustomer = entryPath === 'customer'
  const authBase = isCustomer ? '/api/customer/auth' : '/api/staff/auth'

  function selectAccountType(path: Exclude<EntryPath, 'choose'>) {
    setEntryPath(path)
    setMode('login')
    setError('')
    setEmail('')
    setPassword('')
    setInviteCode('')
    setVerificationPending(false)
  }

  async function finishAuthentication() {
    if (entryPath === 'team' && inviteCode.trim()) {
      await apiRequest('/api/staff/invitations/accept', {
        method: 'POST',
        body: JSON.stringify({ code: inviteCode.trim(), role: selectedRole }),
      })
    }
    if (isCustomer) await onCustomerAuthenticated()
    else await onAuthenticated()
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    setError('')

    try {
      if (verificationPending) {
        await apiRequest(`${authBase}/verify-email`, {
          method: 'POST',
          body: JSON.stringify({ email, code: verificationCode }),
        })
        await apiRequest(`${authBase}/login`, {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        })
        await finishAuthentication()
        return
      }

      if (entryPath === 'team' && mode === 'register' && !inviteCode.trim()) {
        throw new Error('Enter the invitation code supplied by your workshop owner.')
      }

      const endpoint = `${authBase}/${mode === 'register' ? 'register' : 'login'}`
      const accountName = email.split('@')[0].replace(/[._-]+/g, ' ').trim() || 'WorkshopOS User'
      const credentials = mode === 'register' ? { name: accountName, email, password } : { email, password }
      await apiRequest(endpoint, { method: 'POST', body: JSON.stringify(credentials) })

      if (mode === 'register') {
        setVerificationPending(true)
        setVerificationCode('')
        setError('')
        return
      }

      await finishAuthentication()
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to continue. Please try again.'
      if (message.toLowerCase().includes('verify your email')) {
        setVerificationPending(true)
        setError('Your email address needs verification. Request a code below, then enter it here.')
      } else if (message.toLowerCase().includes('not issued for the selected role')) {
        setVerificationPending(false)
        setMode('login')
        setError(`${message} Sign in again after selecting the matching role and invitation code.`)
      } else {
        setError(message)
      }
    } finally {
      setLoading(false)
    }
  }

  async function submitPasswordReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      if (!resetCodeSent) {
        await apiRequest(`${authBase}/request-password-reset`, {
          method: 'POST',
          body: JSON.stringify({ email }),
        })
        setResetCodeSent(true)
        return
      }

      await apiRequest(`${authBase}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({ email, code: resetCode.trim(), newPassword }),
      })
      setPasswordResetMode(false)
      setResetCode('')
      setResetCodeSent(false)
      setNewPassword('')
      setPassword('')
      setMode('login')
      setError('Password reset successfully. Sign in with your new password.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset your password.')
    } finally {
      setLoading(false)
    }
  }

  async function resendVerificationCode() {
    setLoading(true)
    setError('')
    try {
      await apiRequest(`${authBase}/resend-verification`, {
        method: 'POST',
        body: JSON.stringify({ email }),
      })
      setError('A new code has been requested. Check your inbox and spam folder.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to resend the code.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className={`gateway theme-light ${mode === 'login' ? 'is-login' : 'is-register'}`}>
      <section className="gateway-visual" aria-label="WorkshopOS workshop operations">
        <div className="gateway-visual-image" style={{ backgroundImage: "url('https://images.unsplash.com/photo-1747999359057-7b5bb6646a12?auto=format&fit=crop&fm=jpg&q=85&w=2200')" }} aria-hidden="true" />
        <div className="gateway-visual-shade" />        <div className="gateway-brand">
          <button type="button" className="gateway-home-link gateway-wordmark" onClick={onViewHome} aria-label="Explore WorkshopOS"><span>WorkshopOS</span></button>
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

      <section className={`gateway-main ${verificationPending ? 'gateway-main--verification' : ''}`}>
        <div className="gateway-main-inner">
          <div className="gateway-mobile-brand"><strong>WorkshopOS</strong></div>

          {!verificationPending && !passwordResetMode && entryPath === 'choose' ? (
            <section className="gateway-account-chooser" aria-labelledby="gateway-account-chooser-title">
              <div className="gateway-top-actions"><button type="button" className="gateway-top-back" onClick={onViewHome}>← Back</button><button type="button" className="gateway-top-cancel" onClick={onViewHome}>Cancel</button></div>
              <span className="gateway-kicker">WELCOME TO WORKSHOPOS</span>
              <h2 id="gateway-account-chooser-title">Choose your account type</h2>
              <p>Select the account you want to access. You can create a new account from the next screen.</p>
              <div className="gateway-chooser-options">
                <button type="button" onClick={() => selectAccountType('owner')}><strong>I'm setting up a workshop</strong><span>Workshop owner account</span><b>→</b></button>
                <button type="button" onClick={() => selectAccountType('team')}><strong>I'm joining a team</strong><span>Manager, technician or storekeeper</span><b>→</b></button>
                <button type="button" onClick={() => selectAccountType('customer')}><strong>I'm a customer</strong><span>Service requests and repair tracking</span><b>→</b></button>
              </div>
            </section>
          ) : !verificationPending && !passwordResetMode ? (
            <>
              <div className="gateway-top-actions"><button type="button" className="gateway-top-back" onClick={onViewHome}>← Back</button><button type="button" className="gateway-top-cancel" onClick={() => { setEntryPath("choose"); setMode("login"); setError("") }}>Change account type</button></div>
              <div className="gateway-heading">
                <span className="gateway-kicker">{mode === 'login' ? 'YOUR WORKSPACE IS READY' : 'GET STARTED WITH WORKSHOPOS'}</span>
                <h2>{mode === 'login' ? 'Welcome back.' : entryPath === 'owner' ? 'Set up your workshop.' : entryPath === 'team' ? 'Join your team.' : 'Create your customer account.'}</h2>
                <p>{mode === 'login'
                  ? entryPath === 'owner' ? 'Sign in to manage your workshop, team and daily operations.' : entryPath === 'team' ? 'Sign in to continue to the workshop you were invited to join.' : 'Sign in to view your service requests and follow repair progress.'
                  : entryPath === 'owner' ? 'Create an owner account, then set up your workshop workspace.' : entryPath === 'team' ? 'Create your account using the invitation supplied by your workshop.' : 'Create an account to request services and keep track of your repairs.'}</p>
              </div>

              <div id="gateway-form-heading" className="gateway-form-heading">
                <div>
                  <h3>{mode === 'login' ? entryPath === 'owner' ? 'Owner sign in' : entryPath === 'team' ? 'Team member sign in' : 'Customer sign in' : entryPath === 'owner' ? 'Create owner account' : entryPath === 'team' ? 'Create team account' : 'Create customer account'}</h3>
                  <p>{mode === 'login' ? 'Use your registered email and password to continue.' : entryPath === 'owner' ? 'Your account will be ready to create a workshop.' : entryPath === 'team' ? 'Enter the details and invitation code from your workshop owner.' : 'Use your details to create a customer profile.'}</p>
                </div>
              </div>

              <form className="gateway-form" onSubmit={submit}>
                {error && <div className="form-error" role="alert">{error}</div>}
                <label>Email address<input type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="name@company.com" autoComplete="email" required /></label>
                <label>Password<div className="gateway-password"><input id="gateway-password-input" type={showPassword ? 'text' : 'password'} value={password} onChange={event => setPassword(event.target.value)} placeholder={mode === 'register' ? 'At least 8 characters' : 'Your password'} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} minLength={mode === 'register' ? 8 : undefined} maxLength={72} required /><button className="gateway-password-toggle" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z" /><circle cx="12" cy="12" r="2.6" />{showPassword && <path d="M4 4 20 20" />}</svg></button></div></label>
                {entryPath === 'team' && <>
                  <label>Workshop invitation code<input value={inviteCode} onChange={event => setInviteCode(event.target.value.toUpperCase())} placeholder="Enter the code from your owner" minLength={8} maxLength={32} required /></label>
                  <label>Which role are you joining as?<select value={selectedRole} onChange={event => setSelectedRole(event.target.value as TeamRole)}>{Object.entries(roleLabels).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                  <p className="gateway-role-note">Your invitation code must match this role. If you selected Manager, use a Manager invitation code from the workshop owner.</p>
                </>}
                <button className="gateway-submit" type="submit" disabled={loading}>{loading ? 'Please wait…' : mode === 'login' ? 'Sign in to WorkshopOS' : entryPath === 'owner' ? 'Create owner account' : entryPath === 'customer' ? 'Create customer account' : 'Create account and join'}<span>→</span></button>
              </form>

              {mode === 'login' && <button type="button" className="gateway-resend" onClick={() => { setPasswordResetMode(true); setResetCode(''); setResetCodeSent(false); setNewPassword(''); setError('') }}>Forgot password?</button>}
              <div className="gateway-switch">
                {mode === 'login' ? "New to WorkshopOS?" : 'Already have an account?'}
                <button type="button" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError('') }}>{mode === 'login' ? 'Create an account' : 'Sign in'}</button>
              </div>
              <p className="gateway-security">Workshop access is protected. Team roles are assigned by the workshop owner.</p>
            </>
          ) : passwordResetMode ? (
            <section className="gateway-verification" aria-labelledby="gateway-reset-title">
              <button type="button" className="gateway-back" onClick={() => { setPasswordResetMode(false); setResetCode(''); setResetCodeSent(false); setNewPassword(''); setError('') }}>← Back to sign in</button>
              <div className="gateway-verification-icon">↻</div>
              <span className="gateway-kicker">ACCOUNT RECOVERY</span>
              <h2 id="gateway-reset-title">{resetCodeSent ? 'Choose a new password.' : 'Reset your password.'}</h2>
              <p>{resetCodeSent ? <>Enter the six-digit code sent to <strong>{email}</strong>, then choose a new password.</> : 'Enter the email address associated with your account. If it exists, we will send a password reset code.'}</p>
              {error && <div className="gateway-info" role="status">{error}</div>}
              <form className="gateway-form" onSubmit={submitPasswordReset}>
                {!resetCodeSent ? (
                  <label>Email address<input type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="name@company.com" autoComplete="email" required /></label>
                ) : (
                  <>
                    <label htmlFor="gateway-reset-code">6-digit reset code</label>
                    <input id="gateway-reset-code" className="gateway-otp-input" inputMode="numeric" autoComplete="one-time-code" value={resetCode} onChange={event => setResetCode(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="000000" minLength={6} maxLength={6} required />
                    <label>New password<input type="password" value={newPassword} onChange={event => setNewPassword(event.target.value)} placeholder="At least 8 characters" autoComplete="new-password" minLength={8} maxLength={72} required /></label>
                  </>
                )}
                <button className="gateway-submit" type="submit" disabled={loading || (resetCodeSent && (resetCode.length !== 6 || newPassword.length < 8))}>{loading ? 'Please wait…' : resetCodeSent ? 'Reset password' : 'Send reset code'}<span>→</span></button>
              </form>
              {resetCodeSent && <button type="button" className="gateway-resend" disabled={loading} onClick={async () => {
                setLoading(true)
                setError('')
                try {
                  await apiRequest(`${authBase}/request-password-reset`, { method: 'POST', body: JSON.stringify({ email }) })
                  setError('If the account exists, a new reset code has been sent. Check your inbox.')
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Unable to request another code.')
                } finally {
                  setLoading(false)
                }
              }}>Resend reset code</button>}
              <p className="gateway-security">Reset codes expire after 10 minutes and allow up to five attempts.</p>
            </section>
          ) : (
            <section className="gateway-verification" aria-labelledby="gateway-verification-title">
              <button type="button" className="gateway-back" onClick={() => { setVerificationPending(false); setVerificationCode(''); setError('') }}>← Back to account details</button>
              <div className="gateway-verification-icon">✉</div>
              <span className="gateway-kicker">ONE MORE STEP</span>
              <h2 id="gateway-verification-title">Verify your email.</h2>
              <p>We sent a six-digit verification code to <strong>{email}</strong>. Enter it below to activate your account.</p>
              {error && <div className="gateway-info" role="status">{error}</div>}
              <form className="gateway-form" onSubmit={submit}>
                <label htmlFor="gateway-otp">6-digit verification code</label>
                <input id="gateway-otp" className="gateway-otp-input" inputMode="numeric" autoComplete="one-time-code" value={verificationCode} onChange={event => setVerificationCode(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="000000" minLength={6} maxLength={6} required />
                <p className="gateway-otp-hint">The code expires after 10 minutes.</p>
                <button className="gateway-submit" type="submit" disabled={loading || verificationCode.length !== 6}>{loading ? 'Verifying…' : 'Verify email and continue'}<span>→</span></button>
              </form>
              <button type="button" className="gateway-resend" disabled={loading} onClick={() => void resendVerificationCode()}>{loading ? 'Please wait…' : 'Resend verification code'}</button>
              <p className="gateway-security">If you cannot find the email, check your spam or junk folder.</p>
            </section>
          )}
        </div>
      </section>
    </main>
  )
}
