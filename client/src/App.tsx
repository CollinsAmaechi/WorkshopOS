
import { useEffect, useState, type FormEvent, type CSSProperties } from 'react'
import { apiRequest, ApiError } from './lib/api'
import WorkOrders from './WorkOrders'
import BrandMark from './components/BrandMark'
import AuthGateway from './components/AuthGateway'
import LandingPage from './LandingPage'
import { ActivityHistory, TeamManagement } from './WorkspaceModules'
import OperationsModule from './OperationsModule'
import TasksWorkspace from './TasksWorkspace'
import CustomerPortal from './CustomerPortal'
import ServiceRequestsWorkspace from './ServiceRequestsWorkspace'
import { ReportsWorkspace, ScheduleWorkspace, SettingsWorkspace } from './AdditionalWorkspace'
import SupplyRequestsWorkspace from './SupplyRequestsWorkspace'
import './design-system.css'
import './App.css'
import './workshop-theme.css'
import './theme.css'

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
      { id: 'tasks', icon: '☷', name: 'Tasks' },
      { id: 'calendar', icon: '▦', name: 'Schedule' },
    ],
  },
  {
    label: 'MANAGEMENT',
    items: [
      { id: 'inventory', icon: '▥', name: 'Inventory' },
      { id: 'supply-requests', icon: '⇢', name: 'Supply Requests' },
      { id: 'customers', icon: '♙', name: 'Customers' },
      { id: 'service-requests', icon: '↗', name: 'Service Requests' },
      { id: 'suppliers', icon: '⇄', name: 'Suppliers' },
      { id: 'assets', icon: '⚙', name: 'Assets' },
      { id: 'maintenance', icon: '⌁', name: 'Maintenance' },
    ],
  },
  {
    label: 'ADMINISTRATION',
    items: [
      { id: 'team', icon: '♧', name: 'Team & Members' },
      { id: 'reports', icon: '▧', name: 'Reports' },
      { id: 'settings', icon: '⚙', name: 'Settings' },
      { id: 'activity', icon: '◷', name: 'Activity History' },
    ],
  },
]

const titles: Record<string, string> = {
  overview: 'Overview',
  help: 'Help centre',
  'work-orders': 'Work Orders',
  tasks: 'Tasks',
  calendar: 'Schedule',
  inventory: 'Inventory',
  'supply-requests': 'Supply Requests',
  customers: 'Customers',
  'service-requests': 'Service Requests',
  suppliers: 'Suppliers',
  assets: 'Assets',
  maintenance: 'Maintenance',
  team: 'Team & Members',
  reports: 'Reports',
  settings: 'Settings',
  activity: 'Activity History',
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
    fontSize: '13px',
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
    fontSize: '14px',
    fontWeight: 700,
    ...styles[priority],
  }
}

function App() {
  const [activePage, setActivePage] = useState(() => {
    const urlPage = new URLSearchParams(window.location.search).get('page')
    const savedPage = window.sessionStorage.getItem('workshopos-active-page')
    const requestedPage = urlPage || savedPage || 'overview'
    const initialPage = requestedPage === 'home' ? 'overview' : requestedPage
    return Object.prototype.hasOwnProperty.call(titles, initialPage) ? initialPage : 'overview'
  })
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [showLanding, setShowLanding] = useState(() => window.sessionStorage.getItem('workshopos-show-landing') !== 'false')
  const [profileOpen, setProfileOpen] = useState(false)
  const [profilePinned, setProfilePinned] = useState(false)
  const [theme, setTheme] = useState<'light' | 'dark'>(() => window.localStorage.getItem('workshopos-theme') === 'dark' ? 'dark' : 'light')
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    const syncTheme = (event: Event) => {
      const next = (event as CustomEvent<'light' | 'dark'>).detail
      if (next === 'light' || next === 'dark') setTheme(next)
    }
    window.addEventListener('workshopos-theme-change', syncTheme)
    return () => window.removeEventListener('workshopos-theme-change', syncTheme)
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
    window.localStorage.setItem('workshopos-theme', theme)
  }, [theme])

  useEffect(() => {
    setProfileOpen(false)
    setProfilePinned(false)
  }, [activePage])

  useEffect(() => {
    window.sessionStorage.setItem('workshopos-active-page', activePage)
    const url = new URL(window.location.href)
    if (url.searchParams.get('page') !== activePage) {
      url.searchParams.set('page', activePage)
      window.history.replaceState({}, '', url)
    }
  }, [activePage])

  useEffect(() => {
    window.sessionStorage.setItem('workshopos-show-landing', String(showLanding))
  }, [showLanding])

  const [user, setUser] = useState<User | null>(null)
  const [customerUser, setCustomerUser] = useState<User | null>(null)
  const [workshops, setWorkshops] = useState<Workshop[]>([])
  const [selectedWorkshop, setSelectedWorkshop] = useState<Workshop | null>(null)
  const [dashboard, setDashboard] = useState<DashboardData | null>(null)

  const [recentWorkOrders, setRecentWorkOrders] = useState<WorkOrder[]>([])
  const [recentOrdersLoading, setRecentOrdersLoading] = useState(false)
  const [recentOrdersError, setRecentOrdersError] = useState('')
  const [workOrdersVersion, setWorkOrdersVersion] = useState(0)

  const [authLoading, setAuthLoading] = useState(true)
  const [dashboardLoading, setDashboardLoading] = useState(false)
  const [formLoading, setFormLoading] = useState(false)

  const [workshopName, setWorkshopName] = useState('')
  const [error, setError] = useState('')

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
    // Resolve the account and its memberships before exposing the authenticated
    // state. This prevents the empty-workspace setup screen flashing while the
    // membership request is still in flight after sign-in or invitation accept.
    const [currentUser, currentWorkshops] = await Promise.all([
      apiRequest<User>('/api/staff/auth/me'),
      apiRequest<Workshop[]>('/api/workshops'),
    ])

    setCustomerUser(null)
    setUser(currentUser)
    setWorkshops(currentWorkshops)
    setSelectedWorkshop((current) => {
      if (current) {
        return currentWorkshops.find((workshop) => workshop.id === current.id)
          ?? currentWorkshops[0]
          ?? null
      }
      return currentWorkshops[0] ?? null
    })
  }

  async function loadCustomerSession() {
    const currentUser = await apiRequest<User>('/api/customer/auth/me')
    setUser(null)
    setCustomerUser(currentUser)
    setWorkshops([])
    setSelectedWorkshop(null)
  }

  async function handleStaffAuthenticated() {
    setAuthLoading(true)
    try {
      await loadSession()
    } finally {
      setAuthLoading(false)
    }
  }

  async function handleCustomerAuthenticated() {
    setAuthLoading(true)
    try {
      await loadCustomerSession()
    } finally {
      setAuthLoading(false)
    }
  }

  async function handleCustomerLogout() {
    await apiRequest('/api/customer/auth/logout', { method: 'POST' })
    setCustomerUser(null)
    setError('')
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
          try {
            await loadCustomerSession()
          } catch (customerError) {
            if (!(customerError instanceof ApiError && customerError.status === 401)) {
              setError(customerError instanceof Error ? customerError.message : 'Unable to connect to the server.')
            }
            setCustomerUser(null)
          }
        } else {
          setError(err instanceof Error ? err.message : 'Unable to connect to the server.')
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
  }, [selectedWorkshop])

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
  }, [selectedWorkshop, workOrdersVersion])

  async function handleLogout() {
    setError('')

    try {
      await apiRequest('/api/auth/logout', { method: 'POST' })

      setUser(null)
      setWorkshops([])
      setSelectedWorkshop(null)
      setDashboard(null)
      setRecentWorkOrders([])
      setActivePage('overview')
      setShowLanding(true)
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
        <BrandMark />
        <strong>WorkshopOS</strong>
        <span>Loading your workspace...</span>
      </div>
    )
  }

  if (customerUser) {
    return <CustomerPortal user={customerUser} onLogout={() => void handleCustomerLogout()} />
  }

  if (!user) {
    if (showLanding) return <LandingPage onContinue={() => { const savedTheme = window.localStorage.getItem('workshopos-theme'); if (savedTheme === 'light' || savedTheme === 'dark') setTheme(savedTheme); setShowLanding(false) }} />
    return <AuthGateway onAuthenticated={handleStaffAuthenticated} onCustomerAuthenticated={handleCustomerAuthenticated} onViewHome={() => setShowLanding(true)} />
  }

  if (workshops.length === 0) {
    return (
      <main className="setup-screen">
        <section className="setup-container">
          <div className="setup-sidebar">
            <div className="setup-brand">
              <BrandMark />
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

  const rolePages: Record<string, string[]> = {
    OWNER: ['overview', 'work-orders', 'tasks', 'calendar', 'inventory', 'supply-requests', 'customers', 'service-requests', 'suppliers', 'assets', 'maintenance', 'team', 'reports', 'settings', 'activity'],
    MANAGER: ['overview', 'work-orders', 'tasks', 'calendar', 'inventory', 'supply-requests', 'customers', 'service-requests', 'suppliers', 'assets', 'maintenance', 'team', 'reports', 'activity'],
    TECHNICIAN: ['overview', 'work-orders', 'tasks', 'calendar', 'supply-requests', 'maintenance', 'activity'],
    STOREKEEPER: ['overview', 'inventory', 'supply-requests', 'activity'],
  }
  const allowedPages = rolePages[role] ?? ['overview']
  const visibleNavigation = navigation
    .map(group => ({ ...group, items: group.items.filter(item => allowedPages.includes(item.id)) }))
    .filter(group => group.items.length > 0)

  const workOrderCounts = getStatusCounts(dashboard?.workOrders)
  const taskCounts = getStatusCounts(dashboard?.tasks)
  const overdueWorkOrders = Array.isArray(dashboard?.workOrders)
    ? 0
    : dashboard?.workOrders?.overdue ?? 0
  const overdueMaintenance = Array.isArray(dashboard?.maintenance)
    ? dashboard.maintenance.filter((item) => item.status === 'OVERDUE').reduce((total, item) => total + item.count, 0)
    : dashboard?.maintenance?.overdue ?? 0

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
    <div className={`app-shell theme-${theme}`}>
      {sidebarOpen && (
        <button
          className="sidebar-overlay"
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <button
          type="button"
          className="sidebar-toggle"
          onClick={() => setSidebarOpen((open) => !open)}
          aria-label={sidebarOpen ? 'Collapse navigation' : 'Expand navigation'}
          aria-expanded={sidebarOpen}
          title={sidebarOpen ? 'Collapse navigation' : 'Expand navigation'}
        >
          <span aria-hidden="true">{sidebarOpen ? '×' : '☰'}</span>
        </button>
        <button type="button" className="brand brand-home" onClick={(event) => { event.currentTarget.blur(); setActivePage('overview'); if (window.matchMedia('(max-width: 800px)').matches) setSidebarOpen(false) }} aria-label="Go to WorkshopOS home">
          <BrandMark />
          <span className="brand-copy">
            <strong>WorkshopOS</strong>
            <span>WORKSHOP MANAGEMENT</span>
          </span>
        </button>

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
          {visibleNavigation.map((group) => (
            <div className="nav-group" key={group.label}>
              <p className="nav-label">{group.label}</p>

              {group.items.map((item) => (
                <button
                  key={item.id}
                  className={`nav-item ${
                    activePage === item.id ? 'active' : ''
                  }`}
                  title={item.name}
                  onClick={(event) => {
                    event.currentTarget.blur()
                    setActivePage(item.id)
                    if (window.matchMedia('(max-width: 800px)').matches) setSidebarOpen(false)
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
          <button type="button" className="help-card" onClick={(event) => { event.currentTarget.blur(); setActivePage('help'); if (window.matchMedia('(max-width: 800px)').matches) setSidebarOpen(false) }}>
            <span className="help-icon">?</span>
            <span className="help-copy">
              <strong>Need some help?</strong>
              <span>Open the help centre</span>
            </span>
            <span className="help-arrow">↗</span>
          </button>

          <div className="profile">
            <div className="profile-avatar">{getInitials(user.name)}</div>
            <div className="profile-info">
              <strong>{user.name}</strong>
              <span>{roleLabel}</span>
            </div>

            <button type="button" className="profile-menu" onClick={() => void handleLogout()} title="Sign out">Sign out <span aria-hidden="true">↪</span></button>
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
              <button type="button" className="breadcrumb-home" onClick={() => setActivePage('overview')}>WorkshopOS</button>
              <span className="breadcrumb-divider">/</span>
              <strong>{titles[activePage] ?? 'Workspace'}</strong>
            </div>
          </div>

          <div className="topbar-actions">
            <label className="search-box">
              <span>⌕</span>
              <input
                aria-label="Find a workspace page"
                placeholder="Find a page..."
                value={searchQuery}
                onChange={event => setSearchQuery(event.target.value)}
                onKeyDown={event => {
                  if (event.key !== 'Enter') return
                  const query = searchQuery.trim().toLowerCase()
                  const match = Object.entries(titles).find(([id, title]) =>
                    allowedPages.includes(id) && title.toLowerCase().includes(query),
                  )
                  if (query && match) setActivePage(match[0])
                  setSearchQuery('')
                }}
              />
              <kbd>↵</kbd>
            </label>

            <button type="button" className="theme-switch" onClick={() => setTheme(value => value === 'light' ? 'dark' : 'light')} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`} title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}><span aria-hidden="true">{theme === 'light' ? '◐' : '☼'}</span><small>{theme === 'light' ? 'Dark' : 'Light'} mode</small></button>

            <button
              type="button"
              className="icon-button notification-button"
              aria-label="Open activity history"
              title="Open activity history"
              onClick={() => setActivePage('activity')}
            >
              ◷
            </button>

            <div className="topbar-divider" />

            <div className="topbar-account" onMouseEnter={() => { if (!profilePinned) setProfileOpen(true) }} onMouseLeave={() => { if (!profilePinned) setProfileOpen(false) }}>
              <button type="button" className="topbar-user" aria-expanded={profileOpen} onClick={() => { const nextPinned = !profilePinned; setProfilePinned(nextPinned); setProfileOpen(nextPinned) }}>
                <div className="profile-avatar small">{getInitials(user.name)}</div>
                <span>{user.name}</span>
                <span className="user-chevron">⌄</span>
              </button>
              {profileOpen && <div className="account-menu" onMouseEnter={() => setProfileOpen(true)} onMouseLeave={() => { if (!profilePinned) setProfileOpen(false) }}>
                <div className="account-menu-heading"><strong>{user.name}</strong><span>{user.email}</span><small>{roleLabel}</small></div>
                <button type="button" onClick={() => { setActivePage('settings'); setProfileOpen(false); setProfilePinned(false) }}>Account & settings</button>
                <button type="button" className="account-signout" onClick={() => { setProfileOpen(false); setProfilePinned(false); void handleLogout() }}>Sign out <span>↪</span></button>
              </div>}
            </div>
          </div>
        </header>

        <div className="page-container">
          {error && <div className="dashboard-error">{error}</div>}

          {activePage === 'help' ? (
            <section className="help-page">
              <span className="eyebrow">WORKSHOPOS SUPPORT</span>
              <h1>Help centre</h1>
              <p className="page-description">Find your way around the workspace and understand the core workflows.</p>
              <div className="help-page-grid">
                <article><span>01</span><h2>Getting started</h2><p>Start from Overview, create your first work order, then add the people and records your workshop needs.</p><button onClick={() => setActivePage('overview')}>Open overview →</button></article>
                <article><span>02</span><h2>Work orders & tasks</h2><p>Create work orders, assign technicians, break jobs into tasks and follow progress through completion.</p><button onClick={() => setActivePage('work-orders')}>Open work orders →</button></article>
                <article><span>03</span><h2>Inventory & supplies</h2><p>Maintain stock records, record stock movements and review supply requests.</p>{allowedPages.includes('inventory') && <button onClick={() => setActivePage('inventory')}>Open inventory →</button>}</article>
                <article><span>04</span><h2>Team & access</h2><p>Invite staff, manage workshop roles and review the activity history for workspace changes.</p>{allowedPages.includes('team') && <button onClick={() => setActivePage('team')}>Open team →</button>}</article>
              </div>
              <div className="help-contact-note"><strong>Need assistance?</strong><p>Contact your workshop administrator for account access, invitations or workspace permissions.</p></div>
            </section>
          ) : activePage === 'overview' ? (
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
                    onClick={() => setActivePage('work-orders')}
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
                      onClick={() => setActivePage('work-orders')}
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
                                      onClick={() => setActivePage('work-orders')}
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

                  <div className="operational-pulse">
                    {dashboardLoading ? (
                      <div className="pulse-loading">Refreshing operational figures…</div>
                    ) : (
                      <>
                        <div className="pulse-row">
                          <span className="pulse-indicator warning" />
                          <span>Low stock items</span>
                          <strong>{dashboard?.inventory?.lowStock ?? '—'}</strong>
                        </div>
                        <div className="pulse-row">
                          <span className="pulse-indicator danger" />
                          <span>Out of stock</span>
                          <strong>{dashboard?.inventory?.outOfStock ?? '—'}</strong>
                        </div>
                        <div className="pulse-row">
                          <span className="pulse-indicator warning" />
                          <span>Overdue work orders</span>
                          <strong>{overdueWorkOrders}</strong>
                        </div>
                        <div className="pulse-row">
                          <span className="pulse-indicator accent" />
                          <span>Overdue maintenance</span>
                          <strong>{overdueMaintenance}</strong>
                        </div>
                        <div className="pulse-footnote">
                          Operational indicators update with your workshop data.
                        </div>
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
                      id: 'maintenance',
                      icon: '⌁',
                      title: 'Maintenance',
                      desc: 'Monitor asset maintenance',
                    },
                    {
                      id: 'team',
                      icon: '♧',
                      title: 'Team members',
                      desc: 'Manage workshop access',
                    },
                  ].filter((item) => allowedPages.includes(item.id)).map((item) => (
                    <button
                      className="quick-card"
                      key={item.id}
                      onClick={() => setActivePage(item.id)}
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
              workshopId={selectedWorkshop.id}
              role={role}
              onDataChange={() => setWorkOrdersVersion((version) => version + 1)}
            />
          ) : activePage === 'tasks' && selectedWorkshop ? (
            <TasksWorkspace workshopId={selectedWorkshop.id} role={role} />
          ) : activePage === 'calendar' && selectedWorkshop ? (
            <ScheduleWorkspace workshopId={selectedWorkshop.id} />
          ) : activePage === 'reports' ? (
            <ReportsWorkspace dashboard={dashboard} />
          ) : activePage === 'settings' && selectedWorkshop ? (
            <SettingsWorkspace workshopId={selectedWorkshop.id} />
          ) : activePage === 'supply-requests' && selectedWorkshop ? (
            <SupplyRequestsWorkspace workshopId={selectedWorkshop.id} role={role} />
          ) : activePage === 'service-requests' && selectedWorkshop ? (
            <ServiceRequestsWorkspace workshopId={selectedWorkshop.id} role={role} />
          ) : activePage === 'team' && selectedWorkshop ? (
            <TeamManagement workshopId={selectedWorkshop.id} role={role} />
          ) : activePage === 'activity' && selectedWorkshop ? (
            <ActivityHistory workshopId={selectedWorkshop.id} />
          ) : ['inventory', 'customers', 'suppliers', 'assets', 'maintenance'].includes(activePage) && selectedWorkshop ? (
            <OperationsModule workshopId={selectedWorkshop.id} module={activePage} role={role} />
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
                onClick={() => setActivePage('overview')}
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
