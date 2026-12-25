import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { apiRequest, ApiError } from './lib/api'
import './CustomerPortal.css'

type Customer = { id: string; name: string; email: string }
type Workshop = { id: string; name: string; slug: string }
type ServiceRequest = {
  id: string
  title: string
  description: string | null
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED'
  createdAt: string
  workshop: { id: string; name: string }
  preferredTechnician: { id: string; name: string } | null
  workOrder: { id: string; status: string; priority: string; updatedAt: string } | null
}

const emptyRequest = { workshopId: '', title: '', description: '', phone: '', address: '' }

export default function CustomerPortal() {
  const [customer, setCustomer] = useState<Customer | null>(null)
  const [workshops, setWorkshops] = useState<Workshop[]>([])
  const [requests, setRequests] = useState<ServiceRequest[]>([])
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'verify' | 'forgot' | 'reset'>('login')
  const [verificationCode, setVerificationCode] = useState('')
  const [resetCode, setResetCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [requestForm, setRequestForm] = useState(emptyRequest)
  const [showRequestForm, setShowRequestForm] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadPortal = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [availableWorkshops, customerRequests] = await Promise.all([
        apiRequest<Workshop[]>('/api/public/workshops'),
        apiRequest<ServiceRequest[]>('/api/customer/service-requests'),
      ])
      setWorkshops(availableWorkshops)
      setRequests(customerRequests)
      setRequestForm(current => ({
        ...current,
        workshopId: current.workshopId || availableWorkshops[0]?.id || '',
      }))
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setCustomer(null)
      } else {
        setError(err instanceof Error ? err.message : 'Unable to load your customer portal.')
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    apiRequest<Customer>('/api/customer/auth/me')
      .then(user => { if (active) setCustomer(user) })
      .catch(() => { if (active) setCustomer(null) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (customer) void loadPortal()
  }, [customer, loadPortal])

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      if (authMode === 'register') {
        const result = await apiRequest<{ email: string; verificationEmailSent: boolean }>('/api/customer/auth/register', {
          method: 'POST',
          body: JSON.stringify({ name, email, password }),
        })
        setEmail(result.email)
        setPassword('')
        setName('')
        setAuthMode('verify')
        setNotice(result.verificationEmailSent
          ? 'A 6-digit verification code has been sent to your email.'
          : 'Your account was created, but email delivery is not configured yet. Configure email delivery, then resend your code.')
        return
      }

      const user = await apiRequest<Customer>('/api/customer/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      })
      setCustomer(user)
      setPassword('')
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setAuthMode('verify')
        setNotice('Verify your email address before signing in. Enter the code sent to your inbox.')
      }
      setError(err instanceof Error ? err.message : 'Unable to authenticate.')
    } finally {
      setSaving(false)
    }
  }

  async function verifyEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const user = await apiRequest<Customer>('/api/customer/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify({ email, code: verificationCode }),
      })
      setCustomer(user)
      setVerificationCode('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify your email.')
    } finally {
      setSaving(false)
    }
  }

  async function resendVerification() {
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const result = await apiRequest('/api/customer/auth/resend-verification', {
        method: 'POST',
        body: JSON.stringify({ email }),
      })
      setNotice(result ? 'If your account is still unverified, a new code has been sent.' : 'If your account is still unverified, a new code has been sent.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to resend the verification code.')
    } finally {
      setSaving(false)
    }
  }

  async function requestPasswordReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await apiRequest('/api/customer/auth/request-password-reset', {
        method: 'POST',
        body: JSON.stringify({ email }),
      })
      setAuthMode('reset')
      setNotice('If a verified account exists for that email, a reset code has been sent.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to request a reset code.')
    } finally {
      setSaving(false)
    }
  }

  async function resetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await apiRequest('/api/customer/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email, code: resetCode, newPassword }),
      })
      setAuthMode('login')
      setPassword('')
      setResetCode('')
      setNewPassword('')
      setNotice('Password reset successfully. Sign in with your new password.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset your password.')
    } finally {
      setSaving(false)
    }
  }

  async function signOut() {
    setSaving(true)
    try {
      await apiRequest('/api/customer/auth/logout', { method: 'POST' })
      setCustomer(null)
      setRequests([])
      setWorkshops([])
      setPassword('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign out.')
    } finally {
      setSaving(false)
    }
  }

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await apiRequest(`/api/customer/workshops/${requestForm.workshopId}/service-requests`, {
        method: 'POST',
        body: JSON.stringify({
          title: requestForm.title,
          description: requestForm.description || undefined,
          phone: requestForm.phone || undefined,
          address: requestForm.address || undefined,
        }),
      })
      setRequestForm(current => ({ ...current, title: '', description: '' }))
      setShowRequestForm(false)
      setNotice('Your service request has been submitted.')
      await loadPortal()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit your request.')
    } finally {
      setSaving(false)
    }
  }

  async function cancelRequest(requestId: string) {
    if (!window.confirm('Cancel this pending service request?')) return
    setSaving(true)
    setError('')
    try {
      await apiRequest(`/api/customer/service-requests/${requestId}/cancel`, { method: 'POST' })
      setNotice('Service request cancelled.')
      await loadPortal()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel this request.')
    } finally {
      setSaving(false)
    }
  }

  if (loading && !customer) {
    return <main className="customer-screen"><div className="customer-loading">Loading WorkshopOS…</div></main>
  }

  if (!customer) {
    const headings = {
      login: 'Welcome back.',
      register: 'Create your account.',
      verify: 'Verify your email.',
      forgot: 'Reset your password.',
      reset: 'Choose a new password.',
    }
    return (
      <main className="customer-screen">
        <section className="customer-auth-card">
          <a className="customer-brand" href="/" aria-label="WorkshopOS home"><span>W</span><strong>WorkshopOS</strong></a>
          <p className="customer-eyebrow">CUSTOMER PORTAL</p>
          <h1>{headings[authMode]}</h1>
          <p className="customer-muted">Request workshop services and follow progress from one place.</p>
          {error && <div className="customer-alert" role="alert">{error}</div>}
          {notice && <div className="customer-notice" role="status">{notice}</div>}

          {authMode === 'verify' ? (
            <>
              <form className="customer-form" onSubmit={verifyEmail}>
                <label>Email address<input type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required /></label>
                <label>6-digit verification code<input inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={verificationCode} onChange={e => setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))} required /></label>
                <button className="customer-primary" disabled={saving || verificationCode.length !== 6}>{saving ? 'Verifying…' : 'Verify email'}</button>
              </form>
              <button className="customer-switch" onClick={() => void resendVerification()} disabled={saving}>Resend verification code</button>
              <button className="customer-switch" onClick={() => { setAuthMode('login'); setError(''); setNotice('') }}>Back to sign in</button>
            </>
          ) : authMode === 'forgot' ? (
            <form className="customer-form" onSubmit={requestPasswordReset}>
              <label>Email address<input type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required /></label>
              <button className="customer-primary" disabled={saving}>{saving ? 'Requesting…' : 'Send reset code'}</button>
              <button type="button" className="customer-switch" onClick={() => { setAuthMode('login'); setError(''); setNotice('') }}>Back to sign in</button>
            </form>
          ) : authMode === 'reset' ? (
            <form className="customer-form" onSubmit={resetPassword}>
              <label>Email address<input type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required /></label>
              <label>6-digit reset code<input inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={resetCode} onChange={e => setResetCode(e.target.value.replace(/\D/g, '').slice(0, 6))} required /></label>
              <label>New password<input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} minLength={8} maxLength={72} autoComplete="new-password" required /></label>
              <button className="customer-primary" disabled={saving || resetCode.length !== 6}>{saving ? 'Resetting…' : 'Reset password'}</button>
              <button type="button" className="customer-switch" onClick={() => { setAuthMode('login'); setError(''); setNotice('') }}>Back to sign in</button>
            </form>
          ) : (
            <>
              <form className="customer-form" onSubmit={submitAuth}>
                {authMode === 'register' && <label>Full name<input value={name} onChange={e => setName(e.target.value)} minLength={2} maxLength={80} autoComplete="name" required /></label>}
                <label>Email address<input type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required /></label>
                <label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} minLength={authMode === 'register' ? 8 : undefined} maxLength={72} autoComplete={authMode === 'register' ? 'new-password' : 'current-password'} required /></label>
                <button className="customer-primary" disabled={saving}>{saving ? 'Please wait…' : authMode === 'login' ? 'Sign in' : 'Create account'}</button>
              </form>
              {authMode === 'login' && <button className="customer-switch" onClick={() => { setAuthMode('forgot'); setError(''); setNotice('') }}>Forgot password?</button>}
              <button className="customer-switch" onClick={() => { setAuthMode(authMode === 'login' ? 'register' : 'login'); setError(''); setNotice('') }}>
                {authMode === 'login' ? 'New to WorkshopOS? Create an account' : 'Already registered? Sign in'}
              </button>
            </>
          )}
          <a className="customer-back" href="/">Back to WorkshopOS</a>
        </section>
      </main>
    )
  }

  const pendingCount = requests.filter(request => request.status === 'PENDING').length
  const acceptedCount = requests.filter(request => request.status === 'ACCEPTED').length

  return (
    <main className="customer-screen">
      <header className="customer-topbar">
        <a className="customer-brand" href="/"><span>W</span><strong>WorkshopOS</strong><small>CUSTOMER PORTAL</small></a>
        <div className="customer-user"><span>{customer.name}</span><button onClick={() => void signOut()} disabled={saving}>Sign out</button></div>
      </header>
      <div className="customer-content">
        <section className="customer-welcome">
          <div><p className="customer-eyebrow">YOUR SERVICE, IN ONE PLACE</p><h1>Welcome, {customer.name.split(/\s+/)[0]}.</h1><p>Request a service and keep track of updates from your workshop.</p></div>
          <button className="customer-primary" onClick={() => setShowRequestForm(true)}>＋ Request a service</button>
        </section>
        {error && <div className="customer-alert" role="alert">{error}</div>}
        {notice && <div className="customer-notice" role="status">{notice}</div>}
        <section className="customer-stats">
          <article><span>Total requests</span><strong>{requests.length}</strong></article>
          <article><span>Awaiting review</span><strong>{pendingCount}</strong></article>
          <article><span>Accepted</span><strong>{acceptedCount}</strong></article>
        </section>
        <section className="customer-panel">
          <div className="customer-panel-heading"><div><h2>Your service requests</h2><p>Track progress from each workshop.</p></div><button className="customer-refresh" onClick={() => void loadPortal()} disabled={loading}>Refresh</button></div>
          {loading ? <p className="customer-empty">Loading requests…</p> : requests.length === 0 ? <div className="customer-empty"><strong>No requests yet</strong><span>Submit your first service request to get started.</span></div> : (
            <div className="customer-request-list">
              {requests.map(request => (
                <article className="customer-request" key={request.id}>
                  <div className="customer-request-heading"><div><span>{request.workshop.name}</span><h3>{request.title}</h3></div><span className={`customer-status status-${request.status.toLowerCase()}`}>{request.status.replaceAll('_', ' ')}</span></div>
                  {request.description && <p className="customer-description">{request.description}</p>}
                  <div className="customer-request-footer"><small>Submitted {new Date(request.createdAt).toLocaleDateString()}</small>{request.preferredTechnician && <small>Preferred technician: {request.preferredTechnician.name}</small>}{request.workOrder && <small>Work order: {request.workOrder.status.replaceAll('_', ' ')}</small>}{request.status === 'PENDING' && <button className="customer-cancel" disabled={saving} onClick={() => void cancelRequest(request.id)}>Cancel request</button>}</div>
                </article>
              ))}
            </div>
          )}
        </section>
        <section className="customer-workshops"><p className="customer-eyebrow">DISCOVER</p><h2>Available workshops</h2><div className="customer-workshop-grid">{workshops.map(workshop => <article key={workshop.id}><strong>{workshop.name}</strong><button onClick={() => { setRequestForm(current => ({ ...current, workshopId: workshop.id })); setShowRequestForm(true) }}>Request service →</button></article>)}</div></section>
      </div>
      {showRequestForm && <div className="customer-modal-backdrop"><section className="customer-modal" role="dialog" aria-modal="true" aria-labelledby="customer-request-title"><div className="customer-panel-heading"><div><h2 id="customer-request-title">Request a service</h2><p>Describe what your vehicle or equipment needs.</p></div><button className="customer-refresh" onClick={() => setShowRequestForm(false)}>Close</button></div><form className="customer-form" onSubmit={submitRequest}><label>Workshop<select value={requestForm.workshopId} onChange={e => setRequestForm(current => ({ ...current, workshopId: e.target.value }))} required><option value="">Choose a workshop</option>{workshops.map(workshop => <option key={workshop.id} value={workshop.id}>{workshop.name}</option>)}</select></label><label>Request title<input value={requestForm.title} onChange={e => setRequestForm(current => ({ ...current, title: e.target.value }))} minLength={3} maxLength={150} placeholder="e.g. Vehicle inspection" required /></label><label>Description<textarea value={requestForm.description} onChange={e => setRequestForm(current => ({ ...current, description: e.target.value }))} maxLength={2000} rows={4} /></label><label>Phone number<input value={requestForm.phone} onChange={e => setRequestForm(current => ({ ...current, phone: e.target.value }))} maxLength={30} /></label><label>Address<input value={requestForm.address} onChange={e => setRequestForm(current => ({ ...current, address: e.target.value }))} maxLength={300} /></label><div className="customer-form-actions"><button type="button" className="customer-secondary" onClick={() => setShowRequestForm(false)}>Cancel</button><button className="customer-primary" disabled={saving || !workshops.length}>{saving ? 'Submitting…' : 'Submit request'}</button></div></form></section></div>}
    </main>
  )
}
