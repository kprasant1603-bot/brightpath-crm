import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { AppRole } from '../auth/authContext'
import {
  createFollowUp,
  createLeadActivity,
  createLeadNote,
  fetchLeadDetail,
  fetchLeadLookups,
  assignLead,
  profileLabel,
  updateFollowUp,
  type FollowUp,
  type FollowUpUpdateInput,
  type Lead,
} from './leadService'
import { isoToLocalDateTime, localDateTimeToIso } from './dateTime'

const stageLabels: Record<string, string> = {
  new: 'New',
  contacted: 'Contacted',
  counselling_done: 'Counselling/Demo Done',
  campus_visit: 'Campus Visit',
  applied: 'Applied',
  enrolled: 'Enrolled',
  lost: 'Lost',
}

type TimelineEntry = {
  id: string
  timestamp: string
  type:
    | 'activity'
    | 'follow-up'
    | 'note'
    | 'stage-change'
    | 'assignment-change'
  label: string
  description: string
}

function makeTimeline(
  detail: Awaited<ReturnType<typeof fetchLeadDetail>>,
): TimelineEntry[] {
  return [
    ...detail.activities.map((activity) => ({
      id: activity.id,
      timestamp: activity.occurred_at,
      type: 'activity' as const,
      label: 'Activity',
      description: activity.summary,
    })),
    ...detail.followUps.map((followUp) => ({
      id: followUp.id,
      timestamp: followUp.created_at,
      type: 'follow-up' as const,
      label: 'Follow-up',
      description: `${followUp.title} · ${followUp.status}`,
    })),
    ...detail.notes.map((note) => ({
      id: note.id,
      timestamp: note.created_at,
      type: 'note' as const,
      label: 'Note',
      description: note.body,
    })),
    ...detail.statusHistory.map((status) => ({
      id: status.id,
      timestamp: status.changed_at,
      type: 'stage-change' as const,
      label: 'Stage change',
      description: `${status.previous_stage_code ? `${stageLabels[status.previous_stage_code] ?? status.previous_stage_code} → ` : ''}${stageLabels[status.new_stage_code] ?? status.new_stage_code}`,
    })),
    ...detail.assignmentHistory.map((assignment) => ({
      id: assignment.id,
      timestamp: assignment.changed_at,
      type: 'assignment-change' as const,
      label: 'Assignment change',
      description: `${assignment.previousAssigneeName} → ${assignment.newAssigneeName}${assignment.changedByName ? ` (by ${assignment.changedByName})` : ''}`,
    })),
  ].sort(
    (left, right) =>
      right.timestamp.localeCompare(left.timestamp) ||
      right.id.localeCompare(left.id),
  )
}

function formatTimestamp(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

function roleCanAddToArchivedLead(role: AppRole) {
  return role === 'manager' || role === 'admin'
}

function changedFollowUpFields(
  followUp: FollowUp,
  values: { title: string; details: string; dueAt: string },
): FollowUpUpdateInput {
  const changes: FollowUpUpdateInput = {}
  const title = values.title.trim()
  const details = values.details.trim() || null

  if (title !== followUp.title) {
    changes.title = title
  }
  if (details !== followUp.details) {
    changes.details = details
  }
  if (values.dueAt !== isoToLocalDateTime(followUp.due_at)) {
    changes.due_at = localDateTimeToIso(values.dueAt)
  }
  return changes
}

export function LeadDetailPage({ role }: { role: AppRole }) {
  const { leadId = '' } = useParams()
  const [detail, setDetail] =
    useState<Awaited<ReturnType<typeof fetchLeadDetail>> | null>(null)
  const [loadError, setLoadError] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [loadedLeadId, setLoadedLeadId] = useState('')
  const [form, setForm] = useState<'activity' | 'note' | 'follow-up' | null>(
    null,
  )
  const [activitySummary, setActivitySummary] = useState('')
  const [noteBody, setNoteBody] = useState('')
  const [followUpTitle, setFollowUpTitle] = useState('')
  const [followUpDetails, setFollowUpDetails] = useState('')
  const [followUpDueAt, setFollowUpDueAt] = useState('')
  const [editingFollowUp, setEditingFollowUp] = useState<FollowUp | null>(null)
  const [completionFollowUp, setCompletionFollowUp] =
    useState<FollowUp | null>(null)
  const [completionOutcome, setCompletionOutcome] = useState('')
  const [error, setError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [counsellors, setCounsellors] = useState<
    Awaited<ReturnType<typeof fetchLeadLookups>>['counsellors']
  >([])
  const [isAssigning, setIsAssigning] = useState(false)
  const load = useCallback(async () => {
    try {
      const result = await fetchLeadDetail(leadId, role)
      setDetail(result)
      setLoadedLeadId(leadId)
      setLoadError('')
    } catch {
      setLoadedLeadId(leadId)
      setLoadError('Lead details could not be loaded. Try again.')
    } finally {
      setIsLoading(false)
    }
  }, [leadId, role])

  useEffect(() => {
    let isCurrent = true
    fetchLeadDetail(leadId, role)
      .then((result) => {
        if (isCurrent) {
          setDetail(result)
          setLoadedLeadId(leadId)
          setLoadError('')
        }
      })
      .catch(() => {
        if (isCurrent) {
          setLoadedLeadId(leadId)
          setLoadError('Lead details could not be loaded. Try again.')
        }
      })
      .finally(() => {
        if (isCurrent) {
          setIsLoading(false)
        }
      })
    return () => {
      isCurrent = false
    }
  }, [leadId, role])

  useEffect(() => {
    if (role !== 'manager' && role !== 'admin') {
      return
    }
    let isCurrent = true
    void fetchLeadLookups(true)
      .then((lookups) => {
        if (isCurrent) setCounsellors(lookups.counsellors)
      })
      .catch(() => {
        if (isCurrent) setCounsellors([])
      })
    return () => {
      isCurrent = false
    }
  }, [role])

  const timeline = useMemo(
    () => (detail ? makeTimeline(detail) : []),
    [detail],
  )

  async function submit(
    event: FormEvent<HTMLFormElement>,
    operation: () => Promise<unknown>,
  ) {
    event.preventDefault()
    setIsSaving(true)
    setError('')
    try {
      await operation()
      setForm(null)
      setEditingFollowUp(null)
      setCompletionFollowUp(null)
      setCompletionOutcome('')
      setActivitySummary('')
      setNoteBody('')
      setFollowUpTitle('')
      setFollowUpDetails('')
      setFollowUpDueAt('')
      await load()
    } catch (operationError) {
      setError(
        operationError instanceof Error
          ? operationError.message
          : 'The change could not be saved. Try again.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  async function handleFollowUpUpdate(
    followUp: FollowUp,
    changes: FollowUpUpdateInput,
  ) {
    setError('')
    setIsSaving(true)
    try {
      await updateFollowUp(followUp.id, changes)
      await load()
    } catch (operationError) {
      setError(
        operationError instanceof Error
          ? operationError.message
          : 'The change could not be saved. Try again.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  async function handleAssign(assigneeId: string) {
    if (!detail?.lead) return
    setIsAssigning(true)
    setError('')
    try {
      await assignLead(detail.lead.id, assigneeId)
      await load()
    } catch (operationError) {
      setError(
        operationError instanceof Error
          ? operationError.message
          : 'Lead could not be assigned. Try again.',
      )
    } finally {
      setIsAssigning(false)
    }
  }

  if (isLoading || loadedLeadId !== leadId) {
    return (
      <p className="lead-list-message" role="status">
        Loading lead details…
      </p>
    )
  }
  if (loadError) {
    return (
      <section className="lead-detail-card">
        <p className="lead-error" role="alert">{loadError}</p>
        <button className="lead-secondary-button" onClick={() => void load()} type="button">
          Retry
        </button>
      </section>
    )
  }
  if (!detail?.lead) {
    return (
      <section className="lead-detail-card">
        <p role="status">This lead is unavailable or you do not have access.</p>
        <Link className="lead-text-button" to="/leads">Back to leads</Link>
      </section>
    )
  }

  const lead: Lead = detail.lead
  const canAddActions =
    !lead.archived_at || roleCanAddToArchivedLead(role)

  return (
    <section className="lead-detail">
      <div className="lead-detail-heading">
        <div>
          <Link className="lead-text-button" to="/leads">← Back to leads</Link>
          <p className="section-kicker">LEAD DETAILS</p>
          <h1>{lead.full_name}</h1>
          <p>{lead.email || lead.phone_e164}</p>
        </div>
        <div className="lead-detail-stage">
          <span>{stageLabels[lead.stage_code] ?? lead.stage_code}</span>
          {lead.archived_at && <span>Archived</span>}
        </div>
        {(role === 'manager' || role === 'admin') && !lead.archived_at && (
          <label className="lead-detail-assignee">
            Assignee
            <select
              aria-label="Assign lead"
              disabled={isAssigning}
              onChange={(event) => {
                if (event.target.value) void handleAssign(event.target.value)
              }}
              value=""
            >
              <option value="">Choose active counsellor</option>
              {counsellors
                .filter((counsellor) => counsellor.is_active)
                .map((counsellor) => (
                  <option
                    disabled={counsellor.id === lead.assigned_to}
                    key={counsellor.id}
                    value={counsellor.id}
                  >
                    {profileLabel(counsellor.display_name)}
                    {counsellor.id === lead.assigned_to ? ' (Current)' : ''}
                  </option>
                ))}
            </select>
          </label>
        )}
      </div>

      <div className="lead-detail-grid">
        <section className="lead-detail-card" aria-labelledby="timeline-heading">
          <div className="lead-detail-card-heading">
            <div>
              <span className="section-kicker">LEAD HISTORY</span>
              <h2 id="timeline-heading">Timeline</h2>
            </div>
            {canAddActions && (
              <div className="lead-detail-actions">
                <button className="lead-secondary-button" onClick={() => setForm('activity')} type="button">
                  Add activity
                </button>
                <button className="lead-secondary-button" onClick={() => setForm('note')} type="button">
                  Add note
                </button>
                <button className="lead-primary-button" onClick={() => setForm('follow-up')} type="button">
                  New follow-up
                </button>
              </div>
            )}
          </div>

          {lead.archived_at && !canAddActions && (
            <p className="lead-detail-readonly">
              This archived lead is read-only for your role.
            </p>
          )}
          {error && <p className="lead-error" role="alert">{error}</p>}

          {form === 'activity' && (
            <form
              className="lead-detail-form"
              onSubmit={(event) =>
                void submit(event, () =>
                  createLeadActivity(lead.id, activitySummary.trim()),
                )
              }
            >
              <label>
                Activity summary
                <textarea
                  onChange={(event) => setActivitySummary(event.target.value)}
                  required
                  rows={3}
                  value={activitySummary}
                />
              </label>
              <div className="lead-form-actions">
                <button className="lead-secondary-button" onClick={() => setForm(null)} type="button">Cancel</button>
                <button className="lead-primary-button" disabled={isSaving} type="submit">
                  {isSaving ? 'Saving…' : 'Add activity'}
                </button>
              </div>
            </form>
          )}

          {form === 'note' && (
            <form
              className="lead-detail-form"
              onSubmit={(event) =>
                void submit(event, () => createLeadNote(lead.id, noteBody.trim()))
              }
            >
              <label>
                Note
                <textarea
                  onChange={(event) => setNoteBody(event.target.value)}
                  required
                  rows={3}
                  value={noteBody}
                />
              </label>
              <div className="lead-form-actions">
                <button className="lead-secondary-button" onClick={() => setForm(null)} type="button">Cancel</button>
                <button className="lead-primary-button" disabled={isSaving} type="submit">
                  {isSaving ? 'Saving…' : 'Add note'}
                </button>
              </div>
            </form>
          )}

          {form === 'follow-up' && (
            <form
              className="lead-detail-form"
              onSubmit={(event) =>
                void submit(event, () =>
                  createFollowUp({
                    lead_id: lead.id,
                    title: followUpTitle.trim(),
                    details: followUpDetails.trim() || null,
                    due_at: localDateTimeToIso(followUpDueAt),
                  }),
                )
              }
            >
              <label>
                Title
                <input
                  onChange={(event) => setFollowUpTitle(event.target.value)}
                  required
                  value={followUpTitle}
                />
              </label>
              <label>
                Due date and time
                <input
                  onChange={(event) => setFollowUpDueAt(event.target.value)}
                  required
                  type="datetime-local"
                  value={followUpDueAt}
                />
                <small>Entered in your local time zone.</small>
              </label>
              <label>
                Details (optional)
                <textarea
                  onChange={(event) => setFollowUpDetails(event.target.value)}
                  rows={2}
                  value={followUpDetails}
                />
              </label>
              <div className="lead-form-actions">
                <button className="lead-secondary-button" onClick={() => setForm(null)} type="button">Cancel</button>
                <button className="lead-primary-button" disabled={isSaving} type="submit">
                  {isSaving ? 'Saving…' : 'Create follow-up'}
                </button>
              </div>
            </form>
          )}

          {timeline.length === 0 ? (
            <p className="lead-list-message">No timeline entries yet.</p>
          ) : (
            <ol aria-label="Lead timeline" className="lead-timeline">
              {timeline.map((entry) => (
                <li className={`lead-timeline-entry lead-timeline-entry--${entry.type}`} key={`${entry.type}-${entry.id}`}>
                  <div className="lead-timeline-entry-heading">
                    <strong>{entry.label}</strong>
                    <time dateTime={entry.timestamp}>{formatTimestamp(entry.timestamp)}</time>
                  </div>
                  <p>{entry.description}</p>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="lead-detail-card" aria-labelledby="followups-heading">
          <span className="section-kicker">NEXT STEPS</span>
          <h2 id="followups-heading">Follow-ups</h2>
          {detail.followUps.length === 0 ? (
            <p className="lead-list-message">No follow-ups yet.</p>
          ) : (
            <ul className="lead-follow-up-list">
              {detail.followUps.map((followUp) => (
                <li key={followUp.id}>
                  <div className="lead-follow-up-heading">
                    <strong>{followUp.title}</strong>
                    <span>{followUp.status}</span>
                  </div>
                  <p>Due {formatTimestamp(followUp.due_at)}</p>
                  {followUp.details && <p>{followUp.details}</p>}
                  {followUp.outcome && <p>Outcome: {followUp.outcome}</p>}
                  {canAddActions && followUp.status === 'pending' && (
                    <div className="lead-detail-actions">
                      <button
                        className="lead-text-button"
                        onClick={() => {
                          setEditingFollowUp(followUp)
                          setFollowUpTitle(followUp.title)
                          setFollowUpDetails(followUp.details ?? '')
                          setFollowUpDueAt(isoToLocalDateTime(followUp.due_at))
                        }}
                        type="button"
                      >
                        Edit / reschedule
                      </button>
                      <button
                        className="lead-text-button"
                        onClick={() => setCompletionFollowUp(followUp)}
                        type="button"
                      >
                        Complete
                      </button>
                      <button
                        className="lead-text-button"
                        disabled={isSaving}
                        onClick={() =>
                          void handleFollowUpUpdate(followUp, {
                            status: 'cancelled',
                          })
                        }
                        type="button"
                      >
                        Cancel follow-up
                      </button>
                    </div>
                  )}
                  {editingFollowUp?.id === followUp.id && (
                    <form
                      className="lead-detail-form"
                      onSubmit={(event) => {
                        const changes = changedFollowUpFields(followUp, {
                          title: followUpTitle,
                          details: followUpDetails,
                          dueAt: followUpDueAt,
                        })
                        void submit(event, async () => {
                          if (Object.keys(changes).length === 0) {
                            throw new Error('No follow-up changes to save.')
                          }
                          await updateFollowUp(followUp.id, changes)
                        })
                      }}
                    >
                      <label>
                        Title
                        <input
                          onChange={(event) => setFollowUpTitle(event.target.value)}
                          required
                          value={followUpTitle}
                        />
                      </label>
                      <label>
                        Due date and time
                        <input
                          onChange={(event) => setFollowUpDueAt(event.target.value)}
                          required
                          type="datetime-local"
                          value={followUpDueAt}
                        />
                        <small>Entered in your local time zone.</small>
                      </label>
                      <label>
                        Details (optional)
                        <textarea
                          onChange={(event) => setFollowUpDetails(event.target.value)}
                          rows={2}
                          value={followUpDetails}
                        />
                      </label>
                      <div className="lead-form-actions">
                        <button className="lead-secondary-button" onClick={() => setEditingFollowUp(null)} type="button">Cancel</button>
                        <button className="lead-primary-button" disabled={isSaving} type="submit">
                          {isSaving ? 'Saving…' : 'Save follow-up'}
                        </button>
                      </div>
                    </form>
                  )}
                  {completionFollowUp?.id === followUp.id && (
                    <form
                      className="lead-detail-form"
                      onSubmit={(event) =>
                        void submit(event, () => {
                          if (!completionOutcome.trim()) {
                            throw new Error('Enter an outcome before completing this follow-up.')
                          }
                          return updateFollowUp(followUp.id, {
                            status: 'completed',
                            outcome: completionOutcome.trim(),
                          })
                        })
                      }
                    >
                      <label>
                        Completion outcome
                        <textarea
                          onChange={(event) => setCompletionOutcome(event.target.value)}
                          required
                          rows={2}
                          value={completionOutcome}
                        />
                      </label>
                      <div className="lead-form-actions">
                        <button className="lead-secondary-button" onClick={() => setCompletionFollowUp(null)} type="button">Cancel</button>
                        <button className="lead-primary-button" disabled={isSaving} type="submit">
                          {isSaving ? 'Saving…' : 'Complete follow-up'}
                        </button>
                      </div>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          )}
          <p className="lead-detail-timezone-note">
            Date-time values are entered in your browser’s local time and saved as timestamps.
          </p>
        </section>
      </div>
    </section>
  )
}
