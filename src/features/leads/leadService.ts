import { supabaseClient } from '../../lib/supabase'
import type { Database } from '../../types/database.types'
import {
  buildLeadSearchFilter,
  normalizeEmail,
  normalizePhoneToE164,
  validateLeadStageChange,
  type LeadStage,
  type LostReason,
} from './leadValidation'

export type Lead = Database['public']['Tables']['leads']['Row']
export type FollowUp = Database['public']['Tables']['follow_ups']['Row']
export type LeadNote = Database['public']['Tables']['lead_notes']['Row']
export type Activity = Database['public']['Tables']['activities']['Row']
export type LeadStatusHistory =
  Database['public']['Tables']['lead_status_history']['Row']
export type LeadAssignmentHistory =
  Database['public']['Tables']['lead_assignment_history']['Row']
export type FollowUpCreateInput = Pick<
  Database['public']['Tables']['follow_ups']['Insert'],
  'lead_id' | 'title' | 'details' | 'due_at'
>
export type FollowUpUpdateInput = Pick<
  Database['public']['Tables']['follow_ups']['Update'],
  'title' | 'details' | 'due_at' | 'status' | 'outcome'
>
export type LeadCreateInput = Pick<
  Database['public']['Tables']['leads']['Insert'],
  | 'full_name'
  | 'phone_e164'
  | 'email'
  | 'course_id'
  | 'source_id'
  | 'campaign_name'
  | 'utm_source'
  | 'utm_medium'
  | 'utm_campaign'
  | 'utm_term'
  | 'utm_content'
  | 'consent_given'
  | 'consent_at'
  | 'consent_source'
>
export type LeadEditInput = Pick<
  Database['public']['Tables']['leads']['Update'],
  | 'full_name'
  | 'phone_e164'
  | 'email'
  | 'course_id'
  | 'source_id'
  | 'stage_code'
  | 'lost_reason'
  | 'lost_note'
  | 'campaign_name'
  | 'utm_source'
  | 'utm_medium'
  | 'utm_campaign'
  | 'utm_term'
  | 'utm_content'
  | 'consent_given'
  | 'consent_at'
  | 'consent_source'
>

export type LeadListFilters = {
  page: number
  pageSize?: number
  search?: string
  stage?: LeadStage | ''
  sourceId?: string
  courseId?: string
  assigneeFilter?: AssigneeFilter
  includeArchived?: boolean
}

export type AssigneeFilter =
  | { type: 'all' }
  | { type: 'unassigned' }
  | { type: 'profile'; profileId: string }

export type LeadPage = {
  rows: Lead[]
  count: number
  page: number
  pageSize: number
}

export class LeadServiceError extends Error {
  constructor(
    message: string,
    readonly code:
      | 'DUPLICATE_RATE_LIMITED'
      | 'DUPLICATE_INVALID_INPUT'
      | 'DUPLICATE_CHECK_FAILED'
      | 'LEAD_OPERATION_FAILED',
  ) {
    super(message)
  }
}

export type LeadLookups = {
  courses: Array<Pick<Database['public']['Tables']['courses']['Row'], 'id' | 'name'>>
  sources: Array<Pick<Database['public']['Tables']['lead_sources']['Row'], 'id' | 'name'>>
  counsellors: Array<
    Pick<
      Database['public']['Tables']['profiles']['Row'],
      'id' | 'display_name' | 'is_active' | 'role'
    >
  >
}

export type AssignmentHistoryEntry = LeadAssignmentHistory & {
  previousAssigneeName: string
  newAssigneeName: string
  changedByName: string
}

function requireSupabaseClient() {
  if (!supabaseClient) {
    throw new Error('Supabase is not configured.')
  }
  return supabaseClient
}

export function profileLabel(displayName: string | null): string {
  const name = displayName?.trim()
  return name ? name : 'Unnamed counsellor'
}

export async function fetchLeadDetail(
  leadId: string,
  role: 'admin' | 'manager' | 'counsellor',
): Promise<{
  lead: Lead | null
  followUps: FollowUp[]
  notes: LeadNote[]
  activities: Activity[]
  statusHistory: LeadStatusHistory[]
  assignmentHistory: AssignmentHistoryEntry[]
}> {
  const client = requireSupabaseClient()
  const { data: lead, error: leadError } = await client
    .from('leads')
    .select('*')
    .eq('id', leadId)
    .maybeSingle()

  if (leadError) {
    throw new Error('Lead details could not be loaded.')
  }
  if (!lead) {
    return {
      lead: null,
      followUps: [],
      notes: [],
      activities: [],
      statusHistory: [],
      assignmentHistory: [],
    }
  }

  const [followUpsResult, notesResult, activitiesResult, statusHistoryResult] =
    await Promise.all([
      client
        .from('follow_ups')
        .select('*')
        .eq('lead_id', leadId)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(50),
      client
        .from('lead_notes')
        .select('*')
        .eq('lead_id', leadId)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(50),
      client
        .from('activities')
        .select('*')
        .eq('lead_id', leadId)
        .order('occurred_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(50),
      client
        .from('lead_status_history')
        .select('*')
        .eq('lead_id', leadId)
        .order('changed_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(50),
    ])

  if (
    followUpsResult.error ||
    notesResult.error ||
    activitiesResult.error ||
    statusHistoryResult.error
  ) {
    throw new Error('Lead timeline could not be loaded.')
  }

  let assignmentHistory: AssignmentHistoryEntry[] = []
  if (role === 'manager' || role === 'admin') {
    const { data: historyRows, error: historyError } = await client
      .from('lead_assignment_history')
      .select('*')
      .eq('lead_id', leadId)
      .order('changed_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(50)

    if (historyError) {
      throw new Error('Assignment history could not be loaded.')
    }

    const profileIds = new Set<string>()
    for (const row of historyRows ?? []) {
      if (row.previous_assignee_id) profileIds.add(row.previous_assignee_id)
      if (row.new_assignee_id) profileIds.add(row.new_assignee_id)
      if (row.changed_by) profileIds.add(row.changed_by)
    }

    const profilesResult =
      profileIds.size > 0
        ? await client
            .from('profiles')
            .select('id, display_name')
            .in('id', [...profileIds])
        : { data: [], error: null }

    if (profilesResult.error) {
      throw new Error('Assignment history could not be loaded.')
    }

    const names = new Map(
      (profilesResult.data ?? []).map((profile) => [
        profile.id,
        profileLabel(profile.display_name),
      ]),
    )
    assignmentHistory = (historyRows ?? []).map((row) => ({
      ...row,
      previousAssigneeName: row.previous_assignee_id
        ? names.get(row.previous_assignee_id) ?? 'Unnamed counsellor'
        : 'Unassigned',
      newAssigneeName: row.new_assignee_id
        ? names.get(row.new_assignee_id) ?? 'Unnamed counsellor'
        : 'Unassigned',
      changedByName: row.changed_by
        ? names.get(row.changed_by) ?? 'Unnamed user'
        : 'Unknown user',
    }))
  }

  return {
    lead,
    followUps: followUpsResult.data ?? [],
    notes: notesResult.data ?? [],
    activities: activitiesResult.data ?? [],
    statusHistory: statusHistoryResult.data ?? [],
    assignmentHistory,
  }
}

export async function createFollowUp(
  input: FollowUpCreateInput,
): Promise<FollowUp> {
  const { data, error } = await requireSupabaseClient()
    .from('follow_ups')
    .insert(input)
    .select('*')
    .single()

  if (error || !data) {
    throw new Error('Follow-up could not be created.')
  }
  return data
}

export async function updateFollowUp(
  id: string,
  input: FollowUpUpdateInput,
): Promise<FollowUp> {
  if (Object.keys(input).length === 0) {
    throw new Error('No follow-up changes to save.')
  }
  const { data, error } = await requireSupabaseClient()
    .from('follow_ups')
    .update(input)
    .eq('id', id)
    .select('*')
    .single()

  if (error || !data) {
    throw new Error('Follow-up could not be updated.')
  }
  return data
}

export async function createLeadNote(
  leadId: string,
  body: string,
): Promise<LeadNote> {
  const { data, error } = await requireSupabaseClient()
    .from('lead_notes')
    .insert({ lead_id: leadId, body })
    .select('*')
    .single()

  if (error || !data) {
    throw new Error('Note could not be added.')
  }
  return data
}

export async function createLeadActivity(
  leadId: string,
  summary: string,
): Promise<Activity> {
  const { data, error } = await requireSupabaseClient()
    .from('activities')
    .insert({ lead_id: leadId, summary })
    .select('*')
    .single()

  if (error || !data) {
    throw new Error('Activity could not be added.')
  }
  return data
}

export async function fetchLeadPage(filters: LeadListFilters): Promise<LeadPage> {
  const client = requireSupabaseClient()
  const pageSize = Math.min(Math.max(filters.pageSize ?? 25, 1), 100)
  const page = Math.max(1, filters.page)
  const from = (page - 1) * pageSize
  const to = from + pageSize - 1

  let query = client
    .from('leads')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })

  if (!filters.includeArchived) {
    query = query.is('archived_at', null)
  }
  if (filters.search?.trim()) {
    query = query.or(buildLeadSearchFilter(filters.search.trim()))
  }
  if (filters.stage) {
    query = query.eq('stage_code', filters.stage)
  }
  if (filters.sourceId) {
    query = query.eq('source_id', filters.sourceId)
  }
  if (filters.courseId) {
    query = query.eq('course_id', filters.courseId)
  }
  if (filters.assigneeFilter?.type === 'unassigned') {
    query = query.is('assigned_to', null)
  } else if (filters.assigneeFilter?.type === 'profile') {
    query = query.eq('assigned_to', filters.assigneeFilter.profileId)
  }

  const { data, error, count } = await query.range(from, to)
  if (error) {
    throw new Error('Leads could not be loaded.')
  }

  return {
    rows: data ?? [],
    count: count ?? 0,
    page,
    pageSize,
  }
}

export async function fetchLeadLookups(
  includeCounsellors: boolean,
): Promise<LeadLookups> {
  const client = requireSupabaseClient()
  const [coursesResult, sourcesResult, counsellorsResult] = await Promise.all([
    client.from('courses').select('id, name').order('name'),
    client.from('lead_sources').select('id, name').order('name'),
    includeCounsellors
      ? client
          .from('profiles')
          .select('id, display_name, is_active, role')
          .eq('role', 'counsellor')
          .order('display_name')
      : Promise.resolve({ data: [], error: null }),
  ])

  if (coursesResult.error || sourcesResult.error || counsellorsResult.error) {
    throw new Error('Lead filters could not be loaded.')
  }

  return {
    courses: coursesResult.data ?? [],
    sources: sourcesResult.data ?? [],
    counsellors: counsellorsResult.data ?? [],
  }
}

export async function checkLeadDuplicate(
  phone: string,
  email: string | null,
): Promise<{ hasMatch: boolean; ownerName: string | null }> {
  const client = requireSupabaseClient()
  const normalizedPhone = normalizePhoneToE164(phone)
  if (!normalizedPhone.ok) {
    throw new Error(normalizedPhone.message)
  }

  const normalizedEmail = email ? normalizeEmail(email) : null
  const rpcArguments = normalizedEmail
    ? { p_phone_e164: normalizedPhone.value, p_email: normalizedEmail }
    : { p_phone_e164: normalizedPhone.value }
  const { data, error } = await client.rpc('check_lead_duplicate', rpcArguments)

  if (error || !data?.length) {
    throw new LeadServiceError(
      'Duplicate check could not be completed.',
      'DUPLICATE_CHECK_FAILED',
    )
  }

  const result = data[0]
  if (!result) {
    throw new LeadServiceError(
      'Duplicate check could not be completed.',
      'DUPLICATE_CHECK_FAILED',
    )
  }
  if (result.rate_limited) {
    throw new LeadServiceError(
      'duplicate-rate-limited',
      'DUPLICATE_RATE_LIMITED',
    )
  }
  if (result.invalid_input) {
    throw new LeadServiceError(
      'duplicate-invalid-input',
      'DUPLICATE_INVALID_INPUT',
    )
  }

  return {
    hasMatch: result.has_match === true,
    ownerName: result.owner_name || null,
  }
}

export async function createLead(input: LeadCreateInput): Promise<Lead> {
  const { data, error } = await requireSupabaseClient()
    .from('leads')
    .insert(input)
    .select('*')
    .single()

  if (error || !data) {
    throw new LeadServiceError('Lead could not be created.', 'LEAD_OPERATION_FAILED')
  }
  return data
}

export async function updateLead(
  id: string,
  input: LeadEditInput,
): Promise<Lead> {
  const { data, error } = await requireSupabaseClient()
    .from('leads')
    .update(input)
    .eq('id', id)
    .select('*')
    .single()

  if (error || !data) {
    throw new LeadServiceError('Lead could not be updated.', 'LEAD_OPERATION_FAILED')
  }
  return data
}

export async function setLeadArchived(id: string, archived: boolean) {
  const { error } = await requireSupabaseClient().rpc('set_lead_archived', {
    p_lead_id: id,
    p_archived: archived,
  })
  if (error) {
    throw new LeadServiceError(
      archived ? 'Lead could not be archived.' : 'Lead could not be restored.',
      'LEAD_OPERATION_FAILED',
    )
  }
}

export async function assignLead(
  leadId: string,
  assigneeId: string,
): Promise<void> {
  const { error } = await requireSupabaseClient().rpc('assign_lead', {
    p_lead_id: leadId,
    p_assignee_id: assigneeId,
  })
  if (error) {
    throw new Error('Lead could not be assigned. Try again.')
  }
}

export function makeLeadPayload(values: {
  full_name: string
  phone: string
  email: string
  course_id: string
  source_id: string
  campaign_name: string
  utm_source: string
  utm_medium: string
  utm_campaign: string
  utm_term: string
  utm_content: string
  consent_given: boolean
  consent_source: string
}) {
  const phone = normalizePhoneToE164(values.phone)
  if (!phone.ok) {
    throw new Error(phone.message)
  }

  return {
    full_name: values.full_name.trim(),
    phone_e164: phone.value,
    email: normalizeEmail(values.email),
    course_id: values.course_id || null,
    source_id: values.source_id || null,
    campaign_name: values.campaign_name.trim() || null,
    utm_source: values.utm_source.trim() || null,
    utm_medium: values.utm_medium.trim() || null,
    utm_campaign: values.utm_campaign.trim() || null,
    utm_term: values.utm_term.trim() || null,
    utm_content: values.utm_content.trim() || null,
    consent_given: values.consent_given,
    consent_at: values.consent_given ? new Date().toISOString() : null,
    consent_source: values.consent_given
      ? values.consent_source.trim() || null
      : null,
  }
}

export function makeLeadEditPayload(
  values: ReturnType<typeof makeLeadPayload>,
  stage: LeadStage,
  lostReason: LostReason | '',
  lostNote: string,
): LeadEditInput {
  if (!validateLeadStageChange(stage, lostReason || null)) {
    throw new Error('Select one of the listed Lost reasons before saving.')
  }

  return {
    ...values,
    stage_code: stage,
    lost_reason: stage === 'lost' ? lostReason || null : null,
    lost_note: stage === 'lost' ? lostNote.trim() || null : null,
  }
}
