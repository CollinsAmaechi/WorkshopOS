import { useCallback, useEffect, useState } from 'react'
import { apiRequest } from './lib/api'
import './ServiceRequests.css'

type ServiceRequest = {
  id: string
  title: string
  description: string | null
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED'
  createdAt: string
  customer: { id: string; name: string; email: string | null; phone: string | null }
  preferredTechnician: { id: string; name: string } | null
  workOrder: { id: string; status: string; assignedToId: string | null } | null
}

export default function ServiceRequests({ workshopId, onDataChange }: { workshopId: string; onDataChange?: () => void }) {
  const [requests, setRequests] = useState<ServiceRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setRequests(await apiRequest<ServiceRequest[]>(\`/api/workshops/\${workshopId}/service-requests\`))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load customer requests.')
    } finally {
      setLoading(false)
    }
  }, [workshopId])

  useEffect(() => { void load() }, [load])

  async function review(request: ServiceRequest, decision: 'ACCEPTED' | 'REJECTED') {
    setSavingId(request.id)
    setError('')
    setNotice('')
    try {
      await apiRequest(\`/api/workshops/\${workshopId}/service-requests/\${request.id}/review\`, {
        method: 'PATCH',
        body: JSON.stringify({ decision }),
      })
      setNotice(decision === 'ACCEPTED'
        ? 'Request accepted and a work order was created.'
        : 'Request rejected.')
      await load()
      onDataChange?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to review this request.')
    } finally {
      setSavingId('')
    }
  }

  const pending = requests.filter(request => request.status === 'PENDING').length

  return (
    <section className="service-requests-page">
      <header className="service-requests-header">
        <div><p className="service-requests-eyebrow">CUSTOMER MANAGEMENT</p><h1>Service requests</h1><p>Review customer requests and convert accepted requests into work orders.</p></div>
        <button className="service-requests-refresh" onClick={() => void load()} disabled={loading}>Refresh</button>
      </header>
      <div className="service-requests-stats"><article><span>Total requests</span><strong>{requests.length}</strong></article><article><span>Awaiting review</span><strong>{pending}</strong></article><article><span>Accepted</span><strong>{requests.filter(r => r.status === 'ACCEPTED').length}</strong></article></div>
      {error && <div className="service-requests-error" role="alert">{error}</div>}
      {notice && <div className="service-requests-notice" role="status">{notice}</div>}
      <div className="service-requests-list">
        {loading ? <div className="service-requests-empty">Loading service requests…</div> : requests.length === 0 ? <div className="service-requests-empty"><strong>No customer requests yet</strong><span>Requests submitted through the customer portal will appear here.</span></div> : requests.map(request => (
          <article className="service-request-card" key={request.id}>
            <div className="service-request-top"><div><span className="service-request-customer">{request.customer.name}</span><h2>{request.title}</h2></div><span className={\`service-request-status status-\${request.status.toLowerCase()}\`}>{request.status.replaceAll('_', ' ')}</span></div>
            {request.description && <p className="service-request-description">{request.description}</p>}
            <div className="service-request-meta"><span>{request.customer.email || 'No email'}</span><span>{request.customer.phone || 'No phone'}</span><span>Submitted {new Date(request.createdAt).toLocaleDateString()}</span>{request.preferredTechnician && <span>Preferred: {request.preferredTechnician.name}</span>}{request.workOrder && <span>Work order: {request.workOrder.status.replaceAll('_', ' ')}</span>}</div>
            {request.status === 'PENDING' && <div className="service-request-actions"><button className="service-request-reject" disabled={savingId === request.id} onClick={() => void review(request, 'REJECTED')}>{savingId === request.id ? 'Saving…' : 'Reject'}</button><button className="service-request-accept" disabled={savingId === request.id} onClick={() => void review(request, 'ACCEPTED')}>{savingId === request.id ? 'Saving…' : 'Accept & create work order'}</button></div>}
          </article>
        ))}
      </div>
    </section>
  )
}
