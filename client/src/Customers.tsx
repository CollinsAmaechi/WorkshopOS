import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { apiRequest } from './lib/api'
import './Customers.css'

type Role = 'OWNER' | 'MANAGER' | 'TECHNICIAN' | 'STOREKEEPER'

type Customer = {
  id: string
  name: string
  email: string | null
  phone: string | null
  address: string | null
  createdAt: string
  _count?: { workOrders: number }
}

type CustomerForm = {
  name: string
  email: string
  phone: string
  address: string
}

const emptyForm: CustomerForm = { name: '', email: '', phone: '', address: '' }

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
}

function date(value: string) {
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime())
    ? '—'
    : parsed.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function Customers({
  workshopId,
  role,
  onDataChange,
}: {
  workshopId: string
  role: Role
  onDataChange?: () => void
}) {
  const base = `/api/workshops/${workshopId}/customers`
  const canManage = role === 'OWNER' || role === 'MANAGER'

  const [customers, setCustomers] = useState<Customer[]>([])
  const [selected, setSelected] = useState<Customer | null>(null)
  const [form, setForm] = useState<CustomerForm>(emptyForm)
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadCustomers = useCallback(async () => {
    try {
      const query = new URLSearchParams()
      if (search.trim()) query.set('search', search.trim())
      const queryString = query.toString()
      const data = await apiRequest<Customer[]>(`${base}${queryString ? `?${queryString}` : ''}`)
      setCustomers(data)
      setSelected((current) => current ? data.find((item) => item.id === current.id) ?? null : null)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [base, search])

  useEffect(() => {
    void loadCustomers()
  }, [loadCustomers])

  const totalWorkOrders = useMemo(
    () => customers.reduce((sum, customer) => sum + (customer._count?.workOrders ?? 0), 0),
    [customers],
  )

  function openCreate() {
    setSelected(null)
    setEditing(false)
    setForm(emptyForm)
    setError('')
    setShowForm(true)
  }

  async function openDetails(customer: Customer) {
    setError('')
    try {
      const detail = await apiRequest<Customer>(`${base}/${customer.id}`)
      setSelected(detail)
      setShowForm(false)
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  function openEdit(customer: Customer) {
    setSelected(customer)
    setEditing(true)
    setForm({
      name: customer.name,
      email: customer.email ?? '',
      phone: customer.phone ?? '',
      address: customer.address ?? '',
    })
    setError('')
    setShowForm(true)
  }

  async function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canManage) return

    setSaving(true)
    setError('')
    const payload = {
      name: form.name.trim(),
      email: form.email.trim() || null,
      phone: form.phone.trim() || null,
      address: form.address.trim() || null,
    }

    try {
      if (editing && selected) {
        await apiRequest(`${base}/${selected.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        })
        setNotice('Customer updated.')
      } else {
        await apiRequest(base, {
          method: 'POST',
          body: JSON.stringify(payload),
        })
        setNotice('Customer created.')
      }
      setShowForm(false)
      setLoading(true)
      await loadCustomers()
      onDataChange?.()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function deleteCustomer(customer: Customer) {
    if (!canManage) return
    if (!window.confirm(`Delete customer "${customer.name}"? Work-order links will be cleared. Customer service history is protected.`)) return

    setSaving(true)
    setError('')
    try {
      await apiRequest(`${base}/${customer.id}`, { method: 'DELETE' })
      setSelected(null)
      setNotice('Customer deleted.')
      setLoading(true)
      await loadCustomers()
      onDataChange?.()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="cus-page">
      <header className="cus-header">
        <div>
          <div className="cus-eyebrow">WORKSPACE / RELATIONSHIPS</div>
          <h1>Customers</h1>
          <p>Maintain customer contact details and see their workshop activity.</p>
        </div>
        {canManage && <button className="cus-primary" onClick={openCreate}>＋ Add customer</button>}
      </header>

      <div className="cus-stats">
        <article><span>Customers</span><strong>{customers.length}</strong></article>
        <article><span>Linked work orders</span><strong>{totalWorkOrders}</strong></article>
        <article><span>With contact email</span><strong>{customers.filter((item) => item.email).length}</strong></article>
      </div>

      {notice && <div className="cus-notice"><span>{notice}</span><button onClick={() => setNotice('')} aria-label="Dismiss notice">×</button></div>}
      {error && <div className="cus-error"><span>{error}</span><button onClick={() => setError('')} aria-label="Dismiss error">×</button></div>}

      <div className="cus-toolbar">
        <label className="cus-search"><span>⌕</span><input value={search} onChange={(event) => { setError(''); setLoading(true); setSearch(event.target.value) }} placeholder="Search name, email or phone" /></label>
        <button className="cus-secondary" onClick={() => { setError(''); setLoading(true); void loadCustomers() }} disabled={loading}>↻ Refresh</button>
      </div>

      <div className="cus-table-card">
        <div className="cus-table-heading"><div><h2>Customer directory</h2><span>{customers.length} records</span></div></div>
        {loading ? (
          <div className="cus-state">Loading customers...</div>
        ) : customers.length === 0 ? (
          <div className="cus-state"><div className="cus-empty-icon">♙</div><h3>{search ? 'No matching customers' : 'No customers yet'}</h3><p>{search ? 'Try another search term.' : 'Add customer records to connect them to work orders.'}</p>{canManage && !search && <button className="cus-primary" onClick={openCreate}>Add customer</button>}</div>
        ) : (
          <div className="cus-table-scroll">
            <table className="cus-table">
              <thead><tr><th>CUSTOMER</th><th>EMAIL</th><th>PHONE</th><th>WORK ORDERS</th><th>ADDED</th><th /></tr></thead>
              <tbody>
                {customers.map((customer) => (
                  <tr key={customer.id}>
                    <td><strong>{customer.name}</strong><small>{customer.address || 'No address recorded'}</small></td>
                    <td>{customer.email || '—'}</td>
                    <td>{customer.phone || '—'}</td>
                    <td><span className="cus-count">{customer._count?.workOrders ?? 0}</span></td>
                    <td>{date(customer.createdAt)}</td>
                    <td><button className="cus-link" onClick={() => void openDetails(customer)}>View</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {(showForm || selected) && (
        <div className="cus-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) { setSelected(null); setShowForm(false) } }}>
          <aside className="cus-drawer">
            <div className="cus-drawer-header">
              <div><span className="cus-eyebrow">{showForm ? 'CUSTOMER FORM' : 'CUSTOMER PROFILE'}</span><h2>{showForm ? (editing ? 'Edit customer' : 'Add customer') : selected?.name}</h2></div>
              <button className="cus-close" onClick={() => { setSelected(null); setShowForm(false) }} aria-label="Close">×</button>
            </div>
            {showForm ? (
              <form className="cus-form" onSubmit={submitForm}>
                <label>Customer name<input required minLength={2} maxLength={150} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
                <label>Email address<input type="email" maxLength={255} value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label>
                <label>Phone number<input type="tel" maxLength={30} value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></label>
                <label>Address<textarea rows={3} maxLength={500} value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} /></label>
                <div className="cus-form-actions"><button type="button" className="cus-secondary" onClick={() => setShowForm(false)}>Cancel</button><button className="cus-primary" disabled={saving}>{saving ? 'Saving...' : editing ? 'Save changes' : 'Create customer'}</button></div>
              </form>
            ) : selected && (
              <div className="cus-detail">
                <div className="cus-avatar">{selected.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('')}</div>
                <h3>{selected.name}</h3>
                <p>{selected._count?.workOrders ?? 0} linked work orders</p>
                <div className="cus-detail-meta"><span>Email</span><strong>{selected.email || 'Not provided'}</strong><span>Phone</span><strong>{selected.phone || 'Not provided'}</strong><span>Address</span><strong>{selected.address || 'Not provided'}</strong><span>Customer since</span><strong>{date(selected.createdAt)}</strong></div>
                {canManage && <div className="cus-detail-actions"><button className="cus-secondary" onClick={() => openEdit(selected)}>Edit customer</button><button className="cus-danger" disabled={saving} onClick={() => void deleteCustomer(selected)}>Delete customer</button></div>}
              </div>
            )}
          </aside>
        </div>
      )}
    </section>
  )
}
