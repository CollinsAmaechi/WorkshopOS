
import { useEffect, useState, type FormEvent, type CSSProperties } from 'react'
import { apiRequest, ApiError } from './lib/api'
import WorkOrders from './WorkOrders'
import Inventory from './Inventory'
import Customers from './Customers'
import Suppliers from './Suppliers'
import Assets from './Assets'
import Maintenance from './Maintenance'
import Team from './Team'
import Assignments from './Assignments'
import Reports from './Reports'
import './App.css'

type User = {
  id: string
  name: string
  email: string
}

type Workshop = {
  id: string
  name: string
  slug: string
  ownerId: string
  members: { role: string }[]
}

type StatusCount = {
  status: string
  count: number
}

type WorkOrder = {
  id: string
  title: string
  description?: string | null
  status: string
  priority: string
  createdAt: string
  customer: {
    id: string
    name: string
    phone: string | null
    email: string | null
  } | null
  assignedTo: {
    id: string
    name: string
  } | null
  _count: {
    tasks: number
  }
}

type DashboardData = {
  role: string
  workOrders?: {
    total: number
    overdue: number
    byStatus: StatusCount[]
  } | StatusCount[]
  tasks?: {
    total: number
    byStatus: StatusCount[]
  } | StatusCount[]
  inventory?: {
    totalItems: number
    totalQuantity: number
    lowStock: number
    outOfStock: number
    totalValue: number
  }
  maintenance?: {
    byStatus: StatusCount[]
    overdue: number
  } | StatusCount[]
  customers?: number
  suppliers?: number
  technicians?: number
}

const navigation = [
  {
    label: 'WORKSPACE',
    items: [
      { id: 'overview', icon: '◫', name: 'Overview' },
      { id: 'work-orders', icon: '▤', name: 'Work Orders' },
      { id: 'team', icon: '♙', name: 'Team & Members' },
      { id: 'assignments', icon: '⇄', name: 'Assignments' },
      { id: 'reports', icon: '▥', name: 'Reports & Analytics' },
    ],
  },
  {
    label: 'MANAGEMENT',
    items: [
      { id: 'inventory', icon: '▥', name: 'Inventory' },
      { id: 'customers', icon: '♙', name: 'Customers' },
      { id: 'suppliers', icon: '▧', name: 'Suppliers' },
      { id: 'assets', icon: '⚙', name: 'Assets' },
      { id: 'maintenance', icon: '◷', name: 'Maintenance' },
    ],
  },
]

const titles: Record<string, string> = {
  overview: 'Overview',
  'work-orders': 'Work Orders',
  tasks: 'Tasks',
  calendar: 'Schedule',
  inventory: 'Inventory',
  customers: 'Customers',
  suppliers: 'Suppliers',
  assets: 'Assets',
  maintenance: 'Maintenance',
  team: 'Team & Members',
  assignments: 'Work Assignments',
  reports: 'Reports',
  settings: 'Settings',
}

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

function getStatusCounts(
  value: DashboardData['workOrders'] | DashboardData['tasks'],
): StatusCount[] {
  if (Array.isArray(value)) return value
  return value?.byStatus ?? []
}

function getStatusTotal(items: StatusCount[], status: string) {
  return items
    .filter((item) => item.status === status)
    .reduce((total, item) => total + item.count, 0)
}

function formatLabel(value: string) {
  return value
    .replaceAll('_', ' ')
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function formatDate(value: string) {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return '—'

  return new Intl.DateTimeFormat('en', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

function getStatusStyle(status: string): CSSProperties {
  const styles: Record<string, CSSProperties> = {
    OPEN: { background: '#eef2ff', color: '#4659a8' },
    IN_PROGRESS: { background: '#fff4df', color: '#a66a13' },
    COMPLETED: { background: '#e6f4ed', color: '#26734d' },
    CANCELLED: { background: '#fcebea', color: '#b33b35' },
  }

  return {
    display: 'inline-flex',
    alignItems: 'center',
    padding: '5px 10px',
    borderRadius: '20px',
    fontSize: '11px',
    fontWeight: 700,
    whiteSpace: 'nowrap',
    ...styles[status],
  }
}

function getPriorityStyle(priority: string): CSSProperties {
  const styles: Record<string, CSSProperties> = {
    LOW: { color: '#64748b' },
    MEDIUM: { color: '#64748b' },
    NORMAL: { color: '#64748b' },
    HIGH: { color: '#b7791f' },
    URGENT: { color: '#c0392b' },
  }

  return {
    fontSize: '12px',
    fontWeight: 700,
    ...styles[priority],
  }
}

function App() {
  const [activePage, setActivePage] = useState(() => {
    const match = window.location.pathname.match(/^\/app\/([a-z-]+)$/)
    return match?.[1] ?? 'overview'
  })
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const [user, setUser] = useState<User | null>(null)
  const [workshops, setWorkshops] = useState<Workshop[]>([])
  const [selectedWorkshop, setSelectedWorkshop] = useState<Workshop | null>(null)
  const [dashboard, setDashboard] = useState<DashboardData | null>(null)

  const [recentWorkOrders, setRecentWorkOrders] = useState<WorkOrder[]>([])
  const [recentOrdersLoading, setRecentOrdersLoading] = useState(false)
  const [recentOrdersError, setRecentOrdersError] = useState('')
  const [dataVersion, setDataVersion] = useState(0)

  const [authLoading, setAuthLoading] = useState(true)
  const [dashboardLoading, setDashboardLoading] = useState(false)
  const [formLoading, setFormLoading] = useState(false)

  const [authMode, setAuthMode] = useState<'login' | 'register'>(() =>
    window.location.pathname === '/register' ? 'register' : 'login',
  )
  const [showPassword, setShowPassword] = useState(false)

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [workshopName, setWorkshopName] = useState('')
  const [error, setError] = useState('')

  function navigateAuth(mode: 'login' | 'register') {
    window.history.pushState({}, '', mode === 'register' ? '/register' : '/login')
    setAuthMode(mode)
    setError('')
  }

  function navigatePage(page: string) {
    window.history.pushState({}, '', `/app/${page}`)
    setActivePage(page)
    setSidebarOpen(false)
  }

  useEffect(() => {
    function handlePopState() {
      const path = window.location.pathname
      if (path === '/register') {
        setAuthMode('register')
      } else if (path === '/login' || path === '/') {
        setAuthMode('login')
      } else {
        const page = path.match(/^\/app\/([a-z-]+)$/)?.[1]
        if (page && titles[page]) setActivePage(page)
      }
      setError('')
      setSidebarOpen(false)
    }

    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  useEffect(() => {
    if (authLoading) return

    const path = window.location.pathname
    if (!user && (path.startsWith('/app/') || path === '/')) {
      window.history.replaceState({}, '', '/login')
      setAuthMode('login')
    } else if (user && (path === '/' || path === '/login' || path === '/register')) {
      const destination = workshops.length > 0 ? '/app/overview' : '/setup'
      window.history.replaceState({}, '', destination)
    } else if (user && path.startsWith('/app/') && workshops.length === 0) {
      window.history.replaceState({}, '', '/setup')
    } else if (user && path === '/setup' && workshops.length > 0) {
      window.history.replaceState({}, '', '/app/overview')
    } else if (!user && path === '/setup') {
      window.history.replaceState({}, '', '/login')
    }
  }, [authLoading, user, workshops.length])

  async function loadWorkshops() {
    const data = await apiRequest<Workshop[]>('/api/workshops')

    setWorkshops(data)
    setSelectedWorkshop((current) => {
      if (current) {
        return data.find((workshop) => workshop.id === current.id) ?? data[0] ?? null
      }

      return data[0] ?? null
    })
  }

  async function loadSession() {
    const currentUser = await apiRequest<User>('/api/auth/me')
    setUser(currentUser)
    await loadWorkshops()
  }

  useEffect(() => {
    let active = true

    async function initialize() {
      try {
        await loadSession()
      } catch (err) {
        if (!active) return

        if (err instanceof ApiError && err.status === 401) {
          setUser(null)
          setWorkshops([])
          setSelectedWorkshop(null)
        } else {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to connect to the server.',
          )
        }
      } finally {
        if (active) setAuthLoading(false)
      }
    }

    void initialize()

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!selectedWorkshop) {
      setDashboard(null)
      return
    }

    let active = true

    setDashboardLoading(true)
    setDashboard(null)
    setError('')

    apiRequest<DashboardData>(
      `/api/workshops/${selectedWorkshop.id}/dashboard`,
    )
      .then((data) => {
        if (active) setDashboard(data)
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load dashboard.',
          )
        }
      })
      .finally(() => {
        if (active) setDashboardLoading(false)
      })

    return () => {
      active = false
    }
  }, [selectedWorkshop, dataVersion])

  useEffect(() => {
    if (!selectedWorkshop) {
      setRecentWorkOrders([])
      setRecentOrdersError('')
      return
    }

    let active = true

    setRecentOrdersLoading(true)
    setRecentOrdersError('')

    apiRequest<WorkOrder[]>(
      `/api/workshops/${selectedWorkshop.id}/work-orders`,
    )
      .then((data) => {
        if (!active) return

        const latestOrders = [...data].sort(
          (a, b) =>
            new Date(b.createdAt).getTime() -
            new Date(a.createdAt).getTime(),
        )

        setRecentWorkOrders(latestOrders.slice(0, 5))
      })
      .catch((err: unknown) => {
        if (!active) return

        setRecentOrdersError(
          err instanceof Error
            ? err.message
            : 'Unable to load recent work orders.',
        )
      })
      .finally(() => {
        if (active) setRecentOrdersLoading(false)
      })

    return () => {
      active = false
    }
  }, [selectedWorkshop, dataVersion])

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormLoading(true)
    setError('')

    try {
      await apiRequest('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      })

      await loadSession()
      window.history.replaceState({}, '', '/app/overview')
      setPassword('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.')
    } finally {
      setFormLoading(false)
    }
  }

  async function handleRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormLoading(true)
    setError('')

    try {
      await apiRequest('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, password }),
      })

      await apiRequest('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      })

      await loadSession()
      window.history.replaceState({}, '', '/app/overview')

      setName('')
      setPassword('')
      setAuthMode('login')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Account creation failed.',
      )
    } finally {
      setFormLoading(false)
    }
  }

  async function handleLogout() {
    setError('')

    try {
      await apiRequest('/api/auth/logout', { method: 'POST' })

      window.history.replaceState({}, '', '/login')
      setUser(null)
      setWorkshops([])
      setSelectedWorkshop(null)
      setDashboard(null)
      setRecentWorkOrders([])
      setActivePage('overview')
      setPassword('')
      setEmail('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Logout failed.')
    }
  }

  async function handleCreateWorkshop(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormLoading(true)
    setError('')

    try {
      await apiRequest('/api/workshops', {
        method: 'POST',
        body: JSON.stringify({ name: workshopName }),
      })

      setWorkshopName('')
      await loadWorkshops()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to create workshop.',
      )
    } finally {
      setFormLoading(false)
    }
  }

  if (authLoading) {
    return (
      <div className="app-loading">
        <div className="brand-mark">W</div>
        <strong>WorkshopOS</strong>
        <span>Loading your workspace...</span>
      </div>
    )
  }

  if (!user) {
    return (
      <main className="auth-screen">
        <section
          className={`auth-container ${
            authMode === 'register' ? 'right-panel-active' : ''
          }`}
        >
          <div className="auth-form-panel auth-signup">
            <form onSubmit={handleRegister} className="auth-panel-content">
              <div className="auth-heading">
                <span className="auth-eyebrow">GET STARTED</span>
                <h1>Create Account</h1>
                <p className="auth-description">
                  Join the WorkshopOS platform and streamline your workshop operations. Set up your account in minutes and gain complete control over your automotive business management.
                </p>
              </div>

              {error && <div className="form-error">{error}</div>}

              <label>
                Full name
                <input
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Your full name"
                  autoComplete="name"
                  minLength={2}
                  maxLength={80}
                  required
                />
              </label>

              <label>
                Email address
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                />
              </label>

              <label>
                Password
                <div className="password-field">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="At least 8 characters"
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={72}
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword((current) => !current)}
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
              </label>

              <button
                className="primary-button auth-submit"
                disabled={formLoading}
              >
                {formLoading ? 'Creating account...' : 'Create Account'}
              </button>

              <button
                type="button"
                className="auth-mobile-switch"
                onClick={() => {
                  navigateAuth('login')
                  setError('')
                }}
              >
                Already have an account? Sign in
              </button>
            </form>
          </div>

          <div className="auth-form-panel auth-signin">
            <form onSubmit={handleLogin} className="auth-panel-content">
              <div className="auth-heading">
                <span className="auth-eyebrow">WELCOME BACK</span>
                <h1>Sign In</h1>
                <p className="auth-description">
                  Access your WorkshopOS dashboard and manage workshop operations. Sign in to continue where you left off.
                </p>
              </div>

              {error && <div className="form-error">{error}</div>}

              <label>
                Email address
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                />
              </label>

              <label>
                Password
                <div className="password-field">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword((current) => !current)}
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
              </label>

              <button
                className="primary-button auth-submit"
                disabled={formLoading}
              >
                {formLoading ? 'Signing in...' : 'Sign In'}
              </button>

              <button
                type="button"
                className="auth-mobile-switch"
                onClick={() => {
                  navigateAuth('register')
                  setError('')
                }}
              >
                Don't have an account? Create one
              </button>
            </form>
          </div>

          <div className="auth-overlay-container">
            <div className="auth-overlay">
              <div className="auth-overlay-panel auth-overlay-left">
                <div className="auth-overlay-brand">
                  <div className="brand-mark">W</div>
                  <strong>WorkshopOS</strong>
                </div>

                <p className="eyebrow">WELCOME BACK</p>
                <h2>Already part of the team?</h2>
                <p>
                  Sign in and get back to managing your workshop with clarity
                  and control.
                </p>

                <button
                  type="button"
                  className="auth-outline-button"
                  onClick={() => {
                    navigateAuth('login')
                    setError('')
                  }}
                >
                  Sign In
                </button>
              </div>

              <div className="auth-overlay-panel auth-overlay-right">
                <div className="auth-overlay-brand">
                  <div className="brand-mark">W</div>
                  <strong>WorkshopOS</strong>
                </div>

                <p className="eyebrow">WORK SMARTER</p>
                <h2>Build a better-run workshop.</h2>
                <p>
                  Bring your work orders, inventory, team and daily operations
                  together in one place.
                </p>

                <button
                  type="button"
                  className="auth-outline-button"
                  onClick={() => {
                    navigateAuth('register')
                    setError('')
                  }}
                >
                  Create Account
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>
    )
  }

  if (workshops.length === 0) {
    return (
      <main className="setup-screen">
        <section className="setup-container">
          <div className="setup-sidebar">
            <div className="setup-brand">
              <div className="brand-mark">W</div>
              <div className="brand-copy">
                <strong>WorkshopOS</strong>
                <span>WORKSHOP MANAGEMENT</span>
              </div>
            </div>

            <div className="setup-sidebar-content">
              <span className="setup-step">YOUR WORKSPACE · STEP 01</span>

              <h1>
                Every great workshop starts with a <span>solid foundation.</span>
              </h1>

              <p>
                Set up your workspace to bring your operations, team,
                inventory and work orders together.
              </p>

              <div className="setup-feature-list">
                <div>
                  <span className="setup-feature-icon">✓</span>
                  <span>Manage work orders and daily operations</span>
                </div>
                <div>
                  <span className="setup-feature-icon">✓</span>
                  <span>Keep track of inventory and assets</span>
                </div>
                <div>
                  <span className="setup-feature-icon">✓</span>
                  <span>Organise your team in one workspace</span>
                </div>
              </div>
            </div>

            <div className="setup-sidebar-footer">
              <span>WORKSHOPOS</span>
              <span>Built for better workshop management.</span>
            </div>
          </div>

          <div className="setup-main">
            <div className="setup-top">
              <span>ACCOUNT CREATED</span>
              <span className="setup-status">
                <i /> Ready to set up
              </span>
            </div>

            <div className="setup-form-wrapper">
              <div className="setup-icon">W</div>

              <p className="setup-eyebrow">LET'S GET STARTED</p>

              <h2>Create your workshop</h2>

              <p className="setup-description">
                Give your workspace a name. You can start managing your
                workshop as soon as it's created.
              </p>

              {error && <div className="form-error">{error}</div>}

              <form onSubmit={handleCreateWorkshop} className="setup-form">
                <label htmlFor="workshop-name">Workshop name</label>

                <input
                  id="workshop-name"
                  type="text"
                  value={workshopName}
                  onChange={(event) => setWorkshopName(event.target.value)}
                  placeholder="e.g. Collins Auto Workshop"
                  minLength={2}
                  maxLength={100}
                  autoComplete="organization"
                  required
                />

                <span className="setup-input-hint">
                  You can change your workshop name later.
                </span>

                <button
                  type="submit"
                  className="setup-submit"
                  disabled={formLoading || workshopName.trim().length < 2}
                >
                  {formLoading ? (
                    'Creating your workspace...'
                  ) : (
                    <>
                      Create workshop <span>→</span>
                    </>
                  )}
                </button>
              </form>

              <div className="setup-security-note">
                <span>✓</span>
                Your workspace will be associated with your account.
              </div>
            </div>

            <div className="setup-bottom">
              <span>© {new Date().getFullYear()} WorkshopOS</span>

              <button
                type="button"
                className="setup-logout"
                onClick={() => void handleLogout()}
              >
                Sign out <span>↗</span>
              </button>
            </div>
          </div>
        </section>
      </main>
    )
  }

  const role = selectedWorkshop?.members[0]?.role ?? 'MEMBER'
  const roleLabel = role.replaceAll('_', ' ').toLowerCase()

  const workOrderCounts = getStatusCounts(dashboard?.workOrders)
  const taskCounts = getStatusCounts(dashboard?.tasks)

  const totalWorkOrders = Array.isArray(dashboard?.workOrders)
    ? workOrderCounts.reduce((total, item) => total + item.count, 0)
    : dashboard?.workOrders?.total ?? 0

  const metrics = role === 'TECHNICIAN'
    ? [
        {
          label: 'Assigned work orders',
          value: totalWorkOrders,
          icon: '▤',
          note: 'Jobs assigned to you',
        },
        {
          label: 'In progress',
          value: getStatusTotal(workOrderCounts, 'IN_PROGRESS'),
          icon: '◷',
          note: 'Your active jobs',
        },
        {
          label: 'Completed',
          value: getStatusTotal(workOrderCounts, 'COMPLETED'),
          icon: '✓',
          note: 'Your completed jobs',
        },
        {
          label: 'Assigned tasks',
          value: taskCounts.reduce((total, item) => total + item.count, 0),
          icon: '☷',
          note: 'Tasks assigned to you',
        },
      ]
    : role === 'STOREKEEPER'
      ? [
          {
            label: 'Inventory items',
            value: dashboard?.inventory?.totalItems ?? '—',
            icon: '▥',
            note: 'Recorded stock items',
          },
          {
            label: 'Total quantity',
            value: dashboard?.inventory?.totalQuantity ?? '—',
            icon: '▤',
            note: 'Units currently in stock',
          },
          {
            label: 'Low stock',
            value: dashboard?.inventory?.lowStock ?? '—',
            icon: '◷',
            note: 'Items needing attention',
          },
          {
            label: 'Out of stock',
            value: dashboard?.inventory?.outOfStock ?? '—',
            icon: '!',
            note: 'Items with zero quantity',
          },
        ]
      : [
          {
            label: 'Total work orders',
            value: dashboard?.workOrders && !Array.isArray(dashboard.workOrders)
              ? dashboard.workOrders.total
              : '—',
            icon: '▤',
            note: 'All recorded work orders',
          },
          {
            label: 'In progress',
            value: getStatusTotal(workOrderCounts, 'IN_PROGRESS'),
            icon: '◷',
            note: 'Currently being serviced',
          },
          {
            label: 'Completed',
            value: getStatusTotal(workOrderCounts, 'COMPLETED'),
            icon: '✓',
            note: 'Successfully completed',
          },
          {
            label: 'Inventory items',
            value: dashboard?.inventory?.totalItems ?? '—',
            icon: '▥',
            note: 'Items in your inventory',
          },
        ]

  const today = new Intl.DateTimeFormat('en', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date())

  const firstName = user.name.trim().split(/\s+/)[0]

  return (
    <div className="app-shell">
      {sidebarOpen && (
        <button
          className="sidebar-overlay"
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">W</div>
          <div className="brand-copy">
            <strong>WorkshopOS</strong>
            <span>WORKSHOP MANAGEMENT</span>
          </div>
        </div>

        <label className="workspace-switcher">
          <div className="workspace-avatar">
            {getInitials(selectedWorkshop?.name ?? 'W')}
          </div>
          <div className="workspace-info">
            <strong>{selectedWorkshop?.name}</strong>
            <span>Current workspace</span>
          </div>

          {workshops.length > 1 && (
            <select
              aria-label="Select workshop"
              className="workspace-select"
              value={selectedWorkshop?.id ?? ''}
              onChange={(event) => {
                const workshop = workshops.find(
                  (item) => item.id === event.target.value,
                )
                if (workshop) setSelectedWorkshop(workshop)
              }}
            >
              {workshops.map((workshop) => (
                <option key={workshop.id} value={workshop.id}>
                  {workshop.name}
                </option>
              ))}
            </select>
          )}

          <span className="switcher-arrow">⌄</span>
        </label>

        <nav className="navigation">
          {navigation.map((group) => (
            <div className="nav-group" key={group.label}>
              <p className="nav-label">{group.label}</p>

              {group.items.map((item) => (
                <button
                  key={item.id}
                  className={`nav-item ${
                    activePage === item.id ? 'active' : ''
                  }`}
                  onClick={() => {
                    navigatePage(item.id)
                    setSidebarOpen(false)
                  }}
                >
                  <span className="nav-icon">{item.icon}</span>
                  <span>{item.name}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon">?</div>
            <div>
              <strong>Need some help?</strong>
              <span>Visit the help centre</span>
            </div>
            <span className="help-arrow">↗</span>
          </div>

          <div className="profile">
            <div className="profile-avatar">{getInitials(user.name)}</div>
            <div className="profile-info">
              <strong>{user.name}</strong>
              <span>{roleLabel}</span>
            </div>

            <button
              className="profile-menu"
              aria-label="Sign out"
              title="Sign out"
              onClick={() => void handleLogout()}
            >
              ↪
            </button>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              ☰
            </button>

            <div className="breadcrumb">
              <span>Workspace</span>
              <span className="breadcrumb-divider">/</span>
              <strong>{titles[activePage]}</strong>
            </div>
          </div>

          <div className="topbar-actions">
            <label className="search-box">
              <span>⌕</span>
              <input placeholder="Search anything..." />
              <kbd>⌘ K</kbd>
            </label>

            <button
              className="icon-button notification-button"
              aria-label="Notifications"
            >
              ♧
              <i />
            </button>

            <div className="topbar-divider" />

            <div className="topbar-user">
              <div className="profile-avatar small">
                {getInitials(user.name)}
              </div>
              <span>{roleLabel}</span>
              <span className="user-chevron">⌄</span>
            </div>
          </div>
        </header>

        <div className="page-container">
          {error && <div className="dashboard-error">{error}</div>}

          {activePage === 'overview' ? (
            <>
              <section className="page-heading">
                <div>
                  <p className="eyebrow">{today.toUpperCase()}</p>
                  <h1>
                    Good day, {firstName} <span>✳</span>
                  </h1>
                  <p className="page-description">
                    Here's what's happening in your workshop today.
                  </p>
                </div>

                {role !== 'TECHNICIAN' && role !== 'STOREKEEPER' && (
                  <button
                    className="primary-button"
                    onClick={() => navigatePage('work-orders')}
                  >
                    <span>＋</span> New work order
                  </button>
                )}
              </section>

              <section className="metrics-grid">
                {metrics.map((metric) => (
                  <article className="metric-card" key={metric.label}>
                    <div className="metric-top">
                      <span>{metric.label}</span>
                      <div className="metric-icon">{metric.icon}</div>
                    </div>

                    <strong className="metric-value">
                      {dashboardLoading ? '…' : metric.value}
                    </strong>

                    <span className="metric-note">{metric.note}</span>
                  </article>
                ))}
              </section>

              <section className="dashboard-grid">
                <article className="panel work-orders-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Recent work orders</h2>
                      <p>Track the latest jobs in your workshop.</p>
                    </div>

                    <button
                      className="text-button"
                      onClick={() => navigatePage('work-orders')}
                    >
                      View all <span>→</span>
                    </button>
                  </div>

                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>WORK ORDER</th>
                          <th>CUSTOMER</th>
                          <th>ASSIGNED TO</th>
                          <th>PRIORITY</th>
                          <th>STATUS</th>
                        </tr>
                      </thead>

                      <tbody>
                        {recentOrdersLoading ? (
                          <tr>
                            <td colSpan={5}>
                              <div className="empty-state">
                                <div className="empty-icon">◷</div>
                                <strong>Loading work orders</strong>
                                <span>Retrieving the latest workshop jobs.</span>
                              </div>
                            </td>
                          </tr>
                        ) : recentOrdersError ? (
                          <tr>
                            <td colSpan={5}>
                              <div className="empty-state">
                                <div className="empty-icon">!</div>
                                <strong>Unable to load work orders</strong>
                                <span>{recentOrdersError}</span>
                              </div>
                            </td>
                          </tr>
                        ) : recentWorkOrders.length === 0 ? (
                          <tr>
                            <td colSpan={5}>
                              <div className="empty-state">
                                <div className="empty-icon">▤</div>
                                <strong>No work orders yet</strong>
                                <span>
                                  Work orders created in your workshop will
                                  appear here.
                                </span>
                                {role !== 'TECHNICIAN' &&
                                  role !== 'STOREKEEPER' && (
                                    <button
                                      onClick={() => navigatePage('work-orders')}
                                    >
                                      Go to work orders →
                                    </button>
                                  )}
                              </div>
                            </td>
                          </tr>
                        ) : (
                          recentWorkOrders.map((workOrder) => (
                            <tr key={workOrder.id}>
                              <td>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                  <strong>{workOrder.title}</strong>
                                  <span style={{ fontSize: 11, color: '#89939a' }}>
                                    {workOrder._count.tasks} task
                                    {workOrder._count.tasks === 1 ? '' : 's'}
                                    {' · '}
                                    {formatDate(workOrder.createdAt)}
                                  </span>
                                </div>
                              </td>

                              <td>{workOrder.customer?.name ?? 'No customer'}</td>
                              <td>{workOrder.assignedTo?.name ?? 'Unassigned'}</td>

                              <td>
                                <span style={getPriorityStyle(workOrder.priority)}>
                                  {formatLabel(workOrder.priority)}
                                </span>
                              </td>

                              <td>
                                <span style={getStatusStyle(workOrder.status)}>
                                  {formatLabel(workOrder.status)}
                                </span>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </article>

                <article className="panel activity-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Workshop summary</h2>
                      <p>Current operational figures.</p>
                    </div>
                  </div>

                  <div className="activity-empty">
                    <div className="activity-line" />

                    {dashboardLoading ? (
                      <>
                        <div className="empty-icon">◷</div>
                        <strong>Loading workshop data</strong>
                        <span>Retrieving the latest figures.</span>
                      </>
                    ) : (
                      <>
                        <div className="empty-icon">✓</div>
                        <strong>Dashboard connected</strong>
                        <span>
                          Live figures are retrieved from your workshop data.
                        </span>
                      </>
                    )}
                  </div>
                </article>
              </section>

              <section className="quick-access">
                <div className="section-heading">
                  <div>
                    <h2>Quick access</h2>
                    <p>Jump straight into your daily operations.</p>
                  </div>
                </div>

                <div className="quick-grid">
                  {[
                    {
                      id: 'work-orders',
                      icon: '▤',
                      title: 'Work orders',
                      desc: 'Create and track workshop jobs',
                    },
                    {
                      id: 'inventory',
                      icon: '▥',
                      title: 'Manage inventory',
                      desc: 'Track parts and stock levels',
                    },
                    {
                      id: 'customers',
                      icon: '♙',
                      title: 'Customers',
                      desc: 'Manage customer records',
                    },
                    {
                      id: 'suppliers',
                      icon: '▧',
                      title: 'Suppliers',
                      desc: 'Manage supplier contacts',
                    },
                    {
                      id: 'assets',
                      icon: '⚙',
                      title: 'Assets',
                      desc: 'Register and track equipment',
                    },
                    {
                      id: 'maintenance',
                      icon: '◷',
                      title: 'Maintenance',
                      desc: 'Schedule equipment servicing',
                    },
                  ].map((item) => (
                    <button
                      className="quick-card"
                      key={item.id}
                      onClick={() => navigatePage(item.id)}
                    >
                      <div className="quick-icon">{item.icon}</div>
                      <div>
                        <strong>{item.title}</strong>
                        <span>{item.desc}</span>
                      </div>
                      <span className="quick-arrow">↗</span>
                    </button>
                  ))}
                </div>
              </section>
            </>
          ) : activePage === 'work-orders' && selectedWorkshop ? (
            <WorkOrders
              key={selectedWorkshop.id}
              workshopId={selectedWorkshop.id}
              role={role}
              onDataChange={() => setDataVersion((version) => version + 1)}
            />
          ) : activePage === 'inventory' && selectedWorkshop ? (
            <Inventory
              key={selectedWorkshop.id}
              workshopId={selectedWorkshop.id}
              role={role as 'OWNER' | 'MANAGER' | 'TECHNICIAN' | 'STOREKEEPER'}
              onDataChange={() => setDataVersion((version) => version + 1)}
            />
          ) : activePage === 'customers' && selectedWorkshop ? (
            <Customers
              key={selectedWorkshop.id}
              workshopId={selectedWorkshop.id}
              role={role as 'OWNER' | 'MANAGER' | 'TECHNICIAN' | 'STOREKEEPER'}
              onDataChange={() => setDataVersion((version) => version + 1)}
            />
          ) : activePage === 'suppliers' && selectedWorkshop ? (
            <Suppliers
              key={selectedWorkshop.id}
              workshopId={selectedWorkshop.id}
              role={role as 'OWNER' | 'MANAGER' | 'TECHNICIAN' | 'STOREKEEPER'}
              onDataChange={() => setDataVersion((version) => version + 1)}
            />
          ) : activePage === 'assets' && selectedWorkshop ? (
            <Assets
              key={selectedWorkshop.id}
              workshopId={selectedWorkshop.id}
              role={role as 'OWNER' | 'MANAGER' | 'TECHNICIAN' | 'STOREKEEPER'}
              onDataChange={() => setDataVersion((version) => version + 1)}
            />
          ) : activePage === 'team' && selectedWorkshop ? (
            <Team key={selectedWorkshop.id} workshopId={selectedWorkshop.id} role={role as 'OWNER' | 'MANAGER' | 'TECHNICIAN' | 'STOREKEEPER'} />
          ) : activePage === 'assignments' && selectedWorkshop ? (
            <Assignments key={selectedWorkshop.id} workshopId={selectedWorkshop.id} role={role} onDataChange={() => setDataVersion((version) => version + 1)} />
          ) : activePage === 'reports' && selectedWorkshop ? (
            <Reports key={selectedWorkshop.id} workshopId={selectedWorkshop.id} role={role} />
          ) : activePage === 'maintenance' && selectedWorkshop ? (
            <Maintenance
              key={selectedWorkshop.id}
              workshopId={selectedWorkshop.id}
              role={role as 'OWNER' | 'MANAGER' | 'TECHNICIAN' | 'STOREKEEPER'}
              onDataChange={() => setDataVersion((version) => version + 1)}
            />
          ) : (
            <section className="module-placeholder">
              <div className="module-icon">▤</div>
              <p className="eyebrow">WORKSPACE MODULE</p>
              <h1>{titles[activePage]}</h1>
              <p className="page-description">
                This module is ready for implementation and API integration.
              </p>
              <button
                className="secondary-button"
                onClick={() => navigatePage('overview')}
              >
                ← Back to overview
              </button>
            </section>
          )}

          <footer className="footer">
            <span>© {new Date().getFullYear()} WorkshopOS</span>
            <span>Workshop management, made simpler.</span>
            <span>Version 1.0.0</span>
          </footer>
        </div>
      </main>
    </div>
  )
}

export default App
