import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  dashboardStages,
  fetchDashboardOverdueCount,
  fetchDashboardRecentLeads,
  fetchDashboardSourceSummary,
  fetchDashboardStageCount,
  fetchDashboardTotal,
  fetchDashboardUpcomingFollowUps,
  type DashboardLead,
  type DashboardSourceCount,
  type DashboardStage,
  type DashboardUpcomingFollowUp,
} from './dashboardService'

type LoadState<T> =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'success'; value: T }

type StageLoadStates = Record<DashboardStage, LoadState<number>>

const stageLabels: Record<DashboardStage, string> = {
  new: 'New',
  contacted: 'Contacted',
  counselling_done: 'Counselling/Demo Done',
  campus_visit: 'Campus Visit',
  applied: 'Applied',
  enrolled: 'Enrolled',
  lost: 'Lost',
}

function loadingStages(): StageLoadStates {
  return Object.fromEntries(
    dashboardStages.map((stage) => [stage, { status: 'loading' }]),
  ) as StageLoadStates
}

function useDashboardData() {
  const [refreshKey, setRefreshKey] = useState(0)
  const [total, setTotal] = useState<LoadState<number>>({ status: 'loading' })
  const [stages, setStages] = useState<StageLoadStates>(loadingStages)
  const [sources, setSources] =
    useState<LoadState<DashboardSourceCount[]>>({ status: 'loading' })
  const [overdue, setOverdue] = useState<LoadState<number>>({
    status: 'loading',
  })
  const [recentLeads, setRecentLeads] =
    useState<LoadState<DashboardLead[]>>({ status: 'loading' })
  const [upcomingFollowUps, setUpcomingFollowUps] =
    useState<LoadState<DashboardUpcomingFollowUp[]>>({ status: 'loading' })
  const [updatedAt, setUpdatedAt] = useState<string | null>(null)
  const [isRefreshing, setIsRefreshing] = useState(true)

  useEffect(() => {
    let current = true
    const now = new Date()
    const nowIso = now.toISOString()

    function track<T>(
      request: Promise<T>,
      setState: (state: LoadState<T>) => void,
      errorMessage: string,
    ) {
      return request.then(
        (value) => {
          if (current) {
            setState({ status: 'success', value })
          }
        },
        () => {
          if (current) {
            setState({ status: 'error', message: errorMessage })
          }
        },
      )
    }

    const requests = [
      track(fetchDashboardTotal(), setTotal, 'Total leads could not be loaded.'),
      ...dashboardStages.map((stage) =>
        track(
          fetchDashboardStageCount(stage),
          (state) =>
            setStages((previous) => ({ ...previous, [stage]: state })),
          `${stageLabels[stage]} leads could not be loaded.`,
        ),
      ),
      track(
        fetchDashboardSourceSummary(),
        setSources,
        'Source summary could not be loaded.',
      ),
      track(
        fetchDashboardOverdueCount(nowIso),
        setOverdue,
        'Overdue follow-ups could not be loaded.',
      ),
      track(
        fetchDashboardRecentLeads(),
        setRecentLeads,
        'Recent leads could not be loaded.',
      ),
      track(
        fetchDashboardUpcomingFollowUps(nowIso),
        setUpcomingFollowUps,
        'Upcoming follow-ups could not be loaded.',
      ),
    ]

    void Promise.all(requests).then(() => {
      if (current) {
        setUpdatedAt(new Date().toISOString())
        setIsRefreshing(false)
      }
    })

    return () => {
      current = false
    }
  }, [refreshKey])

  function refresh() {
    setUpdatedAt(null)
    setIsRefreshing(true)
    setTotal({ status: 'loading' })
    setStages(loadingStages())
    setSources({ status: 'loading' })
    setOverdue({ status: 'loading' })
    setRecentLeads({ status: 'loading' })
    setUpcomingFollowUps({ status: 'loading' })
    setRefreshKey((previous) => previous + 1)
  }

  return {
    total,
    stages,
    sources,
    overdue,
    recentLeads,
    upcomingFollowUps,
    updatedAt,
    isRefreshing,
    refresh,
  }
}

function formatTimestamp(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

function CountValue({ state }: { state: LoadState<number> }) {
  if (state.status === 'loading') {
    return (
      <span className="dashboard-loading" role="status">
        Loading
      </span>
    )
  }
  if (state.status === 'error') {
    return (
      <span className="dashboard-error" role="alert">
        {state.message}
      </span>
    )
  }
  return <strong className="dashboard-count">{state.value}</strong>
}

function KpiTile({
  label,
  state,
}: {
  label: string
  state: LoadState<number>
}) {
  return (
    <section className="dashboard-kpi" aria-label={label}>
      <h2>{label}</h2>
      <CountValue state={state} />
      {state.status === 'success' && state.value === 0 && (
        <span className="dashboard-kpi__note">
          No active leads in this category
        </span>
      )}
    </section>
  )
}

function combinedConversion(
  total: LoadState<number>,
  enrolled: LoadState<number>,
): LoadState<string> {
  if (total.status === 'error') {
    return { status: 'error', message: 'Conversion rate could not be loaded.' }
  }
  if (enrolled.status === 'error') {
    return { status: 'error', message: 'Conversion rate could not be loaded.' }
  }
  if (total.status !== 'success' || enrolled.status !== 'success') {
    return { status: 'loading' }
  }
  if (total.value === 0) {
    return { status: 'success', value: '—' }
  }
  return {
    status: 'success',
    value: `${((enrolled.value / total.value) * 100).toFixed(1)}%`,
  }
}

function ConversionTile({ state }: { state: LoadState<string> }) {
  return (
    <section className="dashboard-kpi" aria-label="Enrolled conversion rate">
      <h2>Conversion rate</h2>
      {state.status === 'loading' ? (
        <span className="dashboard-loading">Loading</span>
      ) : state.status === 'error' ? (
        <span className="dashboard-error" role="alert">
          {state.message}
        </span>
      ) : (
        <strong className="dashboard-count">{state.value}</strong>
      )}
      {state.status === 'success' && (
        <span className="dashboard-kpi__note">Enrolled ÷ active leads</span>
      )}
    </section>
  )
}

function StageSummary({ stages }: { stages: StageLoadStates }) {
  return (
    <section className="dashboard-card" aria-labelledby="dashboard-stage-title">
      <div className="dashboard-card__heading">
        <div>
          <span className="section-kicker">LEAD PIPELINE</span>
          <h2 id="dashboard-stage-title">Leads by stage</h2>
        </div>
      </div>
      <ul className="dashboard-stage-list">
        {dashboardStages.map((stage) => (
          <li key={stage}>
            <span>{stageLabels[stage]}</span>
            <CountValue state={stages[stage]} />
          </li>
        ))}
      </ul>
    </section>
  )
}

function SourceSummary({
  state,
  total,
}: {
  state: LoadState<DashboardSourceCount[]>
  total: LoadState<number>
}) {
  if (state.status === 'loading') {
    return (
      <section className="dashboard-card" aria-labelledby="dashboard-source-title">
        <div className="dashboard-card__heading">
          <div>
            <span className="section-kicker">LEAD ORIGINS</span>
            <h2 id="dashboard-source-title">Leads by source</h2>
          </div>
        </div>
        <p className="dashboard-loading">Loading source summary…</p>
      </section>
    )
  }

  if (state.status === 'error' || total.status === 'error') {
    return (
      <section className="dashboard-card" aria-labelledby="dashboard-source-title">
        <div className="dashboard-card__heading">
          <div>
            <span className="section-kicker">LEAD ORIGINS</span>
            <h2 id="dashboard-source-title">Leads by source</h2>
          </div>
        </div>
        <p className="dashboard-error" role="alert">
          {state.status === 'error'
            ? state.message
            : 'Source summary could not be reconciled with total leads.'}
        </p>
      </section>
    )
  }

  if (total.status !== 'success') {
    return (
      <section className="dashboard-card" aria-labelledby="dashboard-source-title">
        <div className="dashboard-card__heading">
          <div>
            <span className="section-kicker">LEAD ORIGINS</span>
            <h2 id="dashboard-source-title">Leads by source</h2>
          </div>
        </div>
        <p className="dashboard-loading">Reconciling source summary…</p>
      </section>
    )
  }

  const sourceTotal = state.value.reduce((sum, source) => sum + source.count, 0)
  if (sourceTotal !== total.value) {
    return (
      <section className="dashboard-card" aria-labelledby="dashboard-source-title">
        <div className="dashboard-card__heading">
          <div>
            <span className="section-kicker">LEAD ORIGINS</span>
            <h2 id="dashboard-source-title">Leads by source</h2>
          </div>
        </div>
        <p className="dashboard-error" role="alert">
          Source summary does not match total leads. Refresh to try again.
        </p>
      </section>
    )
  }

  return (
    <section className="dashboard-card" aria-labelledby="dashboard-source-title">
      <div className="dashboard-card__heading">
        <div>
          <span className="section-kicker">LEAD ORIGINS</span>
          <h2 id="dashboard-source-title">Leads by source</h2>
        </div>
      </div>
      {sourceTotal === 0 ? (
        <p className="dashboard-empty">No leads to summarize yet.</p>
      ) : (
        <ul className="dashboard-source-list">
          {state.value.map((source) => (
            <li key={source.id ?? source.label}>
              <span>{source.label}</span>
              <strong>{source.count}</strong>
              <span className="dashboard-source-list__track" aria-hidden="true">
                <span
                  style={{
                    width: `${(source.count / total.value) * 100}%`,
                  }}
                />
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function RecentLeads({ state }: { state: LoadState<DashboardLead[]> }) {
  return (
    <section className="dashboard-card" aria-labelledby="dashboard-recent-title">
      <div className="dashboard-card__heading">
        <div>
          <span className="section-kicker">RECENT ENQUIRIES</span>
          <h2 id="dashboard-recent-title">The latest leads</h2>
        </div>
        <Link className="dashboard-card__link" to="/leads">
          All leads
        </Link>
      </div>
      {state.status === 'loading' ? (
        <p className="dashboard-loading">Loading recent leads…</p>
      ) : state.status === 'error' ? (
        <p className="dashboard-error" role="alert">{state.message}</p>
      ) : state.value.length === 0 ? (
        <p className="dashboard-empty">No active leads yet.</p>
      ) : (
        <ul className="dashboard-row-list">
          {state.value.map((lead) => (
            <li key={lead.id}>
              <Link to={`/leads/${lead.id}`}>
                <span>{lead.full_name}</span>
                <span>
                  {stageLabels[lead.stage_code as DashboardStage]} ·{' '}
                  {formatTimestamp(lead.created_at)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function UpcomingFollowUps({
  state,
}: {
  state: LoadState<DashboardUpcomingFollowUp[]>
}) {
  return (
    <section
      className="dashboard-card"
      aria-labelledby="dashboard-followups-title"
    >
      <div className="dashboard-card__heading">
        <div>
          <span className="section-kicker">NEXT CONVERSATIONS</span>
          <h2 id="dashboard-followups-title">Upcoming follow-ups</h2>
        </div>
        <Link className="dashboard-card__link" to="/follow-ups">
          All follow-ups
        </Link>
      </div>
      {state.status === 'loading' ? (
        <p className="dashboard-loading">Loading upcoming follow-ups…</p>
      ) : state.status === 'error' ? (
        <p className="dashboard-error" role="alert">{state.message}</p>
      ) : state.value.length === 0 ? (
        <p className="dashboard-empty">No pending follow-ups are due next.</p>
      ) : (
        <ul className="dashboard-row-list">
          {state.value.map((followUp) => (
            <li key={followUp.id}>
              <Link to={`/leads/${followUp.leads.id}`}>
                <span>{followUp.title}</span>
                <span>
                  {followUp.leads.full_name} · {formatTimestamp(followUp.due_at)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function OverdueTile({ state }: { state: LoadState<number> }) {
  return (
    <section className="dashboard-kpi" aria-label="Overdue follow-ups">
      <h2>Overdue follow-ups</h2>
      <CountValue state={state} />
      {state.status === 'success' && (
        <span className="dashboard-kpi__note">
          {state.value === 0 ? 'Nothing overdue' : 'Pending and past due'}
        </span>
      )}
    </section>
  )
}

export function DashboardPage() {
  const data = useDashboardData()
  const enrolled = data.stages.enrolled
  const conversion = combinedConversion(data.total, enrolled)

  return (
    <div className="dashboard">
      <div className="dashboard-toolbar">
        <p>
          {data.updatedAt
            ? `Updated at ${formatTimestamp(data.updatedAt)}`
            : 'Dashboard data has not finished loading.'}
        </p>
        <button
          className="dashboard-refresh"
          disabled={data.isRefreshing}
          onClick={data.refresh}
          type="button"
        >
          Refresh
        </button>
      </div>

      <section
        className="dashboard-kpis"
        aria-label="Lead and follow-up key performance indicators"
      >
        <KpiTile label="Total leads" state={data.total} />
        <KpiTile label="New leads" state={data.stages.new} />
        <KpiTile label="Enrolled leads" state={enrolled} />
        <ConversionTile state={conversion} />
        <OverdueTile state={data.overdue} />
      </section>

      <div className="dashboard-grid">
        <StageSummary stages={data.stages} />
        <SourceSummary state={data.sources} total={data.total} />
        <RecentLeads state={data.recentLeads} />
        <UpcomingFollowUps state={data.upcomingFollowUps} />
      </div>
      <footer className="page-footer">
        <span>BRIGHTPATH CRM</span>
        <span>A clearer path, together.</span>
      </footer>
    </div>
  )
}
