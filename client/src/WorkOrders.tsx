
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { apiRequest } from './lib/api'
import './WorkOrders.css'

type Role = 'OWNER' | 'MANAGER' | 'TECHNICIAN' | 'STOREKEEPER' | string

type Customer = {
  id: string
  name: string
  phone: string | null
  email: string | null
}

type TeamMember = {
  id: string
  userId: string
  role: Role
  user: { id: string; name: string; email: string }
}

type WorkTask = {
  id: string
  title: string
  description?: string | null
  status?: string
  assignedTo?: { id: string; name: string } | null
  createdAt?: string
  dueDate?: string | null
  assignedToId?: string | null
}

type WorkOrder = {
  id: string
  title: string
  description?: string | null
  status: string
  priority: string
  dueDate?: string | null
  createdAt: string
  updatedAt?: string
  customer: Customer | null
  assignedTo: { id: string; name: string } | null
  tasks?: WorkTask[]
  _count?: { tasks: number }
}

type FormState = {
  title: string
  description: string
  customerId: string
  assignedToId: string
  priority: string
  dueDate: string
}

const emptyForm: FormState = {
  title: '',
  description: '',
  customerId: '',
  assignedToId: '',
  priority: 'MEDIUM',
  dueDate: '',
}

const statusOptions = ['ALL', 'OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']
const priorityOptions = ['LOW', 'MEDIUM', 'HIGH', 'URGENT']

function label(value: string) {
  return value.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase())
}

function date(value?: string | null) {
  if (!value) return 'Not set'
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime())
    ? 'Not set'
    : parsed.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
}

export default function WorkOrders({
  workshopId,
  role,
  onDataChange,
}: {
  workshopId: string
  role: Role
  onDataChange?: () => void
}) {
  const base = `/api/workshops/${workshopId}`
  const canManage = role === 'OWNER' || role === 'MANAGER'
  const canUpdateStatus = canManage || role === 'TECHNICIAN'

  const [orders, setOrders] = useState<WorkOrder[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [members, setMembers] = useState<TeamMember[]>([])
  const [selected, setSelected] = useState<WorkOrder | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [editing, setEditing] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [priorityFilter, setPriorityFilter] = useState('ALL')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [detailLoading, setDetailLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [taskForm, setTaskForm] = useState({ title: '', description: '', assignedToId: '', dueDate: '' })
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null)
  const [taskSaving, setTaskSaving] = useState(false)

  const loadOrders = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const result = await apiRequest<WorkOrder[]>(`${base}/work-orders`)
      setOrders(result)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [base])

  const loadFormOptions = useCallback(async () => {
    try {
      const [customerResult, memberResult] = await Promise.all([
        apiRequest<Customer[]>(`${base}/customers`),
        apiRequest<TeamMember[]>(`${base}/members`),
      ])
      setCustomers(customerResult)
      setMembers(memberResult)
    } catch {
      setCustomers([])
      setMembers([])
    }
  }, [base])

  useEffect(() => {
    void loadOrders()
    void loadFormOptions()
  }, [loadOrders, loadFormOptions])

  const filteredOrders = useMemo(() => {
    const term = search.trim().toLowerCase()
    return orders.filter(order => {
      const matchesSearch =
        !term ||
        order.title.toLowerCase().includes(term) ||
        (order.customer?.name ?? '').toLowerCase().includes(term) ||
        (order.assignedTo?.name ?? '').toLowerCase().includes(term) ||
        order.id.toLowerCase().includes(term)

      const matchesStatus = statusFilter === 'ALL' || order.status === statusFilter
      const matchesPriority = priorityFilter === 'ALL' || order.priority === priorityFilter

      return matchesSearch && matchesStatus && matchesPriority
    })
  }, [orders, search, statusFilter, priorityFilter])

  function openCreateForm() {
    setSelected(null)
    setEditing(false)
    setForm(emptyForm)
    setError('')
    setShowForm(true)
  }

  function openEditForm(order: WorkOrder) {
    setSelected(order)
    setEditing(true)
    setForm({
      title: order.title,
      description: order.description ?? '',
      customerId: order.customer?.id ?? '',
      assignedToId: '',
      priority: order.priority,
      dueDate: order.dueDate ? order.dueDate.slice(0, 10) : '',
    })
    setError('')
    setShowForm(true)
  }

  async function openDetails(order: WorkOrder) {
    setSelected(order)
    setShowForm(false)
    setDetailLoading(true)
    setError('')
    try {
      const result = await apiRequest<WorkOrder>(`${base}/work-orders/${order.id}`)
      const tasks = await apiRequest<WorkTask[]>(`${base}/work-orders/${order.id}/tasks`)
      setSelected({ ...result, tasks })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setDetailLoading(false)
    }
  }

  function resetTaskForm() {
    setTaskForm({ title: '', description: '', assignedToId: '', dueDate: '' })
    setEditingTaskId(null)
  }

  function editTask(task: WorkTask) {
    setTaskForm({ title: task.title, description: task.description ?? '', assignedToId: task.assignedToId ?? '', dueDate: task.dueDate ? task.dueDate.slice(0, 10) : '' })
    setEditingTaskId(task.id)
  }

  async function saveTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canManage || !selected) return
    setTaskSaving(true); setError('')
    const payload = { title: taskForm.title.trim(), description: taskForm.description.trim() || null, assignedToId: taskForm.assignedToId || null, dueDate: taskForm.dueDate || null }
    try {
      const url = `${base}/work-orders/${selected.id}/tasks${editingTaskId ? `/${editingTaskId}` : ''}`
      await apiRequest(url, { method: editingTaskId ? 'PATCH' : 'POST', body: JSON.stringify(payload) })
      const tasks = await apiRequest<WorkTask[]>(`${base}/work-orders/${selected.id}/tasks`)
      setSelected({ ...selected, tasks }); resetTaskForm(); setNotice(editingTaskId ? 'Task updated.' : 'Task added.'); await loadOrders()
    } catch (err) { setError(errorMessage(err)) } finally { setTaskSaving(false) }
  }

  async function updateTaskStatus(task: WorkTask, status: string) {
    if (!selected) return
    setTaskSaving(true); setError('')
    try {
      await apiRequest(`${base}/work-orders/${selected.id}/tasks/${task.id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) })
      const tasks = await apiRequest<WorkTask[]>(`${base}/work-orders/${selected.id}/tasks`)
      setSelected({ ...selected, tasks }); setNotice(`Task marked ${label(status).toLowerCase()}.`); await loadOrders()
    } catch (err) { setError(errorMessage(err)) } finally { setTaskSaving(false) }
  }

  async function deleteTask(task: WorkTask) {
    if (!canManage || !selected || !window.confirm(`Delete task "${task.title}"?`)) return
    setTaskSaving(true); setError('')
    try {
      await apiRequest(`${base}/work-orders/${selected.id}/tasks/${task.id}`, { method: 'DELETE' })
      const tasks = await apiRequest<WorkTask[]>(`${base}/work-orders/${selected.id}/tasks`)
      setSelected({ ...selected, tasks }); setNotice('Task deleted.'); await loadOrders()
    } catch (err) { setError(errorMessage(err)) } finally { setTaskSaving(false) }
  }
  async function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canManage) return

    setSaving(true)
    setError('')

    const payload = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      customerId: form.customerId || null,
      priority: form.priority,
      dueDate: form.dueDate || null,
      ...(!editing ? { assignedToId: form.assignedToId || null } : {}),
    }

    try {
      if (editing && selected) {
        await apiRequest(`${base}/work-orders/${selected.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        })
        setNotice('Work order updated.')
      } else {
        await apiRequest(`${base}/work-orders`, {
          method: 'POST',
          body: JSON.stringify(payload),
        })
        setNotice('Work order created.')
      }

      setShowForm(false)
      setSelected(null)
      await loadOrders()
      onDataChange?.()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function changeStatus(order: WorkOrder, status: string) {
    if (!canUpdateStatus) return
    setSaving(true)
    setError('')
    try {
      await apiRequest(`${base}/work-orders/${order.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      })
      setNotice(`Work order marked ${label(status).toLowerCase()}.`)
      await loadOrders()
      await openDetails({ ...order, status })
      onDataChange?.()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function deleteOrder(order: WorkOrder) {
    if (!canManage) return
    const confirmed = window.confirm(`Delete "${order.title}"? This action cannot be undone.`)
    if (!confirmed) return

    setSaving(true)
    setError('')
    try {
      await apiRequest(`${base}/work-orders/${order.id}`, { method: 'DELETE' })
      setSelected(null)
      setNotice('Work order deleted.')
      await loadOrders()
      onDataChange?.()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  function closePanels() {
    setSelected(null)
    setShowForm(false)
    setError('')
  }

  const nextStatuses = (status: string) => {
    if (status === 'OPEN') return ['IN_PROGRESS', 'CANCELLED']
    if (status === 'IN_PROGRESS') return ['COMPLETED', 'CANCELLED']
    return []
  }

  return (
    <section className="wo-page">
      <header className="wo-header">
        <div>
          <div className="wo-eyebrow">WORKSPACE / OPERATIONS</div>
          <h1>Work orders</h1>
          <p>Manage jobs, track progress and coordinate workshop work.</p>
        </div>
        {canManage && (
          <button className="wo-primary-btn" onClick={openCreateForm}>
            <span>＋</span> Create work order
          </button>
        )}
      </header>

      <div className="wo-stats">
        <div className="wo-stat-card">
          <span>Total work orders</span>
          <strong>{orders.length}</strong>
        </div>
        <div className="wo-stat-card">
          <span>Open</span>
          <strong>{orders.filter(item => item.status === 'OPEN').length}</strong>
        </div>
        <div className="wo-stat-card">
          <span>In progress</span>
          <strong>{orders.filter(item => item.status === 'IN_PROGRESS').length}</strong>
        </div>
        <div className="wo-stat-card">
          <span>Completed</span>
          <strong>{orders.filter(item => item.status === 'COMPLETED').length}</strong>
        </div>
      </div>

      {notice && (
        <div className="wo-notice">
          <span>{notice}</span>
          <button onClick={() => setNotice('')} aria-label="Dismiss notification">×</button>
        </div>
      )}

      {error && (
        <div className="wo-error">
          <span>{error}</span>
          <button onClick={() => setError('')} aria-label="Dismiss error">×</button>
        </div>
      )}

      <div className="wo-toolbar">
        <div className="wo-search">
          <span>⌕</span>
          <input
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder="Search work orders, customers, assignees..."
          />
        </div>
        <select value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
          {statusOptions.map(option => (
            <option key={option} value={option}>
              {option === 'ALL' ? 'All statuses' : label(option)}
            </option>
          ))}
        </select>
        <select value={priorityFilter} onChange={event => setPriorityFilter(event.target.value)}>
          <option value="ALL">All priorities</option>
          {priorityOptions.map(option => (
            <option key={option} value={option}>{label(option)}</option>
          ))}
        </select>
        <button className="wo-refresh-btn" onClick={() => void loadOrders()} disabled={loading}>
          ↻ Refresh
        </button>
      </div>

      <div className="wo-table-wrap">
        <div className="wo-table-heading">
          <div>
            <h2>All work orders</h2>
            <span>{filteredOrders.length} records</span>
          </div>
        </div>

        {loading ? (
          <div className="wo-state">Loading work orders...</div>
        ) : filteredOrders.length === 0 ? (
          <div className="wo-state">
            <div className="wo-empty-icon">▤</div>
            <h3>{orders.length ? 'No matching work orders' : 'No work orders yet'}</h3>
            <p>
              {orders.length
                ? 'Try changing your search or filters.'
                : 'Create a work order to start tracking workshop jobs.'}
            </p>
            {canManage && orders.length === 0 && (
              <button className="wo-primary-btn" onClick={openCreateForm}>
                Create work order
              </button>
            )}
          </div>
        ) : (
          <div className="wo-table-scroll">
            <table className="wo-table">
              <thead>
                <tr>
                  <th>WORK ORDER</th>
                  <th>CUSTOMER</th>
                  <th>ASSIGNED TO</th>
                  <th>PRIORITY</th>
                  <th>STATUS</th>
                  <th>DUE DATE</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map(order => (
                  <tr key={order.id} onClick={() => void openDetails(order)}>
                    <td>
                      <div className="wo-order-title">{order.title}</div>
                      <div className="wo-muted">
                        {order._count?.tasks ?? 0} tasks · Created {date(order.createdAt)}
                      </div>
                    </td>
                    <td>{order.customer?.name ?? <span className="wo-muted">No customer</span>}</td>
                    <td>{order.assignedTo?.name ?? <span className="wo-muted">Unassigned</span>}</td>
                    <td><span className={`wo-badge priority-${order.priority.toLowerCase()}`}>{label(order.priority)}</span></td>
                    <td><span className={`wo-badge status-${order.status.toLowerCase()}`}>{label(order.status)}</span></td>
                    <td>{date(order.dueDate)}</td>
                    <td><button className="wo-view-btn" onClick={event => {
                      event.stopPropagation()
                      void openDetails(order)
                    }}>View ↗</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {(showForm || selected) && (
        <div className="wo-overlay" onMouseDown={event => {
          if (event.target === event.currentTarget) closePanels()
        }}>
          <aside className="wo-drawer">
            <div className="wo-drawer-header">
              <div>
                <span className="wo-eyebrow">{showForm ? 'WORK ORDER FORM' : 'WORK ORDER DETAILS'}</span>
                <h2>{showForm ? (editing ? 'Edit work order' : 'Create work order') : 'Work order'}</h2>
              </div>
              <button className="wo-close-btn" onClick={closePanels} aria-label="Close">×</button>
            </div>

            {showForm ? (
              <form className="wo-form" onSubmit={submitForm}>
                <label>
                  Work order title <span>*</span>
                  <input
                    required
                    minLength={3}
                    maxLength={150}
                    value={form.title}
                    onChange={event => setForm({ ...form, title: event.target.value })}
                    placeholder="e.g. Engine inspection and repair"
                  />
                </label>

                <label>
                  Description
                  <textarea
                    rows={4}
                    maxLength={2000}
                    value={form.description}
                    onChange={event => setForm({ ...form, description: event.target.value })}
                    placeholder="Describe the work required..."
                  />
                </label>

                <div className="wo-form-grid">
                  <label>
                    Customer
                    <select value={form.customerId} onChange={event => setForm({ ...form, customerId: event.target.value })}>
                      <option value="">No customer</option>
                      {customers.map(customer => (
                        <option key={customer.id} value={customer.id}>{customer.name}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Priority
                    <select value={form.priority} onChange={event => setForm({ ...form, priority: event.target.value })}>
                      {priorityOptions.map(option => (
                        <option key={option} value={option}>{label(option)}</option>
                      ))}
                    </select>
                  </label>
                </div>

                {!editing && (
                  <label>
                    Assign to
                    <select value={form.assignedToId} onChange={event => setForm({ ...form, assignedToId: event.target.value })}>
                      <option value="">Unassigned</option>
                      {members
                        .filter(member => ['OWNER', 'MANAGER', 'TECHNICIAN'].includes(member.role))
                        .map(member => (
                          <option key={member.userId} value={member.userId}>
                            {member.user.name} · {label(member.role)}
                          </option>
                        ))}
                    </select>
                  </label>
                )}

                <label>
                  Due date
                  <input
                    type="date"
                    value={form.dueDate}
                    onChange={event => setForm({ ...form, dueDate: event.target.value })}
                  />
                </label>

                <div className="wo-form-actions">
                  <button type="button" className="wo-secondary-btn" onClick={closePanels}>Cancel</button>
                  <button type="submit" className="wo-primary-btn" disabled={saving}>
                    {saving ? 'Saving...' : editing ? 'Save changes' : 'Create work order'}
                  </button>
                </div>
              </form>
            ) : selected ? (
              detailLoading ? (
                <div className="wo-state">Loading work order details...</div>
              ) : (
                <div className="wo-detail">
                  <div className="wo-detail-title">
                    <div>
                      <span className={`wo-badge status-${selected.status.toLowerCase()}`}>{label(selected.status)}</span>
                      <span className={`wo-badge priority-${selected.priority.toLowerCase()}`}>{label(selected.priority)} priority</span>
                    </div>
                    <h3>{selected.title}</h3>
                    <p>{selected.description || 'No description provided.'}</p>
                  </div>

                  <div className="wo-detail-grid">
                    <div><span>Customer</span><strong>{selected.customer?.name ?? 'Not assigned'}</strong></div>
                    <div><span>Assigned to</span><strong>{selected.assignedTo?.name ?? 'Unassigned'}</strong></div>
                    <div><span>Created</span><strong>{date(selected.createdAt)}</strong></div>
                    <div><span>Due date</span><strong>{date(selected.dueDate)}</strong></div>
                  </div>

                  <div className="wo-task-section">
                    <div className="wo-section-heading"><h3>Tasks</h3><span>{selected.tasks?.length ?? 0}</span></div>
                    {canManage && <form className="wo-task-form" onSubmit={saveTask}>
                      <input required minLength={3} maxLength={150} placeholder="Task title" value={taskForm.title} onChange={event => setTaskForm({ ...taskForm, title: event.target.value })} />
                      <textarea rows={2} maxLength={2000} placeholder="Task description (optional)" value={taskForm.description} onChange={event => setTaskForm({ ...taskForm, description: event.target.value })} />
                      <div className="wo-task-form-grid"><select value={taskForm.assignedToId} onChange={event => setTaskForm({ ...taskForm, assignedToId: event.target.value })}><option value="">Unassigned</option>{members.filter(member => ["OWNER", "MANAGER", "TECHNICIAN"].includes(member.role)).map(member => <option key={member.userId} value={member.userId}>{member.user.name} · {label(member.role)}</option>)}</select><input type="date" value={taskForm.dueDate} onChange={event => setTaskForm({ ...taskForm, dueDate: event.target.value })} /></div>
                      <div className="wo-task-form-actions"><button type="button" className="wo-secondary-btn" onClick={resetTaskForm}>Clear</button><button type="submit" className="wo-primary-btn" disabled={taskSaving}>{taskSaving ? "Saving..." : editingTaskId ? "Save task" : "Add task"}</button></div>
                    </form>}
                    {selected.tasks?.length ? <div className="wo-task-list">{selected.tasks.map(task => <div className="wo-task-item" key={task.id}>
                      <div className="wo-task-main"><strong>{task.title}</strong>{task.description && <p>{task.description}</p>}<span>{task.assignedTo?.name ?? "Unassigned"} · Due {date(task.dueDate)}</span></div>
                      <div className="wo-task-controls"><span className={"wo-badge status-" + (task.status ?? "OPEN").toLowerCase()}>{label(task.status ?? "OPEN")}</span>
                        {canManage && <><button className="wo-task-action" onClick={() => editTask(task)}>Edit</button><button className="wo-task-action danger" onClick={() => void deleteTask(task)} disabled={taskSaving}>Delete</button></>}
                        {(canManage || (role === "TECHNICIAN" && Boolean(task.assignedToId))) && task.status === "OPEN" && <button className="wo-task-action" onClick={() => void updateTaskStatus(task, "IN_PROGRESS")} disabled={taskSaving}>Start</button>}
                        {(canManage || (role === "TECHNICIAN" && Boolean(task.assignedToId))) && task.status === "IN_PROGRESS" && <button className="wo-task-action" onClick={() => void updateTaskStatus(task, "COMPLETED")} disabled={taskSaving}>Complete</button>}
                        {canManage && ["OPEN", "IN_PROGRESS"].includes(task.status ?? "") && <button className="wo-task-action danger" onClick={() => void updateTaskStatus(task, "CANCELLED")} disabled={taskSaving}>Cancel</button>}
                      </div>
                    </div>)}</div> : <div className="wo-no-tasks">No tasks have been added to this work order.</div>}
                  </div>

                  {canUpdateStatus && nextStatuses(selected.status).length > 0 && (
                    <div className="wo-status-actions">
                      <h3>Update status</h3>
                      <div>
                        {nextStatuses(selected.status).map(status => (
                          <button
                            key={status}
                            className={status === 'CANCELLED' ? 'wo-danger-btn' : 'wo-primary-btn'}
                            disabled={saving}
                            onClick={() => void changeStatus(selected, status)}
                          >
                            {saving ? 'Updating...' : label(status)}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {canManage && (
                    <div className="wo-detail-actions">
                      <button className="wo-secondary-btn" onClick={() => openEditForm(selected)}>Edit work order</button>
                      <button className="wo-danger-btn" disabled={saving} onClick={() => void deleteOrder(selected)}>Delete</button>
                    </div>
                  )}
                </div>
              )
            ) : null}
          </aside>
        </div>
      )}
    </section>
  )
}
