import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { apiRequest } from './lib/api'
import './Assets.css'

type Role = 'OWNER' | 'MANAGER' | 'TECHNICIAN' | 'STOREKEEPER'
type AssetStatus = 'ACTIVE' | 'MAINTENANCE' | 'RETIRED'
type Asset = {
  id: string
  name: string
  serialNumber: string | null
  category: string | null
  status: AssetStatus
  purchaseDate: string | null
  location: string | null
  createdAt: string
  _count?: { maintenanceRecords: number }
}
type AssetForm = { name: string; serialNumber: string; category: string; purchaseDate: string; location: string }
const emptyForm: AssetForm = { name: '', serialNumber: '', category: '', purchaseDate: '', location: '' }
const statuses: Array<'ALL' | AssetStatus> = ['ALL', 'ACTIVE', 'MAINTENANCE', 'RETIRED']
function label(value: string) { return value.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, char => char.toUpperCase()) }
function date(value?: string | null) { if (!value) return 'Not set'; const parsed = new Date(value); return Number.isNaN(parsed.getTime()) ? 'Not set' : parsed.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) }
function errorMessage(error: unknown) { return error instanceof Error ? error.message : 'Something went wrong. Please try again.' }

export default function Assets({ workshopId, role, onDataChange }: { workshopId: string; role: Role; onDataChange?: () => void }) {
  const base = `/api/workshops/${workshopId}/assets`
  const canManage = role === 'OWNER' || role === 'MANAGER'
  const [assets, setAssets] = useState<Asset[]>([])
  const [selected, setSelected] = useState<Asset | null>(null)
  const [form, setForm] = useState<AssetForm>(emptyForm)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'ALL' | AssetStatus>('ALL')
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadAssets = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const query = new URLSearchParams()
      if (search.trim()) query.set('search', search.trim())
      if (statusFilter !== 'ALL') query.set('status', statusFilter)
      const suffix = query.toString()
      const result = await apiRequest<Asset[]>(`${base}${suffix ? `?${suffix}` : ''}`)
      setAssets(result)
      setSelected(current => current ? result.find(item => item.id === current.id) ?? null : null)
    } catch (err) { setError(errorMessage(err)) }
    finally { setLoading(false) }
  }, [base, search, statusFilter])

  useEffect(() => { void loadAssets() }, [loadAssets])

  const summary = useMemo(() => ({
    active: assets.filter(item => item.status === 'ACTIVE').length,
    maintenance: assets.filter(item => item.status === 'MAINTENANCE').length,
    retired: assets.filter(item => item.status === 'RETIRED').length,
  }), [assets])

  function openCreate() { setSelected(null); setEditing(false); setForm(emptyForm); setError(''); setShowForm(true) }
  function openEdit(asset: Asset) {
    setSelected(asset); setEditing(true)
    setForm({ name: asset.name, serialNumber: asset.serialNumber ?? '', category: asset.category ?? '', purchaseDate: asset.purchaseDate ? asset.purchaseDate.slice(0, 10) : '', location: asset.location ?? '' })
    setError(''); setShowForm(true)
  }
  async function openDetails(asset: Asset) {
    setError('')
    try { setSelected(await apiRequest<Asset>(`${base}/${asset.id}`)); setShowForm(false) }
    catch (err) { setError(errorMessage(err)) }
  }
  async function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canManage) return
    setSaving(true); setError('')
    const payload = { name: form.name.trim(), serialNumber: form.serialNumber.trim() || null, category: form.category.trim() || null, purchaseDate: form.purchaseDate || null, location: form.location.trim() || null }
    try {
      if (editing && selected) {
        await apiRequest(`${base}/${selected.id}`, { method: 'PATCH', body: JSON.stringify(payload) })
        setNotice('Asset updated.')
      } else {
        await apiRequest(base, { method: 'POST', body: JSON.stringify(payload) })
        setNotice('Asset registered.')
      }
      setShowForm(false); setSelected(null); await loadAssets(); onDataChange?.()
    } catch (err) { setError(errorMessage(err)) }
    finally { setSaving(false) }
  }
  async function changeStatus(asset: Asset, status: AssetStatus) {
    if (!canManage) return
    setSaving(true); setError('')
    try {
      const updated = await apiRequest<Asset>(`${base}/${asset.id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) })
      setSelected(updated); setNotice(`${asset.name} marked ${label(status).toLowerCase()}.`)
      await loadAssets(); setSelected(updated); onDataChange?.()
    } catch (err) { setError(errorMessage(err)) }
    finally { setSaving(false) }
  }
  const allowedNext = (status: AssetStatus): AssetStatus[] => status === 'ACTIVE' ? ['MAINTENANCE', 'RETIRED'] : status === 'MAINTENANCE' ? ['ACTIVE', 'RETIRED'] : []

  return (
    <section className="asset-page">
      <header className="asset-header"><div><div className="asset-eyebrow">WORKSPACE / EQUIPMENT</div><h1>Assets</h1><p>Register workshop equipment and track its operational status.</p></div>{canManage && <button className="asset-primary" onClick={openCreate}>＋ Register asset</button>}</header>
      <div className="asset-stats"><article><span>Total assets</span><strong>{assets.length}</strong></article><article><span>Active</span><strong>{summary.active}</strong></article><article><span>In maintenance</span><strong>{summary.maintenance}</strong></article><article><span>Retired</span><strong>{summary.retired}</strong></article></div>
      {notice && <div className="asset-notice"><span>{notice}</span><button onClick={() => setNotice('')} aria-label="Dismiss notice">×</button></div>}
      {error && <div className="asset-error"><span>{error}</span><button onClick={() => setError('')} aria-label="Dismiss error">×</button></div>}
      <div className="asset-toolbar"><label className="asset-search"><span>⌕</span><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search name, serial number, category or location" /></label><select value={statusFilter} onChange={event => setStatusFilter(event.target.value as 'ALL' | AssetStatus)}>{statuses.map(status => <option key={status} value={status}>{status === 'ALL' ? 'All statuses' : label(status)}</option>)}</select><button className="asset-secondary" onClick={() => void loadAssets()} disabled={loading}>↻ Refresh</button></div>
      <div className="asset-table-card"><div className="asset-table-heading"><div><h2>Asset register</h2><span>{assets.length} records</span></div></div>
        {loading ? <div className="asset-state">Loading assets...</div> : assets.length === 0 ? <div className="asset-state"><div className="asset-empty-icon">▧</div><h3>{search || statusFilter !== 'ALL' ? 'No matching assets' : 'No assets registered'}</h3><p>{search || statusFilter !== 'ALL' ? 'Change your search or filter.' : 'Register workshop equipment to start tracking maintenance.'}</p>{canManage && !search && statusFilter === 'ALL' && <button className="asset-primary" onClick={openCreate}>Register asset</button>}</div> : <div className="asset-table-scroll"><table className="asset-table"><thead><tr><th>ASSET</th><th>CATEGORY</th><th>SERIAL NUMBER</th><th>LOCATION</th><th>STATUS</th><th>MAINTENANCE</th><th /></tr></thead><tbody>{assets.map(asset => <tr key={asset.id}><td><strong>{asset.name}</strong><small>Added {date(asset.createdAt)}</small></td><td>{asset.category || '—'}</td><td>{asset.serialNumber || '—'}</td><td>{asset.location || '—'}</td><td><span className={`asset-status status-${asset.status.toLowerCase()}`}>{label(asset.status)}</span></td><td>{asset._count?.maintenanceRecords ?? 0}</td><td><button className="asset-link" onClick={() => void openDetails(asset)}>View</button></td></tr>)}</tbody></table></div>}
      </div>
      {(showForm || selected) && <div className="asset-overlay" onMouseDown={event => { if (event.target === event.currentTarget) { setSelected(null); setShowForm(false) } }}><aside className="asset-drawer"><div className="asset-drawer-header"><div><span className="asset-eyebrow">{showForm ? 'ASSET FORM' : 'ASSET PROFILE'}</span><h2>{showForm ? (editing ? 'Edit asset' : 'Register asset') : selected?.name}</h2></div><button className="asset-close" onClick={() => { setSelected(null); setShowForm(false) }} aria-label="Close">×</button></div>
        {showForm ? <form className="asset-form" onSubmit={submitForm}><label>Asset name<input required minLength={2} maxLength={150} value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} /></label><label>Category<input maxLength={100} value={form.category} onChange={event => setForm({ ...form, category: event.target.value })} placeholder="e.g. Diagnostic equipment" /></label><label>Serial number<input maxLength={150} value={form.serialNumber} onChange={event => setForm({ ...form, serialNumber: event.target.value })} /></label><label>Location<input maxLength={255} value={form.location} onChange={event => setForm({ ...form, location: event.target.value })} placeholder="e.g. Service bay 2" /></label><label>Purchase date<input type="date" value={form.purchaseDate} onChange={event => setForm({ ...form, purchaseDate: event.target.value })} /></label><div className="asset-form-actions"><button type="button" className="asset-secondary" onClick={() => setShowForm(false)}>Cancel</button><button className="asset-primary" disabled={saving}>{saving ? 'Saving...' : editing ? 'Save changes' : 'Register asset'}</button></div></form> : selected && <div className="asset-detail"><span className={`asset-status status-${selected.status.toLowerCase()}`}>{label(selected.status)}</span><div className="asset-detail-grid"><span>Category</span><strong>{selected.category || 'Not recorded'}</strong><span>Serial number</span><strong>{selected.serialNumber || 'Not recorded'}</strong><span>Location</span><strong>{selected.location || 'Not recorded'}</strong><span>Purchase date</span><strong>{date(selected.purchaseDate)}</strong><span>Maintenance records</span><strong>{selected._count?.maintenanceRecords ?? 0}</strong><span>Registered</span><strong>{date(selected.createdAt)}</strong></div>{canManage && selected.status !== 'RETIRED' && <><div className="asset-detail-actions">{selected.status !== 'RETIRED' && <button className="asset-secondary" onClick={() => openEdit(selected)}>Edit asset</button>}</div><div className="asset-status-actions"><h3>Change status</h3><div>{allowedNext(selected.status).map(status => <button key={status} className={status === 'RETIRED' ? 'asset-danger' : 'asset-secondary'} disabled={saving} onClick={() => void changeStatus(selected, status)}>{label(status)}</button>)}</div></div></>}</div>}
      </aside></div>}
    </section>
  )
}
