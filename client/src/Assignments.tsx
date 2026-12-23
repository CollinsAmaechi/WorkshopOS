import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiRequest } from './lib/api'
import './Assignments.css'

type Role = 'OWNER' | 'MANAGER' | 'TECHNICIAN' | 'STOREKEEPER' | string
type WorkOrder = { id: string; title: string; priority: string; status: string; assignedToId: string | null; customer?: { name: string } | null }
type Request = {
  id: string
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  createdAt: string
  user?: { id: string; name: string; email: string }
  workOrder: { id: string; title: string; priority: string; status: string; assignedToId: string | null }
}

const label = (value: string) => value.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase())
const date = (value: string) => new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export default function Assignments({ workshopId, role, onDataChange }: { workshopId: string; role: Role; onDataChange?: () => void }) {
  const base = `/api/workshops/${workshopId}`
  const canReview = role === 'OWNER' || role === 'MANAGER'
  const isTechnician = role === 'TECHNICIAN'
  const [orders, setOrders] = useState<WorkOrder[]>([])
  const [requests, setRequests] = useState<Request[]>([])
  const [filter, setFilter] = useState('PENDING')
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      if (canReview) {
        const [allRequests, availableOrders] = await Promise.all([
          apiRequest<Request[]>(`${base}/assignment-requests?status=${filter}`),
          apiRequest<WorkOrder[]>(`${base}/work-orders`),
        ])
        setRequests(allRequests); setOrders(availableOrders)
      } else if (isTechnician) {
        const [mine, availableOrders] = await Promise.all([
          apiRequest<Request[]>(`${base}/my-assignment-requests`),
          apiRequest<WorkOrder[]>(`${base}/work-orders`),
        ])
        setRequests(mine); setOrders(availableOrders)
      } else {
        setRequests([]); setOrders([])
      }
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to load assignment requests.') }
    finally { setLoading(false) }
  }, [base, canReview, filter, isTechnician])

  useEffect(() => { void load() }, [load])

  const openOrders = useMemo(() => orders.filter(order => order.status === 'OPEN' && !order.assignedToId), [orders])
  const myRequestIds = useMemo(() => new Set(requests.filter(item => item.status === 'PENDING').map(item => item.workOrder.id)), [requests])

  async function requestJob(order: WorkOrder) {
    setBusyId(order.id); setError(''); setNotice('')
    try {
      await apiRequest(`${base}/work-orders/${order.id}/requests`, { method: 'POST' })
      setNotice('Assignment request sent for manager review.')
      await load(); onDataChange?.()
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to request this work order.') }
    finally { setBusyId('') }
  }

  async function review(item: Request, decision: 'approve' | 'reject') {
    setBusyId(item.id); setError(''); setNotice('')
    try {
      await apiRequest(`${base}/assignment-requests/${item.id}/${decision}`, { method: 'PATCH' })
      setNotice(decision === 'approve' ? 'Request approved and work order assigned.' : 'Request rejected.')
      await load(); onDataChange?.()
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to review this request.') }
    finally { setBusyId('') }
  }

  return <section className="assignments-page">
    <div className="page-heading">
      <div><p className="eyebrow">WORKFORCE</p><h1>Work assignments</h1><p className="page-description">{canReview ? 'Review technician requests and keep unassigned jobs moving.' : 'Request available work orders and track approval from your manager.'}</p></div>
      <button className="secondary-button" onClick={() => void load()} disabled={loading}>↻ Refresh</button>
    </div>
    {error && <div className="assignment-alert error">{error}</div>}
    {notice && <div className="assignment-alert success">{notice}</div>}
    {role === 'STOREKEEPER' ? <div className="assignment-empty"><strong>Assignments are not available for this role.</strong><span>Ask a workshop manager if you need technician access.</span></div> : <>
      {canReview ? <section className="panel assignment-panel">
        <div className="panel-heading"><div><h2>Technician requests</h2><p>Approving one request assigns the work order and closes competing requests.</p></div>
          <select aria-label="Request status" value={filter} onChange={e => setFilter(e.target.value)}><option value="PENDING">Pending</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option></select>
        </div>
        {loading ? <p className="assignment-muted">Loading requests…</p> : requests.length === 0 ? <div className="assignment-empty"><strong>No {filter.toLowerCase()} requests</strong><span>New technician requests will appear here.</span></div> :
          <div className="assignment-list">{requests.map(item => <article className="assignment-row" key={item.id}>
            <div className="assignment-main"><strong>{item.workOrder.title}</strong><span>{item.user?.name ?? 'Technician'} · {item.user?.email ?? ''}</span><small>{label(item.workOrder.priority)} priority · {date(item.createdAt)}</small></div>
            <span className={`assignment-status ${item.status.toLowerCase()}`}>{label(item.status)}</span>
            {item.status === 'PENDING' && <div className="assignment-actions"><button className="primary-button" disabled={busyId === item.id} onClick={() => void review(item, 'approve')}>Approve</button><button className="secondary-button" disabled={busyId === item.id} onClick={() => void review(item, 'reject')}>Reject</button></div>}
          </article>)}</div>}
      </section> : <section className="panel assignment-panel">
        <div className="panel-heading"><div><h2>Available work orders</h2><p>Only open, unassigned jobs can be requested.</p></div><span className="assignment-count">{openOrders.length} available</span></div>
        {loading ? <p className="assignment-muted">Loading available work…</p> : openOrders.length === 0 ? <div className="assignment-empty"><strong>No available work orders</strong><span>Check back later for new jobs.</span></div> :
          <div className="assignment-list">{openOrders.map(order => <article className="assignment-row" key={order.id}>
            <div className="assignment-main"><strong>{order.title}</strong><span>{order.customer?.name ?? 'No customer'}</span><small>{label(order.priority)} priority</small></div>
            {myRequestIds.has(order.id) ? <span className="assignment-status pending">Request pending</span> : <button className="primary-button" disabled={busyId === order.id} onClick={() => void requestJob(order)}>{busyId === order.id ? 'Sending…' : 'Request job'}</button>}
          </article>)}</div>}
      </section>}
      {isTechnician && <section className="panel assignment-panel"><div className="panel-heading"><div><h2>My requests</h2><p>Track your previous requests and decisions.</p></div></div>
        {loading ? <p className="assignment-muted">Loading…</p> : requests.length === 0 ? <div className="assignment-empty"><strong>No requests yet</strong><span>Your submitted requests will be listed here.</span></div> :
          <div className="assignment-list">{requests.map(item => <article className="assignment-row" key={item.id}><div className="assignment-main"><strong>{item.workOrder.title}</strong><small>{date(item.createdAt)}</small></div><span className={`assignment-status ${item.status.toLowerCase()}`}>{label(item.status)}</span></article>)}</div>}
      </section>}
    </>}
  </section>
}
