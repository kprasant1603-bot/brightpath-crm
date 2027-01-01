import { lazy, Suspense, useState, type ReactNode } from 'react'
import {
  Link,
  Navigate,
  NavLink,
  Outlet,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom'
import './App.css'
import { AuthGate } from './features/auth/AuthGate'
import { AuthProvider } from './features/auth/AuthProvider'
import { useAuth } from './features/auth/authContext'
import type { SessionQuote } from './features/auth/sessionQuote'
import { DashboardPage } from './features/dashboard/DashboardPage'

const LeadsPage = lazy(() =>
  import('./features/leads/LeadsPage').then((module) => ({
    default: module.LeadsPage,
  })),
)
const LeadDetailPage = lazy(() =>
  import('./features/leads/LeadDetailPage').then((module) => ({
    default: module.LeadDetailPage,
  })),
)

const navigation = [
  {
    id: 'overview',
    label: 'Overview',
    icon: 'grid',
    group: 'Workspace',
    path: '/',
  },
  {
    id: 'leads',
    label: 'Leads',
    icon: 'users',
    group: 'Workspace',
    path: '/leads',
  },
  {
    id: 'followups',
    label: 'Follow-ups',
    icon: 'calendar',
    group: 'Workspace',
    path: '/follow-ups',
  },
  {
    id: 'reports',
    label: 'Reports',
    icon: 'chart',
    group: 'Insights',
    path: '/reports',
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: 'settings',
    group: 'Insights',
    path: '/settings',
  },
] as const

type PageId = (typeof navigation)[number]['id']
type IconName =
  | 'grid'
  | 'users'
  | 'calendar'
  | 'chart'
  | 'settings'
  | 'spark'

type PageDetails = {
  eyebrow: string
  title: string
  description: string
}

const pageDetails = {
  overview: {
    eyebrow: 'YOUR WORKSPACE',
    title: 'A better rhythm for every enquiry.',
    description:
      'A thoughtful home for the conversations that bring a student closer to their next step.',
  },
  leads: {
    eyebrow: 'RELATIONSHIPS',
    title: 'Every student story starts somewhere.',
    description:
      'Keep the details, context, and next conversation together as your team gets started.',
  },
  followups: {
    eyebrow: 'THE NEXT STEP',
    title: 'Good conversations deserve a follow-through.',
    description:
      'A clear place for the check-ins and next steps that keep every enquiry moving.',
  },
  reports: {
    eyebrow: 'PLANNED FOR A LATER PHASE',
    title: 'Understand what is moving forward.',
    description: 'Reporting is planned for a later feature. No report numbers are shown yet.',
  },
  settings: {
    eyebrow: 'YOUR WORKSPACE',
    title: 'Make BrightPath work for your team.',
    description:
      'Your profile and workspace preferences will live here as they become available.',
  },
} satisfies Record<PageId, PageDetails>

const iconPaths = {
  grid: (
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
    </>
  ),
  users: (
    <>
      <path d="M16 20v-1.6a3.4 3.4 0 0 0-3.4-3.4H7.4A3.4 3.4 0 0 0 4 18.4V20" />
      <circle cx="10" cy="7.5" r="3.5" />
      <path d="M16 4.2a3.5 3.5 0 0 1 0 6.7M20 20v-1.6a3.4 3.4 0 0 0-2.5-3.3" />
    </>
  ),
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="16" rx="2" />
      <path d="M7.5 3v4M16.5 3v4M3.5 10h17M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01" />
    </>
  ),
  chart: (
    <>
      <path d="M4 20.5h16M6.5 17v-5M12 17V5M17.5 17V9" />
      <circle cx="6.5" cy="10" r="1" />
      <circle cx="12" cy="3.5" r="1" />
      <circle cx="17.5" cy="7.5" r="1" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="m19.4 15 .1.1a1.7 1.7 0 0 1-2.4 2.4l-.1-.1a1.7 1.7 0 0 0-2.9 1.2v.2a1.7 1.7 0 0 1-3.4 0v-.2a1.7 1.7 0 0 0-2.9-1.2l-.1.1a1.7 1.7 0 1 1-2.4-2.4l.1-.1a1.7 1.7 0 0 0-1.2-2.9H4a1.7 1.7 0 0 1 0-3.4h.2a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a1.7 1.7 0 1 1 2.4-2.4l.1.1a1.7 1.7 0 0 0 2.9-1.2V2a1.7 1.7 0 0 1 3.4 0v.2a1.7 1.7 0 0 0 2.9 1.2l.1-.1a1.7 1.7 0 1 1 2.4 2.4l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.2a1.7 1.7 0 0 1 0 3.4h-.2a1.7 1.7 0 0 0-1.2 2.9Z" />
    </>
  ),
  spark: (
    <>
      <path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-2-5.8L4 11l6-2.2L12 3Z" />
      <path d="m19 14 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14Z" />
    </>
  ),
} satisfies Record<IconName, ReactNode>

type IconProps = {
  name: IconName
  className?: string
}

function Icon({ name, className = '' }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.65"
      viewBox="0 0 24 24"
    >
      {iconPaths[name]}
    </svg>
  )
}

type BrandProps = {
  compact?: boolean
}

function Brand({ compact = false }: BrandProps) {
  return (
    <div className={`brand${compact ? ' brand--compact' : ''}`}>
      <span className="brand__mark" aria-hidden="true">
        <span />
        <span />
        <span />
      </span>
      <span className="brand__wordmark">
        brightpath<span className="brand__period">.</span>
        <span className="brand__descriptor">ACADEMY CRM</span>
      </span>
    </div>
  )
}

function Sidebar() {
  return (
    <aside className="sidebar" aria-label="Primary navigation">
      <div className="sidebar__top">
        <Brand />
        <span className="sidebar__edition">WORKSPACE</span>
      </div>

      <nav className="sidebar__nav" aria-label="Main menu">
        {(['Workspace', 'Insights'] as const).map((group) => (
          <div className="nav-group" key={group}>
            <p className="nav-group__label">{group}</p>
            {navigation
              .filter((item) => item.group === group)
              .map((item) => (
                <NavLink
                  className={({ isActive }) =>
                    `nav-link${isActive ? ' nav-link--active' : ''}`
                  }
                  end={item.id === 'overview'}
                  key={item.id}
                  to={item.path}
                >
                  {({ isActive }) => (
                    <>
                      <Icon className="nav-link__icon" name={item.icon} />
                      <span>{item.label}</span>
                      {isActive && (
                        <span
                          className="nav-link__indicator"
                          aria-hidden="true"
                        />
                      )}
                    </>
                  )}
                </NavLink>
              ))}
          </div>
        ))}
      </nav>

      <div className="sidebar__bottom">
        <div className="sidebar-note">
          <span className="sidebar-note__icon">
            <Icon name="spark" />
          </span>
          <p>Made for the moments that move students forward.</p>
        </div>
        <div className="sidebar__foot">
          <span>BRIGHTPATH ACADEMY</span>
          <span>WORKSPACE PREVIEW</span>
        </div>
      </div>
    </aside>
  )
}

function MobileNavigation() {
  return (
    <nav className="mobile-nav" aria-label="Mobile navigation">
      {navigation.map((item) => (
        <NavLink
          className={({ isActive }) =>
            `mobile-nav__item${isActive ? ' mobile-nav__item--active' : ''}`
          }
          end={item.id === 'overview'}
          key={item.id}
          to={item.path}
        >
          <Icon name={item.icon} />
          <span>{item.label}</span>
        </NavLink>
      ))}
    </nav>
  )
}

function JourneyCard({ quote }: { quote: SessionQuote | null }) {
  return (
    <section className="journey-card" aria-labelledby="journey-title">
      <div className="journey-card__copy">
        <span className="journey-card__eyebrow">YOUR DAILY WORKSPACE</span>
        <h2 id="journey-title">
          Make room for
          <br />
          <em>the next step.</em>
        </h2>
        <p>
          Keep today’s priorities close and move each enquiry forward with care.
        </p>
        {quote && (
          <blockquote className="journey-card__quote">
            <p>“{quote.text}”</p>
            <cite>{quote.attribution}</cite>
          </blockquote>
        )}
      </div>

      <aside className="today-focus" aria-labelledby="today-focus-title">
        <div className="today-focus__heading">
          <div>
            <span className="section-kicker">A CLEAR START</span>
            <h3 id="today-focus-title">Today’s Focus</h3>
          </div>
          <span className="today-focus__marker" aria-hidden="true">02</span>
        </div>
        <div className="today-focus__priority">
          <span className="today-focus__number">01</span>
          <div>
            <strong>Review pending follow-ups</strong>
            <span>See what needs your attention next</span>
          </div>
          <Link aria-label="Review follow-ups" to="/follow-ups">→</Link>
        </div>
        <div className="today-focus__priority">
          <span className="today-focus__number">02</span>
          <div>
            <strong>Review active enquiries</strong>
            <span>Pick up where each conversation left off</span>
          </div>
          <Link aria-label="Open leads" to="/leads">→</Link>
        </div>
      </aside>
    </section>
  )
}

type FeaturePageId = Exclude<PageId, 'overview'>

const featureNames = {
  leads: 'Your lead list will live here.',
  followups: 'Your follow-up schedule will live here.',
  reports: 'Reports are planned for a later feature.',
  settings: 'Your workspace preferences will live here.',
} satisfies Record<FeaturePageId, string>

function EmptyFeature({ page }: { page: FeaturePageId }) {
  const navigationItem = navigation.find((item) => item.id === page)

  if (!navigationItem) {
    throw new Error(`Missing navigation entry for page "${page}".`)
  }

  if (page === 'reports') {
    return (
      <section className="feature-empty" aria-labelledby="feature-empty-title">
        <span className="section-kicker">PLANNED FOR A LATER PHASE</span>
        <h2 id="feature-empty-title">Reports are a later feature.</h2>
        <p>No reporting numbers are shown here yet.</p>
      </section>
    )
  }

  return (
    <section className="feature-empty" aria-labelledby="feature-empty-title">
      <span className="feature-empty__icon">
        <Icon name={navigationItem.icon} />
      </span>
      <span className="section-kicker">COMING INTO FOCUS</span>
      <h2 id="feature-empty-title">{featureNames[page]}</h2>
      <p>
        This part of BrightPath will take shape in a later development phase.
        Nothing is connected or stored yet.
      </p>
      <span className="feature-empty__status">
        <span />
        Planned for a later phase
      </span>
    </section>
  )
}

function OverviewPage({ quote }: { quote: SessionQuote | null }) {
  return (
    <>
      <JourneyCard quote={quote} />
      <DashboardPage />
    </>
  )
}

const pageByPath: Record<string, PageId> = {
  '/': 'overview',
  '/leads': 'leads',
  '/follow-ups': 'followups',
  '/reports': 'reports',
  '/settings': 'settings',
}

function PageView({ pageId }: { pageId: PageId }) {
  const { state, sessionQuote } = useAuth()
  const page = pageDetails[pageId]

  return (
    <>
      <section className="page-intro">
        <span className="section-kicker">{page.eyebrow}</span>
        <h1>{page.title}</h1>
        {pageId === 'overview' && state.status === 'ready' && (
          <p className="dashboard-scope">
            {state.profile.role === 'counsellor'
              ? 'Showing: leads you created or are assigned'
              : 'Showing: all active leads'}
          </p>
        )}
        <p>{page.description}</p>
      </section>

      {pageId === 'overview' ? (
        <OverviewPage quote={sessionQuote} />
      ) : pageId === 'leads' ? (
        state.status === 'ready' ? (
          <Suspense
            fallback={
              <p className="lead-list-message" role="status">
                Loading leads…
              </p>
            }
          >
            <LeadsPage role={state.profile.role as 'admin' | 'manager' | 'counsellor'} />
          </Suspense>
        ) : null
      ) : (
        <>
          <EmptyFeature page={pageId} />
          <footer className="page-footer">
            <span>BRIGHTPATH CRM</span>
            <span>A clearer path, together.</span>
          </footer>
        </>
      )}
    </>
  )
}

function LeadDetailRoute() {
  const { state } = useAuth()

  if (state.status !== 'ready') {
    return null
  }

  return (
    <Suspense
      fallback={
        <p className="lead-list-message" role="status">
          Loading lead details…
        </p>
      }
    >
      <LeadDetailPage
        role={state.profile.role as 'admin' | 'manager' | 'counsellor'}
      />
    </Suspense>
  )
}

function AppLayout() {
  const location = useLocation()
  const { state, signOut } = useAuth()
  const [signOutFailed, setSignOutFailed] = useState(false)
  const activePage =
    location.pathname.startsWith('/leads/') ? 'leads' : pageByPath[location.pathname] ?? 'overview'
  const activeNavigation = navigation.find((item) => item.id === activePage)

  if (state.status !== 'ready') {
    throw new Error('Authenticated routes require a verified active profile.')
  }

  if (!activeNavigation) {
    throw new Error(`Missing navigation entry for page "${activePage}".`)
  }

  async function handleSignOut() {
    try {
      setSignOutFailed(!(await signOut()))
    } catch {
      setSignOutFailed(true)
    }
  }

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="main-panel">
        <header className="topbar">
          <div className="topbar__mobile-brand">
            <Brand compact />
          </div>
          <div className="breadcrumb" aria-label="Breadcrumb">
            <span>Workspace</span>
            <span className="breadcrumb__slash">/</span>
            <span className="breadcrumb__current">
              {activeNavigation.label}
            </span>
          </div>
          <div className="topbar__account">
            <div className="topbar__identity">
              <span>{state.user.email}</span>
              <span>
                {state.profile.role === 'admin'
                  ? 'Admin'
                  : state.profile.role === 'manager'
                    ? 'Manager'
                    : 'Counsellor'}
              </span>
            </div>
            <button
              className="topbar__sign-out"
              onClick={handleSignOut}
              type="button"
            >
              Sign out
            </button>
          </div>
        </header>

        {signOutFailed && (
          <p className="auth-inline-error" role="alert">
            Sign-out failed. Try again.
          </p>
        )}
        <div className="page-content" key={activePage}>
          <Outlet />
        </div>
      </main>
      <MobileNavigation />
    </div>
  )
}

function App() {
  return (
    <AuthProvider>
      <AuthGate>
        <Routes>
          <Route element={<AppLayout />}>
            <Route element={<PageView pageId="overview" />} index />
            <Route element={<PageView pageId="leads" />} path="leads" />
            <Route
              element={<LeadDetailRoute />}
              path="leads/:leadId"
            />
            <Route element={<PageView pageId="followups" />} path="follow-ups" />
            <Route element={<PageView pageId="reports" />} path="reports" />
            <Route element={<PageView pageId="settings" />} path="settings" />
          </Route>
          <Route element={<Navigate replace to="/" />} path="*" />
        </Routes>
      </AuthGate>
    </AuthProvider>
  )
}

export default App
