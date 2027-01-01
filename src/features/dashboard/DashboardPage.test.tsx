import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DashboardPage } from './DashboardPage'

const dashboardMocks = vi.hoisted(() => ({
  fetchDashboardTotal: vi.fn(),
  fetchDashboardStageCount: vi.fn(),
  fetchDashboardSourceSummary: vi.fn(),
  fetchDashboardOverdueCount: vi.fn(),
  fetchDashboardRecentLeads: vi.fn(),
  fetchDashboardUpcomingFollowUps: vi.fn(),
}))

vi.mock('./dashboardService', () => ({
  dashboardStages: [
    'new',
    'contacted',
    'counselling_done',
    'campus_visit',
    'applied',
    'enrolled',
    'lost',
  ],
  ...dashboardMocks,
}))

function renderDashboard() {
  return render(
    <MemoryRouter>
      <DashboardPage />
    </MemoryRouter>,
  )
}

function setSuccessfulDashboard() {
  dashboardMocks.fetchDashboardTotal.mockResolvedValue(5)
  dashboardMocks.fetchDashboardStageCount.mockImplementation(
    async (stage: string) => (stage === 'enrolled' ? 2 : stage === 'new' ? 1 : 0),
  )
  dashboardMocks.fetchDashboardSourceSummary.mockResolvedValue([
    { id: 'fictional-source', label: 'Website', count: 5 },
    { id: null, label: 'No source', count: 0 },
    { id: null, label: 'Other or unavailable source', count: 0 },
  ])
  dashboardMocks.fetchDashboardOverdueCount.mockResolvedValue(1)
  dashboardMocks.fetchDashboardRecentLeads.mockResolvedValue([
    {
      id: 'fictional-lead-id',
      full_name: 'Fictional Student',
      stage_code: 'new',
      created_at: '2026-10-31T12:00:00.000Z',
    },
  ])
  dashboardMocks.fetchDashboardUpcomingFollowUps.mockResolvedValue([
    {
      id: 'fictional-follow-up-id',
      title: 'Fictional course check-in',
      due_at: '2026-11-01T12:00:00.000Z',
      leads: { id: 'fictional-follow-up-lead', full_name: 'Fictional Student Two' },
    },
  ])
}

describe('DashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setSuccessfulDashboard()
  })

  it('renders the role-scoped dashboard data and links to lead details', async () => {
    renderDashboard()

    expect(await screen.findByText('40.0%')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Total leads' })).toHaveTextContent(
      '5',
    )
    expect(screen.getByRole('region', { name: 'New leads' })).toHaveTextContent(
      '1',
    )
    expect(
      screen.getByRole('region', { name: 'Enrolled leads' }),
    ).toHaveTextContent('2')
    expect(
      screen.getByRole('region', { name: 'Overdue follow-ups' }),
    ).toHaveTextContent('1')
    expect(
      within(screen.getByRole('region', { name: 'The latest leads' })).getByRole(
        'link',
        { name: /Fictional Student/ },
      ),
    ).toHaveAttribute('href', '/leads/fictional-lead-id')
    expect(
      screen.getByRole('link', { name: /Fictional course check-in/ }),
    ).toHaveAttribute('href', '/leads/fictional-follow-up-lead')
    expect(
      screen.getByRole('button', { name: 'Refresh' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/Updated at/)).toBeInTheDocument()
  })

  it('surfaces a failed count as an error instead of displaying zero or raw database text', async () => {
    dashboardMocks.fetchDashboardTotal.mockRejectedValue(
      new Error('fictional raw database failure'),
    )

    renderDashboard()

    expect(
      await screen.findByText('Total leads could not be loaded.'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Conversion rate could not be loaded.'),
    ).toBeInTheDocument()
    expect(
      screen.queryByText('fictional raw database failure'),
    ).not.toBeInTheDocument()
  })

  it('shows a dash for conversion when there are no active leads', async () => {
    dashboardMocks.fetchDashboardTotal.mockResolvedValue(0)
    dashboardMocks.fetchDashboardStageCount.mockResolvedValue(0)
    dashboardMocks.fetchDashboardSourceSummary.mockResolvedValue([
      { id: null, label: 'No source', count: 0 },
      { id: null, label: 'Other or unavailable source', count: 0 },
    ])

    renderDashboard()

    const conversionTile = screen.getByRole('region', {
      name: 'Enrolled conversion rate',
    })
    expect(await within(conversionTile).findByText('—')).toBeInTheDocument()
    expect(within(conversionTile).queryByText(/NaN|Infinity|0\.0%/)).toBeNull()
  })

  it('reloads only after the user selects Refresh', async () => {
    const user = userEvent.setup()
    renderDashboard()

    await screen.findByText(/Updated at/)
    expect(dashboardMocks.fetchDashboardTotal).toHaveBeenCalledTimes(1)

    await user.click(screen.getByRole('button', { name: 'Refresh' }))
    await screen.findByText(/Updated at/)

    expect(dashboardMocks.fetchDashboardTotal).toHaveBeenCalledTimes(2)
  })
})
