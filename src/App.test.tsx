import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import App from './App'

const authMock = vi.hoisted(() => ({
  state: {
    status: 'ready',
    profile: {
      display_name: 'Fictional Test Admin',
      role: 'admin',
    },
    user: { id: 'fictional-admin-id', email: 'phase3-admin@example.test' },
  },
  sessionQuote: {
    text: 'Progress often begins with one patient question.',
    attribution: 'A mentor’s note',
  },
  signIn: vi.fn(async () => true),
  signOut: vi.fn(async () => true),
}))

vi.mock('./features/auth/authContext', () => ({
  useAuth: () => authMock,
}))

vi.mock('./features/auth/AuthProvider', () => ({
  AuthProvider: ({ children }: { children: ReactNode }) => children,
}))

vi.mock('./features/leads/LeadsPage', () => ({
  LeadsPage: () => <h2>Fictional lead management test view</h2>,
}))

vi.mock('./features/leads/LeadDetailPage', () => ({
  LeadDetailPage: () => <h2>Fictional lead detail test view</h2>,
}))

vi.mock('./features/dashboard/DashboardPage', () => ({
  DashboardPage: () => <section aria-label="Fictional dashboard">Dashboard</section>,
}))

function renderApp(initialPath = '/') {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <App />
    </MemoryRouter>,
  )
}

describe('application routes', () => {
  it('renders the overview and navigates to each workspace view', async () => {
    const user = userEvent.setup()
    renderApp()

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'A better rhythm for every enquiry.',
      }),
    ).toBeInTheDocument()
    expect(screen.getByText('phase3-admin@example.test')).toBeInTheDocument()
    expect(screen.getByText('Admin')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Today’s Focus' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Showing: all active leads')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Fictional dashboard' })).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Review follow-ups' }),
    ).toHaveAttribute('href', '/follow-ups')
    expect(
      screen.getByText('“Progress often begins with one patient question.”'),
    ).toBeInTheDocument()
    expect(screen.getByText('A mentor’s note')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open leads' })).toHaveAttribute(
      'href',
      '/leads',
    )
    expect(
      screen.queryByText('Your workspace is being prepared'),
    ).not.toBeInTheDocument()
    expect(screen.queryByText('Getting started')).not.toBeInTheDocument()
    expect(screen.queryByText('Recent activity')).not.toBeInTheDocument()

    const mainNavigation = within(
      screen.getByRole('navigation', { name: 'Main menu' }),
    )

    const views = [
      {
        label: 'Leads',
        path: '/leads',
        heading: 'Every student story starts somewhere.',
      },
      {
        label: 'Follow-ups',
        path: '/follow-ups',
        heading: 'Good conversations deserve a follow-through.',
      },
      {
        label: 'Reports',
        path: '/reports',
        heading: 'Understand what is moving forward.',
      },
      {
        label: 'Settings',
        path: '/settings',
        heading: 'Make BrightPath work for your team.',
      },
      {
        label: 'Overview',
        path: '/',
        heading: 'A better rhythm for every enquiry.',
      },
    ]

    for (const view of views) {
      const link = mainNavigation.getByRole('link', { name: view.label })

      expect(link).toHaveAttribute('href', view.path)
      await user.click(link)
      expect(
        screen.getByRole('heading', { level: 1, name: view.heading }),
      ).toBeInTheDocument()
      expect(link).toHaveAttribute('aria-current', 'page')
    }
  })

  it('renders the selected view when its URL is opened directly', () => {
    renderApp('/follow-ups')

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Good conversations deserve a follow-through.',
      }),
    ).toBeInTheDocument()
    expect(
      within(
        screen.getByRole('navigation', { name: 'Main menu' }),
      ).getByRole('link', { name: 'Follow-ups' }),
    ).toHaveAttribute('aria-current', 'page')
  })

  it('shows the counsellor-specific lead scope on Overview', () => {
    authMock.state.profile.role = 'counsellor'
    renderApp()

    expect(
      screen.getByText('Showing: leads you created or are assigned'),
    ).toBeInTheDocument()

    authMock.state.profile.role = 'admin'
  })

  it('renders the lead detail route and keeps Leads navigation active', async () => {
    renderApp('/leads/fictional-lead-id')

    expect(
      await screen.findByRole('heading', {
        name: 'Fictional lead detail test view',
      }),
    ).toBeInTheDocument()
    expect(
      within(
        screen.getByRole('navigation', { name: 'Main menu' }),
      ).getByRole('link', { name: 'Leads' }),
    ).toHaveAttribute('aria-current', 'page')
  })

  it('redirects unknown routes to the overview', () => {
    renderApp('/not-a-page')

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'A better rhythm for every enquiry.',
      }),
    ).toBeInTheDocument()
  })
})
