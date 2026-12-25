import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { LeadDetailPage } from './LeadDetailPage'
import type {
  Activity,
  FollowUp,
  Lead,
  LeadNote,
  LeadStatusHistory,
} from './leadService'

const serviceMocks = vi.hoisted(() => ({
  createFollowUp: vi.fn(),
  createLeadActivity: vi.fn(),
  createLeadNote: vi.fn(),
  fetchLeadDetail: vi.fn(),
  updateFollowUp: vi.fn(),
  assignLead: vi.fn(),
  fetchLeadLookups: vi.fn(),
}))

vi.mock('./leadService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./leadService')>()
  return {
    ...actual,
    createFollowUp: serviceMocks.createFollowUp,
    createLeadActivity: serviceMocks.createLeadActivity,
    createLeadNote: serviceMocks.createLeadNote,
    fetchLeadDetail: serviceMocks.fetchLeadDetail,
    updateFollowUp: serviceMocks.updateFollowUp,
    assignLead: serviceMocks.assignLead,
    fetchLeadLookups: serviceMocks.fetchLeadLookups,
  }
})

const lead: Lead = {
  archived_at: null,
  assigned_to: null,
  campaign_name: null,
  consent_at: null,
  consent_given: null,
  consent_source: null,
  course_id: null,
  created_at: '2026-01-01T00:00:00.000Z',
  created_by: 'fictional-counsellor-id',
  email: 'fictional-lead@example.test',
  enrolled_at: null,
  full_name: 'Fictional Detail Lead',
  id: 'fictional-lead-id',
  lost_note: null,
  lost_reason: null,
  phone_e164: '+919876543210',
  source_id: null,
  stage_code: 'new',
  updated_at: '2026-01-01T00:00:00.000Z',
  utm_campaign: null,
  utm_content: null,
  utm_medium: null,
  utm_source: null,
  utm_term: null,
}

const followUp: FollowUp = {
  completed_at: null,
  created_at: '2026-11-15T10:00:00.000Z',
  created_by: 'fictional-counsellor-id',
  details: null,
  due_at: '2026-11-20T10:00:00.000Z',
  id: 'fictional-follow-up-id',
  lead_id: lead.id,
  outcome: null,
  reschedule_count: 2,
  status: 'pending',
  title: 'Call about the fictional course',
  updated_at: '2026-11-15T10:00:00.000Z',
}

const note: LeadNote = {
  body: 'Fictional note',
  created_at: '2026-11-16T10:00:00.000Z',
  created_by: 'fictional-counsellor-id',
  id: 'aaa-fictional-note-id',
  lead_id: lead.id,
}

const activity: Activity = {
  created_at: '2026-11-16T10:00:00.000Z',
  created_by: 'fictional-counsellor-id',
  id: 'zzz-fictional-activity-id',
  lead_id: lead.id,
  occurred_at: '2026-11-16T10:00:00.000Z',
  summary: 'Fictional activity',
}

const statusHistory: LeadStatusHistory = {
  changed_at: '2026-11-17T10:00:00.000Z',
  changed_by: 'fictional-counsellor-id',
  id: 'fictional-stage-id',
  lead_id: lead.id,
  new_stage_code: 'contacted',
  previous_stage_code: 'new',
}

function detail(overrides: { archived?: boolean } = {}) {
  return {
    lead: overrides.archived
      ? { ...lead, archived_at: '2026-11-16T11:00:00.000Z' }
      : lead,
    followUps: [followUp],
    notes: [note],
    activities: [activity],
    statusHistory: [statusHistory],
    assignmentHistory: [],
  }
}

function renderDetail(role: 'admin' | 'manager' | 'counsellor' = 'manager') {
  return render(
    <MemoryRouter initialEntries={[`/leads/${lead.id}`]}>
      <Routes>
        <Route
          element={<LeadDetailPage role={role} />}
          path="/leads/:leadId"
        />
      </Routes>
    </MemoryRouter>,
  )
}

describe('LeadDetailPage', () => {
  beforeEach(() => {
    serviceMocks.fetchLeadDetail.mockReset()
    serviceMocks.fetchLeadDetail.mockResolvedValue(detail())
    serviceMocks.createFollowUp.mockReset()
    serviceMocks.createFollowUp.mockResolvedValue(followUp)
    serviceMocks.createLeadActivity.mockReset()
    serviceMocks.createLeadActivity.mockResolvedValue(activity)
    serviceMocks.createLeadNote.mockReset()
    serviceMocks.createLeadNote.mockResolvedValue(note)
    serviceMocks.updateFollowUp.mockReset()
    serviceMocks.updateFollowUp.mockResolvedValue(followUp)
    serviceMocks.assignLead.mockReset()
    serviceMocks.assignLead.mockResolvedValue(undefined)
    serviceMocks.fetchLeadLookups.mockReset()
    serviceMocks.fetchLeadLookups.mockResolvedValue({
      courses: [],
      sources: [],
      counsellors: [
        {
          id: 'fictional-active-id',
          display_name: 'Fictional Active',
          is_active: true,
          role: 'counsellor',
        },
      ],
    })
  })

  it('labels timeline entries and sorts newest first with descending ID ties', async () => {
    renderDetail()

    const timeline = await screen.findByRole('list', { name: 'Lead timeline' })
    const entries = within(timeline).getAllByRole('listitem')
    expect(entries).toHaveLength(4)
    expect(entries.map((entry) => entry.textContent)).toEqual([
      expect.stringContaining('Stage change'),
      expect.stringContaining('Activity'),
      expect.stringContaining('Note'),
      expect.stringContaining('Follow-up'),
    ])
    expect(
      entries.map((entry) => entry.querySelector('time')?.dateTime),
    ).toEqual([
      '2026-11-17T10:00:00.000Z',
      '2026-11-16T10:00:00.000Z',
      '2026-11-16T10:00:00.000Z',
      '2026-11-15T10:00:00.000Z',
    ])
    expect(timeline).toHaveTextContent('New → Contacted')
    expect(within(timeline).getByText('Fictional note')).toBeInTheDocument()
    expect(within(timeline).getByText('Fictional activity')).toBeInTheDocument()
  })

  it('creates a follow-up without asking for an outcome and converts browser local time', async () => {
    const user = userEvent.setup()
    renderDetail()
    await user.click(await screen.findByRole('button', { name: 'New follow-up' }))
    await user.type(screen.getByLabelText('Title'), 'Another fictional check-in')
    await user.type(
      screen.getByLabelText(/Due date and time/),
      '2026-11-21T14:30',
    )

    expect(screen.queryByLabelText('Completion outcome')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Create follow-up' }))

    expect(serviceMocks.createFollowUp).toHaveBeenCalledWith({
      lead_id: lead.id,
      title: 'Another fictional check-in',
      details: null,
      due_at: new Date('2026-11-21T14:30').toISOString(),
    })
  })

  it('updates only changed follow-up fields when editing a title', async () => {
    const user = userEvent.setup()
    renderDetail()
    await user.click(
      await screen.findByRole('button', { name: 'Edit / reschedule' }),
    )
    const editForm = screen.getByRole('button', { name: 'Save follow-up' })
      .closest('form')
    expect(editForm).not.toBeNull()
    await user.clear(within(editForm as HTMLElement).getByLabelText('Title'))
    await user.type(
      within(editForm as HTMLElement).getByLabelText('Title'),
      'Updated fictional title',
    )
    await user.click(screen.getByRole('button', { name: 'Save follow-up' }))

    expect(serviceMocks.updateFollowUp).toHaveBeenCalledWith(
      followUp.id,
      { title: 'Updated fictional title' },
    )
    expect(serviceMocks.updateFollowUp.mock.calls[0]?.[1]).not.toHaveProperty(
      'due_at',
    )
    expect(serviceMocks.updateFollowUp.mock.calls[0]?.[1]).not.toHaveProperty(
      'reschedule_count',
    )
  })

  it('requires an outcome only when completing a follow-up', async () => {
    const user = userEvent.setup()
    renderDetail()
    await user.click(await screen.findByRole('button', { name: 'Complete' }))
    const outcome = screen.getByLabelText('Completion outcome')
    expect(outcome).toBeRequired()
    await user.type(outcome, 'Fictional outcome recorded')
    await user.click(screen.getByRole('button', { name: 'Complete follow-up' }))

    expect(serviceMocks.updateFollowUp).toHaveBeenCalledWith(followUp.id, {
      status: 'completed',
      outcome: 'Fictional outcome recorded',
    })
  })

  it('offers add actions on archived leads only for roles allowed by parent-lead RLS', async () => {
    serviceMocks.fetchLeadDetail.mockResolvedValue(detail({ archived: true }))
    renderDetail('counsellor')
    expect(await screen.findByText('Archived')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add note' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add activity' })).not.toBeInTheDocument()

    serviceMocks.fetchLeadDetail.mockResolvedValue(detail({ archived: true }))
    renderDetail('admin')
    expect(await screen.findByRole('button', { name: 'Add note' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add activity' })).toBeInTheDocument()
  })

  it('assigns from detail only for active counsellors and manager/admin roles', async () => {
    const user = userEvent.setup()
    renderDetail('manager')
    const select = await screen.findByLabelText('Assign lead')
    await user.selectOptions(select, 'fictional-active-id')

    expect(serviceMocks.assignLead).toHaveBeenCalledWith(
      lead.id,
      'fictional-active-id',
    )
  })

  it('hides the detail assignment control for counsellors and archived leads', async () => {
    renderDetail('counsellor')
    expect(await screen.findByText('Fictional Detail Lead')).toBeInTheDocument()
    expect(screen.queryByLabelText('Assign lead')).not.toBeInTheDocument()

    cleanup()
    serviceMocks.fetchLeadDetail.mockResolvedValue(detail({ archived: true }))
    renderDetail('manager')
    expect(await screen.findByText('Archived')).toBeInTheDocument()
    expect(screen.queryByLabelText('Assign lead')).not.toBeInTheDocument()
  })
})
