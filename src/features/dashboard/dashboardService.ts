import { supabaseClient } from '../../lib/supabase'
import { leadStages } from '../leads/leadValidation'
import type { Database } from '../../types/database.types'

export const dashboardStages = leadStages

export type DashboardStage = (typeof dashboardStages)[number]
export type DashboardLead = Pick<
  Database['public']['Tables']['leads']['Row'],
  'id' | 'full_name' | 'stage_code' | 'created_at'
>
export type DashboardSourceCount = {
  id: string | null
  label: string
  count: number
}
export type DashboardUpcomingFollowUp = Pick<
  Database['public']['Tables']['follow_ups']['Row'],
  'id' | 'title' | 'due_at'
> & {
  leads: Pick<Database['public']['Tables']['leads']['Row'], 'id' | 'full_name'>
}

const sourceLimit = 50

function requireClient() {
  if (!supabaseClient) {
    throw new Error('Supabase is not configured.')
  }
  return supabaseClient
}

function requireCount(count: number | null, error: unknown, message: string) {
  if (error || count === null) {
    throw new Error(message)
  }
  return count
}

export async function fetchDashboardTotal(): Promise<number> {
  const { count, error } = await requireClient()
    .from('leads')
    .select('id', { count: 'exact', head: true })
    .is('archived_at', null)

  return requireCount(count, error, 'Total leads could not be loaded.')
}

export async function fetchDashboardStageCount(
  stage: DashboardStage,
): Promise<number> {
  const { count, error } = await requireClient()
    .from('leads')
    .select('id', { count: 'exact', head: true })
    .is('archived_at', null)
    .eq('stage_code', stage)

  return requireCount(count, error, 'Stage counts could not be loaded.')
}

export async function fetchDashboardSourceSummary(): Promise<
  DashboardSourceCount[]
> {
  const client = requireClient()
  const { data: sources, error: sourcesError } = await client
    .from('lead_sources')
    .select('id, name')
    .order('name')
    .order('id')
    .limit(sourceLimit + 1)

  if (sourcesError) {
    throw new Error('Source summary could not be loaded.')
  }
  if (sources.length > sourceLimit) {
    throw new Error('Source summary exceeds the supported source limit.')
  }

  const visibleSourceIds = sources.map((source) => source.id)
  const sourceCounts = sources.map(async (source) => {
    const { count, error } = await client
      .from('leads')
      .select('id', { count: 'exact', head: true })
      .is('archived_at', null)
      .eq('source_id', source.id)

    return {
      id: source.id,
      label: source.name,
      count: requireCount(count, error, 'Source summary could not be loaded.'),
    }
  })
  let otherQuery = client
    .from('leads')
    .select('id', { count: 'exact', head: true })
    .is('archived_at', null)
    .not('source_id', 'is', null)

  if (visibleSourceIds.length > 0) {
    otherQuery = otherQuery.not(
      'source_id',
      'in',
      `(${visibleSourceIds.join(',')})`,
    )
  }

  const [visibleCounts, noSourceResult, otherResult] = await Promise.all([
    Promise.all(sourceCounts),
    client
      .from('leads')
      .select('id', { count: 'exact', head: true })
      .is('archived_at', null)
      .is('source_id', null),
    otherQuery,
  ])

  return [
    ...visibleCounts,
    {
      id: null,
      label: 'No source',
      count: requireCount(
        noSourceResult.count,
        noSourceResult.error,
        'Source summary could not be loaded.',
      ),
    },
    {
      id: null,
      label: 'Other or unavailable source',
      count: requireCount(
        otherResult.count,
        otherResult.error,
        'Source summary could not be loaded.',
      ),
    },
  ]
}

export async function fetchDashboardOverdueCount(
  now: string,
): Promise<number> {
  const { count, error } = await requireClient()
    .from('follow_ups')
    .select('id, leads!inner(id)', { count: 'exact', head: true })
    .eq('status', 'pending')
    .lt('due_at', now)
    .is('leads.archived_at', null)

  return requireCount(count, error, 'Overdue follow-ups could not be loaded.')
}

export async function fetchDashboardRecentLeads(): Promise<DashboardLead[]> {
  const { data, error } = await requireClient()
    .from('leads')
    .select('id, full_name, stage_code, created_at')
    .is('archived_at', null)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(5)

  if (error) {
    throw new Error('Recent leads could not be loaded.')
  }
  return data
}

export async function fetchDashboardUpcomingFollowUps(
  now: string,
): Promise<DashboardUpcomingFollowUp[]> {
  const { data, error } = await requireClient()
    .from('follow_ups')
    .select(
      'id, title, due_at, leads!inner(id, full_name, archived_at)',
    )
    .eq('status', 'pending')
    .gte('due_at', now)
    .is('leads.archived_at', null)
    .order('due_at', { ascending: true })
    .order('id', { ascending: true })
    .limit(5)

  if (error) {
    throw new Error('Upcoming follow-ups could not be loaded.')
  }
  return data
}
