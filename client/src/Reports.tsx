import { useEffect, useMemo, useState } from 'react'
import { apiRequest } from './lib/api'
import './Reports.css'

type Count = { status: string; count: number }
type Dashboard = {
  role: string
  workOrders?: { total: number; overdue: number; byStatus: Count[] } | Count[]
  tasks?: { total: number; byStatus: Count[] } | Count[]
  inventory?: { totalItems: number; totalQuantity: number; lowStock: number; outOfStock: number; totalValue: number }
  assets?: Count[]
  maintenance?: { byStatus: Count[]; overdue: number } | Count[]
  customers?: number
  suppliers?: number
  technicians?: number
}
type WorkOrder = { id: string; title: string; status: string; priority: string; createdAt: string; dueDate?: string | null; assignedTo?: { name: string } | null; customer?: { name: string } | null }
const counts = (value?: { byStatus: Count[] } | Count[]) => Array.isArray(value) ? value : value?.byStatus ?? []
const total = (items: Count[]) => items.reduce((sum, item) => sum + item.count, 0)
const label = (value: string) => value.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase())
const money = (value: number) => new Intl.NumberFormat(undefined, { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(value)

export default function Reports({ workshopId, role }: { workshopId: string; role: string }) {
  const [dashboard, setDashboard] = useState<Dashboard | null>(null)
  const [orders, setOrders] = useState<WorkOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    setLoading(true); setError('')
    Promise.all([
      apiRequest<Dashboard>(`/api/workshops/${workshopId}/dashboard`),
      apiRequest<WorkOrder[]>(`/api/workshops/${workshopId}/work-orders`),
    ]).then(([summary, workOrders]) => { if (active) { setDashboard(summary); setOrders(workOrders) } })
      .catch(err => { if (active) setError(err instanceof Error ? err.message : 'Unable to load reports.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [workshopId])

  const workOrderCounts = counts(dashboard?.workOrders)
  const taskCounts = counts(dashboard?.tasks)
  const maintenanceCounts = counts(dashboard?.maintenance)
  const priorityCounts = useMemo(() => ['URGENT','HIGH','MEDIUM','LOW'].map(priority => ({ priority, count: orders.filter(item => item.priority === priority).length })), [orders])
  const monthly = useMemo(() => {
    const now = new Date()
    return Array.from({ length: 6 }, (_, index) => {
      const month = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1)
      return { label: month.toLocaleDateString(undefined, { month: 'short' }), count: orders.filter(order => { const d = new Date(order.createdAt); return d.getFullYear() === month.getFullYear() && d.getMonth() === month.getMonth() }).length }
    })
  }, [orders])
  const maxMonthly = Math.max(1, ...monthly.map(item => item.count))
  const workOrderTotal = Array.isArray(dashboard?.workOrders) ? total(workOrderCounts) : dashboard?.workOrders?.total ?? 0
  const inventory = dashboard?.inventory

  function exportCsv() {
    const rows = [['Work order','Customer','Assignee','Priority','Status','Created','Due date'], ...orders.map(item => [item.title,item.customer?.name ?? '',item.assignedTo?.name ?? 'Unassigned',item.priority,item.status,new Date(item.createdAt).toISOString(),item.dueDate ?? ''])]
    const csv = rows.map(row => row.map(value => `"${String(value).replaceAll('"','""')}"`).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'workshop-work-orders.csv'; anchor.click(); URL.revokeObjectURL(url)
  }

  return <section className="reports-page">
    <div className="page-heading"><div><p className="eyebrow">PERFORMANCE</p><h1>Reports & analytics</h1><p className="page-description">Operational snapshot based on records in this workshop.</p></div><button className="primary-button" onClick={exportCsv} disabled={loading || orders.length === 0}>↓ Export work orders CSV</button></div>
    {error && <div className="dashboard-error">{error}</div>}
    {loading ? <div className="report-empty">Loading workshop reports…</div> : <>
      <div className="report-metrics">
        <article className="metric-card"><span>Total work orders</span><strong>{workOrderTotal}</strong><small>Visible workshop jobs</small></article>
        <article className="metric-card"><span>Completed</span><strong>{workOrderCounts.find(x => x.status === 'COMPLETED')?.count ?? 0}</strong><small>Completed work orders</small></article>
        <article className="metric-card"><span>Overdue</span><strong>{Array.isArray(dashboard?.workOrders) ? '—' : dashboard?.workOrders?.overdue ?? 0}</strong><small>Open jobs past due date</small></article>
        <article className="metric-card"><span>Open tasks</span><strong>{taskCounts.filter(x => x.status === 'OPEN' || x.status === 'IN_PROGRESS').reduce((s,x) => s+x.count,0)}</strong><small>Tasks not yet completed</small></article>
        {inventory && <article className="metric-card"><span>Inventory value</span><strong>{money(inventory.totalValue)}</strong><small>{inventory.totalItems} stock items</small></article>}
        {typeof dashboard?.customers === 'number' && <article className="metric-card"><span>Customers</span><strong>{dashboard.customers}</strong><small>Customer records</small></article>}
        {typeof dashboard?.suppliers === 'number' && <article className="metric-card"><span>Suppliers</span><strong>{dashboard.suppliers}</strong><small>Supplier records</small></article>}
        {typeof dashboard?.technicians === 'number' && <article className="metric-card"><span>Technicians</span><strong>{dashboard.technicians}</strong><small>Workshop team</small></article>}
        {inventory && <article className="metric-card"><span>Low / out of stock</span><strong>{inventory.lowStock} / {inventory.outOfStock}</strong><small>Items needing attention</small></article>}
      </div>
      {role === 'STOREKEEPER' ? <section className="panel report-panel"><h2>Inventory snapshot</h2><div className="report-bars">{[['Low stock',inventory?.lowStock ?? 0],['Out of stock',inventory?.outOfStock ?? 0],['Healthy stock',Math.max(0,(inventory?.totalItems ?? 0)-(inventory?.lowStock ?? 0)-(inventory?.outOfStock ?? 0))]].map(([name,value]) => <div className="report-bar-row" key={String(name)}><span>{name}</span><strong>{value}</strong></div>)}</div></section> : <div className="report-grid">
        <section className="panel report-panel"><h2>Work orders by status</h2>{workOrderCounts.length ? workOrderCounts.map(item => <div className="report-bar-row" key={item.status}><span>{label(item.status)}</span><div className="report-track"><progress className="report-progress" max={Math.max(workOrderTotal, 1)} value={item.count} aria-label={`${label(item.status)} work orders`} /></div><strong>{item.count}</strong></div>) : <p className="report-empty">No work order activity yet.</p>}</section>
        <section className="panel report-panel"><h2>Work orders by priority</h2>{priorityCounts.map(item => <div className="report-bar-row" key={item.priority}><span>{label(item.priority)}</span><div className="report-track"><progress className="report-progress" max={Math.max(orders.length, 1)} value={item.count} aria-label={`${label(item.priority)} work orders`} /></div><strong>{item.count}</strong></div>)}</section>
        <section className="panel report-panel"><h2>Last six months</h2><div className="monthly-chart">{monthly.map(item => <div className="monthly-column" key={item.label}><strong>{item.count}</strong><svg className="monthly-bar" viewBox="0 0 34 100" role="img" aria-label={`${item.count} work orders in ${item.label}`}><rect x="0" y="0" width="34" height="100" rx="5" fill="#edf1ee" /><rect x="0" y={100 - item.count / maxMonthly * 100} width="34" height={item.count / maxMonthly * 100} rx="5" fill="#3b8b62" /></svg><span>{item.label}</span></div>)}</div></section>
        <section className="panel report-panel"><h2>Maintenance status</h2>{maintenanceCounts.length ? maintenanceCounts.map(item => <div className="report-bar-row" key={item.status}><span>{label(item.status)}</span><strong>{item.count}</strong></div>) : <p className="report-empty">No maintenance records yet.</p>}<p className="report-footnote">Overdue maintenance: {Array.isArray(dashboard?.maintenance) ? '—' : dashboard?.maintenance?.overdue ?? 0}</p></section>
      </div>}
    </>}
  </section>
}
