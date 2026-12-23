import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { apiRequest } from './lib/api'
import './Suppliers.css'

type Role = 'OWNER' | 'MANAGER' | 'TECHNICIAN' | 'STOREKEEPER'
type InventoryItem = { id: string; name: string; sku: string; quantity: number }
type Supplier = {
  id: string
  name: string
  contactPerson: string | null
  email: string | null
  phone: string | null
  address: string | null
  createdAt: string
  _count?: { inventoryItems: number }
  inventoryItems?: InventoryItem[]
}
type SupplierForm = { name: string; contactPerson: string; email: string; phone: string; address: string }
const emptyForm: SupplierForm = { name: '', contactPerson: '', email: '', phone: '', address: '' }
function message(error: unknown) { return error instanceof Error ? error.message : 'Something went wrong. Please try again.' }
function date(value: string) {
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function Suppliers({ workshopId, role, onDataChange }: { workshopId: string; role: Role; onDataChange?: () => void }) {
  const base = `/api/workshops/${workshopId}/suppliers`
  const canManage = role === 'OWNER' || role === 'MANAGER'
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [selected, setSelected] = useState<Supplier | null>(null)
  const [form, setForm] = useState<SupplierForm>(emptyForm)
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadSuppliers = useCallback(async () => {
    try {
      const query = new URLSearchParams()
      if (search.trim()) query.set('search', search.trim())
      const suffix = query.toString()
      const data = await apiRequest<Supplier[]>(`${base}${suffix ? `?${suffix}` : ''}`)
      setSuppliers(data)
      setSelected(current => current ? data.find(item => item.id === current.id) ?? null : null)
    } catch (err) { setError(message(err)) }
    finally { setLoading(false) }
  }, [base, search])

  useEffect(() => { void loadSuppliers() }, [loadSuppliers])

  const linkedItems = useMemo(() => suppliers.reduce((sum, supplier) => sum + (supplier._count?.inventoryItems ?? 0), 0), [suppliers])
  function openCreate() { setSelected(null); setEditing(false); setForm(emptyForm); setError(''); setShowForm(true) }

  async function openDetails(supplier: Supplier) {
    setError('')
    try { setSelected(await apiRequest<Supplier>(`${base}/${supplier.id}`)); setShowForm(false) }
    catch (err) { setError(message(err)) }
  }

  function openEdit(supplier: Supplier) {
    setSelected(supplier); setEditing(true)
    setForm({ name: supplier.name, contactPerson: supplier.contactPerson ?? '', email: supplier.email ?? '', phone: supplier.phone ?? '', address: supplier.address ?? '' })
    setError(''); setShowForm(true)
  }

  async function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canManage) return
    setSaving(true); setError('')
    const payload = {
      name: form.name.trim(),
      contactPerson: form.contactPerson.trim() || null,
      email: form.email.trim() || null,
      phone: form.phone.trim() || null,
      address: form.address.trim() || null,
    }
    try {
      if (editing && selected) {
        await apiRequest(`${base}/${selected.id}`, { method: 'PATCH', body: JSON.stringify(payload) })
        setNotice('Supplier updated.')
      } else {
        await apiRequest(base, { method: 'POST', body: JSON.stringify(payload) })
        setNotice('Supplier created.')
      }
      setShowForm(false); setLoading(true); await loadSuppliers(); onDataChange?.()
    } catch (err) { setError(message(err)) }
    finally { setSaving(false) }
  }

  async function deleteSupplier(supplier: Supplier) {
    if (!canManage || !window.confirm(`Delete supplier "${supplier.name}"? Linked inventory items will remain and have their supplier cleared.`)) return
    setSaving(true); setError('')
    try {
      await apiRequest(`${base}/${supplier.id}`, { method: 'DELETE' })
      setSelected(null); setNotice('Supplier deleted. Linked inventory items were retained.')
      setLoading(true); await loadSuppliers(); onDataChange?.()
    } catch (err) { setError(message(err)) }
    finally { setSaving(false) }
  }

  return (
    <section className="sup-page">
      <header className="sup-header">
        <div><div className="sup-eyebrow">WORKSPACE / PROCUREMENT</div><h1>Suppliers</h1><p>Manage supplier contacts and the inventory items they provide.</p></div>
        {canManage && <button className="sup-primary" onClick={openCreate}>＋ Add supplier</button>}
      </header>
      <div className="sup-stats">
        <article><span>Suppliers</span><strong>{suppliers.length}</strong></article>
        <article><span>Linked inventory items</span><strong>{linkedItems}</strong></article>
        <article><span>With contact email</span><strong>{suppliers.filter(item => item.email).length}</strong></article>
      </div>
      {notice && <div className="sup-notice"><span>{notice}</span><button onClick={() => setNotice('')} aria-label="Dismiss notice">×</button></div>}
      {error && <div className="sup-error"><span>{error}</span><button onClick={() => setError('')} aria-label="Dismiss error">×</button></div>}
      <div className="sup-toolbar">
        <label className="sup-search"><span>⌕</span><input value={search} onChange={event => { setError(''); setLoading(true); setSearch(event.target.value) }} placeholder="Search supplier, contact, email or phone" /></label>
        <button className="sup-secondary" onClick={() => { setError(''); setLoading(true); void loadSuppliers() }} disabled={loading}>↻ Refresh</button>
      </div>
      <div className="sup-table-card">
        <div className="sup-table-heading"><div><h2>Supplier directory</h2><span>{suppliers.length} records</span></div></div>
        {loading ? <div className="sup-state">Loading suppliers...</div> : suppliers.length === 0 ? (
          <div className="sup-state"><div className="sup-empty-icon">▧</div><h3>{search ? 'No matching suppliers' : 'No suppliers yet'}</h3><p>{search ? 'Try another search term.' : 'Add suppliers to keep your procurement contacts organised.'}</p>{canManage && !search && <button className="sup-primary" onClick={openCreate}>Add supplier</button>}</div>
        ) : (
          <div className="sup-table-scroll"><table className="sup-table"><thead><tr><th>SUPPLIER</th><th>CONTACT PERSON</th><th>EMAIL</th><th>PHONE</th><th>ITEMS</th><th>ADDED</th><th /></tr></thead>
            <tbody>{suppliers.map(supplier => <tr key={supplier.id}><td><strong>{supplier.name}</strong><small>{supplier.address || 'No address recorded'}</small></td><td>{supplier.contactPerson || '—'}</td><td>{supplier.email || '—'}</td><td>{supplier.phone || '—'}</td><td><span className="sup-count">{supplier._count?.inventoryItems ?? 0}</span></td><td>{date(supplier.createdAt)}</td><td><button className="sup-link" onClick={() => void openDetails(supplier)}>View</button></td></tr>)}</tbody>
          </table></div>
        )}
      </div>
      {(showForm || selected) && <div className="sup-overlay" onMouseDown={event => { if (event.target === event.currentTarget) { setSelected(null); setShowForm(false) } }}>
        <aside className="sup-drawer">
          <div className="sup-drawer-header"><div><span className="sup-eyebrow">{showForm ? 'SUPPLIER FORM' : 'SUPPLIER PROFILE'}</span><h2>{showForm ? (editing ? 'Edit supplier' : 'Add supplier') : selected?.name}</h2></div><button className="sup-close" onClick={() => { setSelected(null); setShowForm(false) }} aria-label="Close">×</button></div>
          {showForm ? <form className="sup-form" onSubmit={submitForm}>
            <label>Supplier name<input required minLength={2} maxLength={150} value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} /></label>
            <label>Contact person<input maxLength={150} value={form.contactPerson} onChange={event => setForm({ ...form, contactPerson: event.target.value })} /></label>
            <label>Email address<input type="email" maxLength={255} value={form.email} onChange={event => setForm({ ...form, email: event.target.value })} /></label>
            <label>Phone number<input type="tel" maxLength={30} value={form.phone} onChange={event => setForm({ ...form, phone: event.target.value })} /></label>
            <label>Address<textarea rows={3} maxLength={500} value={form.address} onChange={event => setForm({ ...form, address: event.target.value })} /></label>
            <div className="sup-form-actions"><button type="button" className="sup-secondary" onClick={() => setShowForm(false)}>Cancel</button><button className="sup-primary" disabled={saving}>{saving ? 'Saving...' : editing ? 'Save changes' : 'Create supplier'}</button></div>
          </form> : selected && <div className="sup-detail">
            <div className="sup-avatar">{selected.name.trim().slice(0, 1).toUpperCase()}</div><h3>{selected.name}</h3><p>{selected._count?.inventoryItems ?? selected.inventoryItems?.length ?? 0} linked inventory items</p>
            <div className="sup-detail-meta"><span>Contact person</span><strong>{selected.contactPerson || 'Not provided'}</strong><span>Email</span><strong>{selected.email || 'Not provided'}</strong><span>Phone</span><strong>{selected.phone || 'Not provided'}</strong><span>Address</span><strong>{selected.address || 'Not provided'}</strong><span>Supplier since</span><strong>{date(selected.createdAt)}</strong></div>
            {selected.inventoryItems && <div className="sup-linked"><h4>Linked inventory</h4>{selected.inventoryItems.length ? selected.inventoryItems.map(item => <div key={item.id}><span><strong>{item.name}</strong><small>{item.sku}</small></span><b>{item.quantity} in stock</b></div>) : <p>No inventory items linked.</p>}</div>}
            {canManage && <div className="sup-detail-actions"><button className="sup-secondary" onClick={() => openEdit(selected)}>Edit supplier</button><button className="sup-danger" disabled={saving} onClick={() => void deleteSupplier(selected)}>Delete supplier</button></div>}
          </div>}
        </aside>
      </div>}
    </section>
  )
}
