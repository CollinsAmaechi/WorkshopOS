import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { apiRequest } from './lib/api'
import './Inventory.css'

type Role = 'OWNER' | 'MANAGER' | 'TECHNICIAN' | 'STOREKEEPER'

type Supplier = {
  id: string
  name: string
}

type StockMovement = {
  id: string
  type: 'IN' | 'OUT' | 'ADJUST'
  quantity: number
  reason: string | null
  createdAt: string
  createdBy?: { id: string; name: string } | null
}

type InventoryItem = {
  id: string
  name: string
  sku: string
  quantity: number
  minStock: number
  unitPrice: number | string
  supplier: Supplier | null
  stockMovements?: StockMovement[]
  _count?: { stockMovements: number }
}

type ItemForm = {
  name: string
  sku: string
  supplierId: string
  minStock: string
  unitPrice: string
}

type MovementForm = {
  type: 'IN' | 'OUT' | 'ADJUST'
  quantity: string
  reason: string
}

const emptyForm: ItemForm = {
  name: '',
  sku: '',
  supplierId: '',
  minStock: '0',
  unitPrice: '0',
}

const emptyMovement: MovementForm = {
  type: 'IN',
  quantity: '',
  reason: '',
}

function message(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
}

function amount(value: number | string) {
  const parsed = Number(value)
  return Number.isFinite(parsed)
    ? parsed.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : '0.00'
}

function date(value: string) {
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime())
    ? '—'
    : parsed.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

function stockState(item: InventoryItem) {
  if (item.quantity <= 0) return 'Out of stock'
  if (item.quantity <= item.minStock) return 'Low stock'
  return 'In stock'
}

export default function Inventory({
  workshopId,
  role,
  onDataChange,
}: {
  workshopId: string
  role: Role
  onDataChange?: () => void
}) {
  const base = `/api/workshops/${workshopId}`
  const canWrite = role === 'OWNER' || role === 'MANAGER' || role === 'STOREKEEPER'
  const canDelete = role === 'OWNER' || role === 'MANAGER'

  const [items, setItems] = useState<InventoryItem[]>([])
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [selected, setSelected] = useState<InventoryItem | null>(null)
  const [form, setForm] = useState<ItemForm>(emptyForm)
  const [movement, setMovement] = useState<MovementForm>(emptyMovement)
  const [editing, setEditing] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [showMovement, setShowMovement] = useState(false)
  const [search, setSearch] = useState('')
  const [lowStockOnly, setLowStockOnly] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadItems = useCallback(async () => {
    try {
      const query = new URLSearchParams()
      if (search.trim()) query.set('search', search.trim())
      if (lowStockOnly) query.set('lowStock', 'true')
      const queryString = query.toString()
      const suffix = queryString ? `?${queryString}` : ''
      const [itemResult, supplierResult] = await Promise.all([
        apiRequest<InventoryItem[]>(`${base}/inventory${suffix}`),
        apiRequest<Supplier[]>(`${base}/suppliers`).catch(() => []),
      ])
      setItems(itemResult)
      setSuppliers(supplierResult)
      setSelected((current) =>
        current ? itemResult.find((item) => item.id === current.id) ?? null : null,
      )
    } catch (err) {
      setError(message(err))
    } finally {
      setLoading(false)
    }
  }, [base, search, lowStockOnly])

  useEffect(() => {
    void loadItems()
  }, [loadItems])

  const totals = useMemo(() => ({
    items: items.length,
    units: items.reduce((sum, item) => sum + item.quantity, 0),
    low: items.filter((item) => item.quantity > 0 && item.quantity <= item.minStock).length,
    out: items.filter((item) => item.quantity <= 0).length,
  }), [items])

  function openCreate() {
    setSelected(null)
    setEditing(false)
    setForm(emptyForm)
    setError('')
    setShowForm(true)
  }

  function openEdit(item: InventoryItem) {
    setSelected(item)
    setEditing(true)
    setForm({
      name: item.name,
      sku: item.sku,
      supplierId: item.supplier?.id ?? '',
      minStock: String(item.minStock),
      unitPrice: String(item.unitPrice),
    })
    setError('')
    setShowForm(true)
  }

  async function openDetails(item: InventoryItem) {
    setError('')
    try {
      const detail = await apiRequest<InventoryItem>(`${base}/inventory/${item.id}`)
      setSelected(detail)
      setShowForm(false)
      setShowMovement(false)
    } catch (err) {
      setError(message(err))
    }
  }

  async function submitItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canWrite) return

    setSaving(true)
    setError('')
    const payload = {
      name: form.name.trim(),
      sku: form.sku.trim(),
      supplierId: form.supplierId || null,
      minStock: Number(form.minStock),
      unitPrice: Number(form.unitPrice),
    }

    try {
      if (editing && selected) {
        await apiRequest(`${base}/inventory/${selected.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        })
        setNotice('Inventory item updated.')
      } else {
        await apiRequest(`${base}/inventory`, {
          method: 'POST',
          body: JSON.stringify(payload),
        })
        setNotice('Inventory item created.')
      }
      setShowForm(false)
      setLoading(true)
      await loadItems()
      onDataChange?.()
    } catch (err) {
      setError(message(err))
    } finally {
      setSaving(false)
    }
  }

  async function submitMovement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selected || !canWrite) return

    const quantity = Number(movement.quantity)
    if (!Number.isInteger(quantity) || quantity === 0) {
      setError('Enter a non-zero whole-number quantity.')
      return
    }
    if (movement.type !== 'ADJUST' && quantity < 0) {
      setError('IN and OUT quantities must be positive.')
      return
    }
    if (movement.type === 'ADJUST' && !movement.reason.trim()) {
      setError('A reason is required for stock adjustments.')
      return
    }

    setSaving(true)
    setError('')
    try {
      const result = await apiRequest<{ inventory: InventoryItem }>(
        `${base}/inventory/${selected.id}/movements`,
        {
          method: 'POST',
          body: JSON.stringify({
            type: movement.type,
            quantity,
            reason: movement.reason.trim() || null,
          }),
        },
      )
      setSelected(result.inventory)
      setShowMovement(false)
      setMovement(emptyMovement)
      setNotice('Stock movement recorded.')
      setLoading(true)
      await loadItems()
      const refreshedDetail = await apiRequest<InventoryItem>(`${base}/inventory/${selected.id}`)
      setSelected(refreshedDetail)
      onDataChange?.()
    } catch (err) {
      setError(message(err))
    } finally {
      setSaving(false)
    }
  }

  async function deleteItem(item: InventoryItem) {
    if (!canDelete) return
    if (!window.confirm(`Delete "${item.name}"? Items with stock or movement history cannot be deleted.`)) return

    setSaving(true)
    setError('')
    try {
      await apiRequest(`${base}/inventory/${item.id}`, { method: 'DELETE' })
      setSelected(null)
      setNotice('Inventory item deleted.')
      setLoading(true)
      await loadItems()
      onDataChange?.()
    } catch (err) {
      setError(message(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="inv-page">
      <header className="inv-header">
        <div>
          <div className="inv-eyebrow">WORKSPACE / MANAGEMENT</div>
          <h1>Inventory</h1>
          <p>Track stock levels, suppliers and every inventory movement.</p>
        </div>
        {canWrite && (
          <button className="inv-primary" onClick={openCreate}>＋ Add inventory item</button>
        )}
      </header>

      <div className="inv-stats">
        <article><span>Items</span><strong>{totals.items}</strong></article>
        <article><span>Total units</span><strong>{totals.units.toLocaleString()}</strong></article>
        <article><span>Low stock</span><strong>{totals.low}</strong></article>
        <article><span>Out of stock</span><strong>{totals.out}</strong></article>
      </div>

      {notice && <div className="inv-notice"><span>{notice}</span><button onClick={() => setNotice('')} aria-label="Dismiss notice">×</button></div>}
      {error && <div className="inv-error"><span>{error}</span><button onClick={() => setError('')} aria-label="Dismiss error">×</button></div>}

      <div className="inv-toolbar">
        <label className="inv-search">
          <span>⌕</span>
          <input value={search} onChange={(event) => { setError(''); setLoading(true); setSearch(event.target.value) }} placeholder="Search item name or SKU" />
        </label>
        <label className="inv-low-filter">
          <input type="checkbox" checked={lowStockOnly} onChange={(event) => { setError(''); setLoading(true); setLowStockOnly(event.target.checked) }} />
          Low stock only
        </label>
        <button className="inv-secondary" onClick={() => { setError(''); setLoading(true); void loadItems() }} disabled={loading}>↻ Refresh</button>
      </div>

      <div className="inv-table-card">
        <div className="inv-table-heading">
          <div><h2>Inventory items</h2><span>{items.length} records</span></div>
        </div>

        {loading ? (
          <div className="inv-state">Loading inventory...</div>
        ) : items.length === 0 ? (
          <div className="inv-state">
            <div className="inv-empty-icon">▥</div>
            <h3>{search || lowStockOnly ? 'No matching inventory items' : 'No inventory items yet'}</h3>
            <p>{search || lowStockOnly ? 'Try changing your search or filter.' : 'Add your first item to start tracking stock.'}</p>
            {canWrite && !search && !lowStockOnly && <button className="inv-primary" onClick={openCreate}>Add inventory item</button>}
          </div>
        ) : (
          <div className="inv-table-scroll">
            <table className="inv-table">
              <thead><tr><th>ITEM</th><th>SKU</th><th>SUPPLIER</th><th>QUANTITY</th><th>MINIMUM</th><th>UNIT PRICE</th><th>STATUS</th><th /></tr></thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td><strong>{item.name}</strong><small>{item._count?.stockMovements ?? 0} stock movements</small></td>
                    <td>{item.sku}</td>
                    <td>{item.supplier?.name ?? '—'}</td>
                    <td className="inv-quantity">{item.quantity.toLocaleString()}</td>
                    <td>{item.minStock.toLocaleString()}</td>
                    <td>{amount(item.unitPrice)}</td>
                    <td><span className={`inv-badge inv-${stockState(item).toLowerCase().replaceAll(' ', '-')}`}>{stockState(item)}</span></td>
                    <td><button className="inv-link" onClick={() => void openDetails(item)}>View</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {(showForm || selected) && (
        <div className="inv-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) { setSelected(null); setShowForm(false); setShowMovement(false) } }}>
          <aside className="inv-drawer">
            <div className="inv-drawer-header">
              <div><span className="inv-eyebrow">{showForm ? 'INVENTORY FORM' : 'ITEM DETAILS'}</span><h2>{showForm ? (editing ? 'Edit item' : 'Add item') : selected?.name}</h2></div>
              <button className="inv-close" onClick={() => { setSelected(null); setShowForm(false); setShowMovement(false) }} aria-label="Close">×</button>
            </div>

            {showForm ? (
              <form className="inv-form" onSubmit={submitItem}>
                <label>Item name<input required minLength={2} maxLength={150} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
                <label>SKU<input required minLength={2} maxLength={80} value={form.sku} onChange={(event) => setForm({ ...form, sku: event.target.value })} /></label>
                <label>Supplier<select value={form.supplierId} onChange={(event) => setForm({ ...form, supplierId: event.target.value })}><option value="">No supplier</option>{suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}</select></label>
                <div className="inv-form-grid">
                  <label>Minimum stock<input type="number" min="0" step="1" required value={form.minStock} onChange={(event) => setForm({ ...form, minStock: event.target.value })} /></label>
                  <label>Unit price<input type="number" min="0" step="0.01" required value={form.unitPrice} onChange={(event) => setForm({ ...form, unitPrice: event.target.value })} /></label>
                </div>
                <p className="inv-hint">Use stock movements to change quantity. This keeps the stock history accurate.</p>
                <div className="inv-form-actions"><button type="button" className="inv-secondary" onClick={() => setShowForm(false)}>Cancel</button><button className="inv-primary" disabled={saving}>{saving ? 'Saving...' : editing ? 'Save changes' : 'Create item'}</button></div>
              </form>
            ) : selected && (
              <div className="inv-detail">
                <div className="inv-detail-stats">
                  <div><span>Available quantity</span><strong>{selected.quantity.toLocaleString()}</strong></div>
                  <div><span>Minimum stock</span><strong>{selected.minStock.toLocaleString()}</strong></div>
                  <div><span>Unit price</span><strong>{amount(selected.unitPrice)}</strong></div>
                </div>
                <div className="inv-detail-meta"><span>SKU</span><strong>{selected.sku}</strong><span>Supplier</span><strong>{selected.supplier?.name ?? 'Not assigned'}</strong><span>Status</span><strong>{stockState(selected)}</strong></div>

                {canWrite && (
                  <div className="inv-detail-actions">
                    <button className="inv-primary" onClick={() => { setMovement(emptyMovement); setError(''); setShowMovement(true) }}>＋ Record stock movement</button>
                    <button className="inv-secondary" onClick={() => openEdit(selected)}>Edit item</button>
                    {canDelete && <button className="inv-danger" disabled={saving} onClick={() => void deleteItem(selected)}>Delete</button>}
                  </div>
                )}

                {showMovement && (
                  <form className="inv-movement-form" onSubmit={submitMovement}>
                    <h3>Record stock movement</h3>
                    <label>Movement type<select value={movement.type} onChange={(event) => setMovement({ ...movement, type: event.target.value as MovementForm['type'] })}><option value="IN">Stock IN</option><option value="OUT">Stock OUT</option><option value="ADJUST">Adjustment (+ / −)</option></select></label>
                    <label>Quantity<input type="number" step="1" required value={movement.quantity} onChange={(event) => setMovement({ ...movement, quantity: event.target.value })} placeholder={movement.type === 'ADJUST' ? 'e.g. -2 or 5' : 'e.g. 5'} /></label>
                    <label>Reason{movement.type === 'ADJUST' ? ' (required)' : ' (optional)'}<textarea rows={2} maxLength={500} value={movement.reason} onChange={(event) => setMovement({ ...movement, reason: event.target.value })} /></label>
                    <div className="inv-form-actions"><button type="button" className="inv-secondary" onClick={() => setShowMovement(false)}>Cancel</button><button className="inv-primary" disabled={saving}>{saving ? 'Recording...' : 'Record movement'}</button></div>
                  </form>
                )}

                <div className="inv-movement-section">
                  <div className="inv-movement-heading"><h3>Recent stock movements</h3><span>{selected.stockMovements?.length ?? 0}</span></div>
                  {selected.stockMovements?.length ? selected.stockMovements.map((entry) => (
                    <div className="inv-movement-row" key={entry.id}>
                      <div><strong>{entry.type === 'IN' ? 'Stock received' : entry.type === 'OUT' ? 'Stock issued' : 'Stock adjusted'}</strong><span>{entry.reason || 'No reason provided'} · {entry.createdBy?.name ?? 'Staff'}</span><small>{date(entry.createdAt)}</small></div>
                      <b className={entry.quantity < 0 || entry.type === 'OUT' ? 'inv-negative' : 'inv-positive'}>{entry.type === 'OUT' ? `-${entry.quantity}` : entry.quantity > 0 ? `+${entry.quantity}` : entry.quantity}</b>
                    </div>
                  )) : <p className="inv-hint">No stock movements recorded yet.</p>}
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
    </section>
  )
}
