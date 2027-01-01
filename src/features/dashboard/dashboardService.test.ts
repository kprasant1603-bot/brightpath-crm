import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  dashboardStages,
  fetchDashboardOverdueCount,
  fetchDashboardRecentLeads,
  fetchDashboardSourceSummary,
  fetchDashboardStageCount,
  fetchDashboardTotal,
  fetchDashboardUpcomingFollowUps,
} from './dashboardService'

type FixtureLead = {
  id: string
  stage_code: string
  source_id: string | null
  archived_at: string | null
}
type FixtureSource = { id: string; name: string }
type QueryFilter = {
  column: string
  operator: 'eq' | 'is' | 'not'
  predicate?: string
  value: unknown
}
type QueryLog = {
  table: string
  columns: string
  head: boolean
  limit: number | null
  filters: QueryFilter[]
  orders: Array<{ column: string; ascending: boolean }>
}
type QueryResponse = {
  data: unknown[] | null
  count: number | null
  error: null
}
type QueryBuilder = {
  select: (columns: string, options?: { head?: boolean }) => QueryBuilder
  eq: (column: string, value: unknown) => QueryBuilder
  is: (column: string, value: unknown) => QueryBuilder
  lt: (column: string, value: unknown) => QueryBuilder
  gte: (column: string, value: unknown) => QueryBuilder
  not: (column: string, operator: string, value: unknown) => QueryBuilder
  order: (column: string, options?: { ascending?: boolean }) => QueryBuilder
  limit: (value: number) => QueryBuilder
  then: <TResult1 = QueryResponse, TResult2 = never>(
    onfulfilled?:
      | ((value: QueryResponse) => TResult1 | PromiseLike<TResult1>)
      | null,
    onrejected?:
      | ((reason: unknown) => TResult2 | PromiseLike<TResult2>)
      | null,
  ) => Promise<TResult1 | TResult2>
}

const mockState = vi.hoisted(() => ({
  leads: [] as FixtureLead[],
  sources: [] as FixtureSource[],
  queries: [] as QueryLog[],
}))

vi.mock('../../lib/supabase', () => ({
  supabaseClient: {
    from(table: string) {
      const log: QueryLog = {
        table,
        columns: '',
        head: false,
        limit: null,
        filters: [],
        orders: [],
      }
      mockState.queries.push(log)

      function resolve(): QueryResponse {
        const rows: Array<Record<string, unknown>> =
          table === 'leads'
            ? mockState.leads.map((row) => ({ ...row }))
            : table === 'lead_sources'
              ? mockState.sources.map((row) => ({ ...row }))
              : []
        const filtered = rows.filter((row) =>
          log.filters.every(({ column, operator, value }) => {
            const actual = row[column]
            if (operator === 'eq' || operator === 'is') {
              return actual === value
            }
            if (operator === 'not' && value === null) {
              return actual !== null
            }
            if (operator === 'not' && typeof value === 'string') {
              const excludedValues = value
                .slice(1, -1)
                .split(',')
                .filter(Boolean)
              return !excludedValues.includes(String(actual))
            }
            return true
          }),
        )
        if (table === 'lead_sources') {
          filtered.sort((left, right) =>
            String(left.name).localeCompare(String(right.name)),
          )
        }
        const limited =
          log.limit === null ? filtered : filtered.slice(0, log.limit)

        return log.head
          ? { data: null, count: filtered.length, error: null }
          : { data: limited, count: null, error: null }
      }

      const builder: QueryBuilder = {
        select(columns, options) {
          log.columns = columns
          log.head = options?.head ?? false
          return builder
        },
        eq(column, value) {
          log.filters.push({ column, operator: 'eq', value })
          return builder
        },
        is(column, value) {
          log.filters.push({ column, operator: 'is', value })
          return builder
        },
        lt(column, value) {
          log.filters.push({
            column,
            operator: 'not',
            predicate: 'lt',
            value,
          })
          return builder
        },
        gte(column, value) {
          log.filters.push({
            column,
            operator: 'not',
            predicate: 'gte',
            value,
          })
          return builder
        },
        not(column, operator, value) {
          log.filters.push({
            column,
            operator: 'not',
            predicate: operator,
            value,
          })
          return builder
        },
        order(column, options) {
          log.orders.push({
            column,
            ascending: options?.ascending ?? true,
          })
          return builder
        },
        limit(value) {
          log.limit = value
          return builder
        },
        then(onfulfilled, onrejected) {
          return Promise.resolve(resolve()).then(onfulfilled, onrejected)
        },
      }
      return builder
    },
  },
}))

function setFixedLeads() {
  mockState.leads = [
    { id: 'lead-1', stage_code: 'new', source_id: 'source-1', archived_at: null },
    { id: 'lead-2', stage_code: 'enrolled', source_id: 'source-1', archived_at: null },
    { id: 'lead-3', stage_code: 'contacted', source_id: null, archived_at: null },
    { id: 'lead-4', stage_code: 'lost', source_id: 'hidden-source', archived_at: null },
    { id: 'lead-5', stage_code: 'enrolled', source_id: 'source-2', archived_at: null },
    { id: 'lead-6', stage_code: 'enrolled', source_id: null, archived_at: '2026-01-01T00:00:00Z' },
  ]
}

describe('dashboard count queries', () => {
  beforeEach(() => {
    setFixedLeads()
    mockState.sources = [
      { id: 'source-1', name: 'Website' },
      { id: 'source-2', name: 'Walk-in' },
    ]
    mockState.queries = []
  })

  it('stage counts sum to the active total on fixed data', async () => {
    const [total, ...stageCounts] = await Promise.all([
      fetchDashboardTotal(),
      ...dashboardStages.map((stage) => fetchDashboardStageCount(stage)),
    ])

    expect(total).toBe(5)
    expect(stageCounts.reduce((sum, count) => sum + count, 0)).toBe(total)
    expect(
      mockState.queries.every(
        (query) =>
          query.table === 'leads' &&
          query.head &&
          query.filters.some(
            (filter) =>
              filter.column === 'archived_at' &&
              filter.operator === 'is' &&
              filter.value === null,
          ),
      ),
    ).toBe(true)
  })

  it('visible, no-source, and unavailable source counts sum to the active total', async () => {
    const [total, sources] = await Promise.all([
      fetchDashboardTotal(),
      fetchDashboardSourceSummary(),
    ])

    expect(sources).toEqual([
      { id: 'source-2', label: 'Walk-in', count: 1 },
      { id: 'source-1', label: 'Website', count: 2 },
      { id: null, label: 'No source', count: 1 },
      { id: null, label: 'Other or unavailable source', count: 1 },
    ])
    expect(sources.reduce((sum, source) => sum + source.count, 0)).toBe(total)
    expect(
      mockState.queries.some((query) =>
        query.filters.some(
          (filter) =>
            filter.column === 'source_id' &&
            filter.operator === 'not' &&
            typeof filter.value === 'string' &&
            filter.value
              .slice(1, -1)
              .split(',')
              .sort()
              .join(',') === 'source-1,source-2',
        ),
      ),
    ).toBe(true)
  })

  it('puts every non-null source into other when the visible source list is empty', async () => {
    mockState.sources = []

    const [total, sources] = await Promise.all([
      fetchDashboardTotal(),
      fetchDashboardSourceSummary(),
    ])

    expect(sources).toEqual([
      { id: null, label: 'No source', count: 1 },
      { id: null, label: 'Other or unavailable source', count: 4 },
    ])
    expect(sources.reduce((sum, source) => sum + source.count, 0)).toBe(total)
    const otherQuery = mockState.queries.find((query) =>
      query.filters.some(
        (filter) =>
          filter.column === 'source_id' &&
          filter.operator === 'not' &&
          filter.value === null,
      ),
    )
    expect(
      otherQuery?.filters.some((filter) => filter.predicate === 'in'),
    ).toBe(false)
  })

  it('uses bounded stable ordering and archived-parent filters for dashboard lists and follow-ups', async () => {
    const now = '2026-11-01T12:00:00.000Z'
    await Promise.all([
      fetchDashboardRecentLeads(),
      fetchDashboardOverdueCount(now),
      fetchDashboardUpcomingFollowUps(now),
    ])

    const recent = mockState.queries.find(
      (query) =>
        query.table === 'leads' &&
        query.orders.some((order) => order.column === 'created_at'),
    )
    expect(recent?.limit).toBe(5)
    expect(recent?.orders).toEqual([
      { column: 'created_at', ascending: false },
      { column: 'id', ascending: false },
    ])
    expect(
      recent?.filters.some(
        (filter) =>
          filter.column === 'archived_at' &&
          filter.operator === 'is' &&
          filter.value === null,
      ),
    ).toBe(true)

    const overdue = mockState.queries.find(
      (query) => query.table === 'follow_ups' && query.head,
    )
    expect(overdue?.columns).toContain('leads!inner')
    expect(overdue?.filters).toEqual(
      expect.arrayContaining([
        { column: 'status', operator: 'eq', value: 'pending' },
        { column: 'due_at', operator: 'not', predicate: 'lt', value: now },
        {
          column: 'leads.archived_at',
          operator: 'is',
          value: null,
        },
      ]),
    )

    const upcoming = mockState.queries.find(
      (query) => query.table === 'follow_ups' && !query.head,
    )
    expect(upcoming?.limit).toBe(5)
    expect(upcoming?.orders).toEqual([
      { column: 'due_at', ascending: true },
      { column: 'id', ascending: true },
    ])
    expect(upcoming?.filters).toEqual(
      expect.arrayContaining([
        { column: 'status', operator: 'eq', value: 'pending' },
        { column: 'due_at', operator: 'not', predicate: 'gte', value: now },
        {
          column: 'leads.archived_at',
          operator: 'is',
          value: null,
        },
      ]),
    )
  })
})
