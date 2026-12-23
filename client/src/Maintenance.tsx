import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { apiRequest } from './lib/api'
import './Maintenance.css'

type Role = 'OWNER' | 'MANAGER' | 'TECHNICIAN' | 'STOREKEEPER'
type MaintenanceStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'
type Asset = { id: string; name: string; status: string; serialNumber: string | null }
type Member = { id: string; userId: string; role: Role; user: { id: string; name: string; email: string } }
type RecordItem = {
  id: string
  assetId: string
  title: string
  description: string | null
  status: MaintenanceStatus
  scheduledDate: string | null
  completedDate: string | null
  cost: number | string | null
  assignedToId: string | null
  createdAt: string
  asset: { id: string; name: string; serialNumber: string | null; category: string | null; status: string; location: string | null }
  assignedTo: { id: string; name: string } | null
  performedBy: { id: string; name: string } | null
}
type FormState = { assetId: string; title: string; description: string; scheduledDate: string; cost: string; assignedToId: string }
const emptyForm: FormState = { assetId: '', title: '', description: '', scheduledDate: '', cost: '', assignedToId: '' }
const statusOptions: Array<'ALL' | MaintenanceStatus> = ['ALL', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']
function label(value: string) { return value.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, char => char.toUpperCase()) }
function date(value?: string | null) { if (!value) return 'Not set'; const parsed = new Date(value); return Number.isNaN(parsed.getTime()) ? 'Not set' : parsed.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) }
function errorMessage(error: unknown) { return error instanceof Error ? error.message : 'Something went wrong. Please try again.' }

export default function Maintenance({ workshopId, role, onDataChange }: { workshopId: string; role: Role; onDataChange?: () => void }) {
  const base = `/api/workshops/${workshopId}`
  const canManage = role === 'OWNER' || role === 'MANAGER'
  const canUpdateStatus = canManage || role === 'TECHNICIAN'
  const [records, setRecords] = useState<RecordItem[]>([])
  const [assets, setAssets] = useState<Asset[]>([])
  const [members, setMembers] = useState<Member[]>([])
  const [selected, setSelected] = useState<RecordItem | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'ALL' | MaintenanceStatus>('ALL')
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadRecords = useCallback(async () => {
    setLoading(true); setError('')
    try { setRecords(await apiRequest<RecordItem[]>(`${base}/maintenance`)) }
    catch (err) { setError(errorMessage(err)) }
    finally { setLoading(false) }
  }, [base])

  const loadOptions = useCallback(async () => {
    try {
      const [assetResult, memberResult] = await Promise.all([
        apiRequest<Asset[]>(`${base}/assets`),
        apiRequest<Member[]>(`${base}/members`),
      ])
      setAssets(assetResult); setMembers(memberResult)
    } catch { setAssets([]); setMembers([]) }
  }, [base])

  useEffect(() => { void loadRecords(); void loadOptions() }, [loadRecords, loadOptions])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return records.filter(record => {
      const matchesTerm = !term || record.title.toLowerCase().includes(term) || record.asset.name.toLowerCase().includes(term) || (record.assignedTo?.name ?? '').toLowerCase().includes(term)
      return matchesTerm && (statusFilter === 'ALL' || record.status === statusFilter)
    })
  }, [records, search, statusFilter])

  const summary = useMemo(() => ({
    scheduled: records.filter(item => item.status === 'SCHEDULED').length,
    inProgress: records.filter(item => item.status === 'IN_PROGRESS').length,
    completed: records.filter(item => item.status === 'COMPLETED').length,
    cancelled: records.filter(item => item.status === 'CANCELLED').length,
  }), [records])

  function openCreate() {
    setSelected(null); setEditing(false)
    setForm({ ...emptyForm, assetId: assets.find(asset => asset.status !== 'RETIRED')?.id ?? '' })
    setError(''); setShowForm(true)
  }
  function openEdit(record: RecordItem) {
    setSelected(record); setEditing(true)
    setForm({ assetId: record.assetId, title: record.title, description: record.description ?? '', scheduledDate: record.scheduledDate ? record.scheduledDate.slice(0, 10) : '', cost: record.cost == null ? '' : String(record.cost), assignedToId: record.assignedToId ?? '' })
    setError(''); setShowForm(true)
  }
  async function openDetails(record: RecordItem) {
    setError('')
    try { setSelected(await apiRequest<RecordItem>(`${base}/maintenance/${record.id}`)); setShowForm(false) }
    catch (err) { setError(errorMessage(err)) }
  }
  async function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canManage) return
    setSaving(true); setError('')
    const payload = editing
      ? { title: form.title.trim(), description: form.description.trim() || null, scheduledDate: form.scheduledDate || null, cost: form.cost === '' ? null : Number(form.cost), assignedToId: form.assignedToId || null }
      : { assetId: form.assetId, title: form.title.trim(), description: form.description.trim() || null, scheduledDate: form.scheduledDate || null, cost: form.cost === '' ? null : Number(form.cost) }
    try {
      if (editing && selected) {
        await apiRequest(`${base}/maintenance/${selected.id}`, { method: 'PATCH', body: JSON.stringify(payload) })
        setNotice('Maintenance record updated.')
      } else {
        await apiRequest(`${base}/maintenance`, { method: 'POST', body: JSON.stringify(payload) })
        setNotice('Maintenance scheduled.')
      }
      setShowForm(false); setSelected(null); await loadRecords(); onDataChange?.()
    } catch (err) { setError(errorMessage(err)) }
    finally { setSaving(false) }
  }
  async function changeStatus(record: RecordItem, status: MaintenanceStatus) {
    if (!canUpdateStatus) return
    setSaving(true); setError('')
    try {
      const updated = await apiRequest<RecordItem>(`${base}/maintenance/${record.id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) })
      setSelected(updated); setNotice(`Maintenance marked ${label(status).toLowerCase()}.`)
      await loadRecords(); setSelected(updated); onDataChange?.()
    } catch (err) { setError(errorMessage(err)) }
    finally { setSaving(false) }
  }
  function nextStatuses(status: MaintenanceStatus): MaintenanceStatus[] {
    if (status === 'SCHEDULED') return ['IN_PROGRESS', ...(canManage ? ['CANCELLED' as const] : [])]
    if (status === 'IN_PROGRESS') return ['COMPLETED', ...(canManage ? ['CANCELLED' as const] : [])]
    return []
  }

  return (
    <section className="maint-page">
      <header className="maint-header"><div><div className="maint-eyebrow">WORKSPACE / EQUIPMENT</div><h1>Maintenance</h1><p>Schedule servicing, assign technicians and track completion.</p></div>{canManage && <button className="maint-primary" onClick={openCreate} disabled={!assets.some(asset => asset.status !== 'RETIRED')}>＋ Schedule maintenance</button>}</header>
      <div className="maint-stats"><article><span>Scheduled</span><strong>{summary.scheduled}</strong></article><article><span>In progress</span><strong>{summary.inProgress}</strong></article><article><span>Completed</span><strong>{summary.completed}</strong></article><article><span>Cancelled</span><strong>{summary.cancelled}</strong></article></div>
      {notice && <div className="maint-notice"><span>{notice}</span><button onClick={() => setNotice('')} aria-label="Dismiss notice">×</button></div>}
      {error && <div className="maint-error"><span>{error}</span><button onClick={() => setError('')} aria-label="Dismiss error">×</button></div>}
      <div className="maint-toolbar"><label className="maint-search"><span>⌕</span><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search maintenance or asset" /></label><select value={statusFilter} onChange={event => setStatusFilter(event.target.value as 'ALL' | MaintenanceStatus)}>{statusOptions.map(status => <option key={status} value={status}>{status === 'ALL' ? 'All statuses' : label(status)}</option>)}</select><button className="maint-secondary" onClick={() => void loadRecords()} disabled={loading}>↻ Refresh</button></div>
      <div className="maint-table-card"><div className="maint-table-heading"><div><h2>Maintenance schedule</h2><span>{filtered.length} records</span></div></div>
        {loading ? <div className="maint-state">Loading maintenance records...</div> : filtered.length === 0 ? <div className="maint-state"><div className="maint-empty-icon">◷</div><h3>{search || statusFilter !== 'ALL' ? 'No matching records' : 'No maintenance scheduled'}</h3><p>{search || statusFilter !== 'ALL' ? 'Change your search or filter.' : 'Schedule maintenance to keep workshop equipment in good condition.'}</p>{canManage && !search && statusFilter === 'ALL' && <button className="maint-primary" onClick={openCreate} disabled={!assets.some(asset => asset.status !== 'RETIRED')}>Schedule maintenance</button>}</div> : <div className="maint-table-scroll"><table className="maint-table"><thead><tr><th>MAINTENANCE</th><th>ASSET</th><th>ASSIGNED TO</th><th>SCHEDULED</th><th>STATUS</th><th>COST</th><th /></tr></thead><tbody>{filtered.map(record => <tr key={record.id}><td><strong>{record.title}</strong><small>{record.description || 'No description'}</small></td><td>{record.asset.name}</td><td>{record.assignedTo?.name || 'Unassigned'}</td><td>{date(record.scheduledDate)}</td><td><span className={`maint-status status-${record.status.toLowerCase()}`}>{label(record.status)}</span></td><td>{record.cost == null ? '—' : Number(record.cost).toLocaleString(undefined, { style: 'currency', currency: 'NGN', maximumFractionDigits: 2 })}</td><td><button className="maint-link" onClick={() => void openDetails(record)}>View</button></td></tr>)}</tbody></table></div>}
      </div>
      {(showForm || selected) && <div className="maint-overlay" onMouseDown={event => { if (event.target === event.currentTarget) { setSelected(null); setShowForm(false) } }}><aside className="maint-drawer"><div className="maint-drawer-header"><div><span className="maint-eyebrow">{showForm ? 'MAINTENANCE FORM' : 'MAINTENANCE DETAILS'}</span><h2>{showForm ? (editing ? 'Edit maintenance' : 'Schedule maintenance') : selected?.title}</h2></div><button className="maint-close" onClick={() => { setSelected(null); setShowForm(false) }} aria-label="Close">×</button></div>
        {showForm ? <form className="maint-form" onSubmit={submitForm}>{!editing && <label>Asset<select required value={form.assetId} onChange={event => setForm({ ...form, assetId: event.target.value })}><option value="">Select an asset</option>{assets.filter(asset => asset.status !== 'RETIRED').map(asset => <option key={asset.id} value={asset.id}>{asset.name}{asset.serialNumber ? ` · ${asset.serialNumber}` : ''}</option>)}</select></label>}<label>Maintenance title<input required minLength={3} maxLength={150} value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} placeholder="e.g. Quarterly equipment servicing" /></label><label>Description<textarea rows={3} maxLength={2000} value={form.description} onChange={event => setForm({ ...form, description: event.target.value })} /></label><div className="maint-form-grid"><label>Scheduled date<input type="date" value={form.scheduledDate} onChange={event => setForm({ ...form, scheduledDate: event.target.value })} /></label><label>Estimated cost (₦)<input type="number" min="0" step="0.01" value={form.cost} onChange={event => setForm({ ...form, cost: event.target.value })} /></label></div>{editing && <label>Assign technician<select value={form.assignedToId} onChange={event => setForm({ ...form, assignedToId: event.target.value })}><option value="">Unassigned</option>{members.filter(member => member.role === 'TECHNICIAN').map(member => <option key={member.userId} value={member.userId}>{member.user.name}</option>)}</select></label>}<div className="maint-form-actions"><button type="button" className="maint-secondary" onClick={() => setShowForm(false)}>Cancel</button><button className="maint-primary" disabled={saving}>{saving ? 'Saving...' : editing ? 'Save changes' : 'Schedule maintenance'}</button></div></form> : selected && <div className="maint-detail"><span className={`maint-status status-${selected.status.toLowerCase()}`}>{label(selected.status)}</span><h3>{selected.asset.name}</h3><p>{selected.description || 'No description provided.'}</p><div className="maint-detail-grid"><span>Assigned technician</span><strong>{selected.assignedTo?.name || 'Unassigned'}</strong><span>Scheduled date</span><strong>{date(selected.scheduledDate)}</strong><span>Completed date</span><strong>{date(selected.completedDate)}</strong><span>Cost</span><strong>{selected.cost == null ? 'Not recorded' : Number(selected.cost).toLocaleString(undefined, { style: 'currency', currency: 'NGN' })}</strong><span>Performed by</span><strong>{selected.performedBy?.name || 'Not recorded'}</strong></div>{canManage && !['COMPLETED', 'CANCELLED'].includes(selected.status) && <div className="maint-detail-actions"><button className="maint-secondary" onClick={() => openEdit(selected)}>Edit record</button></div>}{canUpdateStatus && nextStatuses(selected.status).length > 0 && <div className="maint-status-actions"><h4>Update status</h4><div>{nextStatuses(selected.status).map(status => <button key={status} className={status === 'CANCELLED' ? 'maint-danger' : 'maint-primary'} disabled={saving} onClick={() => void changeStatus(selected, status)}>{label(status)}</button>)}</div></div>}</div>}
      </aside></div>}
    </section>
  )
}
