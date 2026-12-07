<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { Bar, Doughnut, Line } from 'vue-chartjs'
import { api, downloadReport } from '../api'
import {
  barOptions,
  chartColors,
  doughnutOptions,
  lineOptions,
  moneyMinor,
  palette
} from '../charts'
import { notify } from '../dialog'

const busy = ref('')
const loading = ref(false)
const loadError = ref('')
const from = ref('')
const to = ref('')
const status = ref('')
const airline = ref('')
const airlines = ref([])
const analytics = ref(null)

const reports = [
  { kind: 'movements', label: 'Movements', detail: 'Bag movement history across the corridor', group: 'Operations' },
  { kind: 'custody', label: 'Custody snapshot', detail: 'Current bag counts by custody status', group: 'Operations' },
  { kind: 'manifests', label: 'Manifests', detail: 'Flight manifests and airline handoffs', group: 'Operations' },
  { kind: 'storage', label: 'Storage', detail: 'Storage occupancy and slot usage', group: 'Operations' },
  { kind: 'exceptions', label: 'Exceptions', detail: 'Open and resolved exception records', group: 'Operations' },
  { kind: 'daily', label: 'Daily operations', detail: 'Day-by-day ops summary for today', group: 'Operations' },
  { kind: 'collections', label: 'Collections', detail: 'Customer collection releases', group: 'Commercial' },
  { kind: 'sales', label: 'Sales by channel', detail: 'Bookings and paid conversion by channel / partner', group: 'Commercial' },
  { kind: 'payments', label: 'Payments ledger', detail: 'Payment transactions with provider and status', group: 'Commercial' },
  { kind: 'partners', label: 'Partner performance', detail: 'Partner bookings, paid counts, and revenue', group: 'Commercial' },
  { kind: 'audits', label: 'Audit trail', detail: 'Staff action audit export', group: 'Governance' }
]

const reportGroups = computed(() => {
  const groups = []
  for (const report of reports) {
    let bucket = groups.find((g) => g.name === report.group)
    if (!bucket) {
      bucket = { name: report.group, items: [] }
      groups.push(bucket)
    }
    bucket.items.push(report)
  }
  return groups
})

const kpis = computed(() => {
  if (!analytics.value) return []
  const a = analytics.value
  return [
    { label: 'Bookings', value: a.bookingsTotal ?? 0 },
    { label: 'Paid revenue', value: moneyMinor(a.paidRevenueMinor, a.currency) },
    { label: 'Open exceptions', value: a.openExceptions ?? 0, bad: (a.openExceptions || 0) > 0 },
    { label: 'Bags in custody', value: a.bagsInCustody ?? 0 }
  ]
})

const trendChart = computed(() => {
  const rows = analytics.value?.bookingsTrend || []
  return {
    labels: rows.map((r) => r.date?.slice(5) || r.date),
    datasets: [
      {
        label: 'Bookings',
        data: rows.map((r) => r.bookings),
        borderColor: chartColors.cyan,
        backgroundColor: 'rgba(0,165,232,0.16)',
        fill: true,
        tension: 0.35,
        pointRadius: 2,
        pointBackgroundColor: chartColors.navy
      }
    ]
  }
})

const revenueTrendChart = computed(() => {
  const rows = analytics.value?.bookingsTrend || []
  return {
    labels: rows.map((r) => r.date?.slice(5) || r.date),
    datasets: [
      {
        label: 'Revenue',
        data: rows.map((r) => Number(r.revenueMinor || 0) / 100),
        borderColor: chartColors.navy,
        backgroundColor: 'rgba(6,43,79,0.12)',
        fill: true,
        tension: 0.35,
        pointRadius: 2,
        pointBackgroundColor: chartColors.cyan
      }
    ]
  }
})

const channelChart = computed(() => {
  const rows = analytics.value?.channelBookings || []
  return {
    labels: rows.map((r) => r.label),
    datasets: [
      {
        data: rows.map((r) => r.count),
        backgroundColor: rows.map((_, i) => palette[i % palette.length]),
        borderWidth: 0
      }
    ]
  }
})

const bagStatusChart = computed(() => {
  const rows = (analytics.value?.bagStatus || []).slice(0, 8)
  return {
    labels: rows.map((r) => r.label),
    datasets: [
      {
        data: rows.map((r) => r.count),
        backgroundColor: chartColors.cyan,
        borderRadius: 8,
        maxBarThickness: 28
      }
    ]
  }
})

const exceptionChart = computed(() => {
  const rows = analytics.value?.exceptionTypes || []
  return {
    labels: rows.map((r) => r.label),
    datasets: [
      {
        data: rows.map((r) => r.count),
        backgroundColor: chartColors.navy,
        borderRadius: 8,
        maxBarThickness: 22
      }
    ]
  }
})

const paymentChart = computed(() => {
  const rows = analytics.value?.paymentStatus || []
  return {
    labels: rows.map((r) => r.label),
    datasets: [
      {
        data: rows.map((r) => r.count),
        backgroundColor: rows.map((_, i) => palette[i % palette.length]),
        borderWidth: 0
      }
    ]
  }
})

const partnerChart = computed(() => {
  const rows = analytics.value?.partnerRevenue || []
  return {
    labels: rows.map((r) => r.label),
    datasets: [
      {
        data: rows.map((r) => Number(r.amountMinor || 0) / 100),
        backgroundColor: chartColors.sea,
        borderRadius: 8,
        maxBarThickness: 22
      }
    ]
  }
})

async function loadAirlines() {
  try {
    airlines.value = await api('/api/v1/config/airlines?active=true')
  } catch {
    airlines.value = []
  }
}

async function loadAnalytics() {
  loading.value = true
  loadError.value = ''
  try {
    const params = new URLSearchParams()
    if (from.value) params.set('from', from.value)
    if (to.value) params.set('to', to.value)
    const query = params.toString()
    analytics.value = await api(`/api/v1/analytics/overview${query ? `?${query}` : ''}`)
  } catch (err) {
    analytics.value = null
    loadError.value = err.message || 'Analytics unavailable.'
  } finally {
    loading.value = false
  }
}

async function download(kind) {
  busy.value = kind
  try {
    await downloadReport(kind, {
      from: from.value || undefined,
      to: to.value || undefined,
      status: status.value || undefined,
      airline: airline.value || undefined
    })
  } catch (err) {
    await notify.error(err.message)
  } finally {
    busy.value = ''
  }
}

watch([from, to], () => {
  loadAnalytics()
})

onMounted(async () => {
  await Promise.all([loadAirlines(), loadAnalytics()])
})
</script>

<template>
  <div class="page-toolbar">
    <p class="tagline">
      Visual analytics for the corridor plus CSV exports for ops, commercial, and governance reviews.
    </p>
    <div class="toolbar-actions">
      <button class="ghost" type="button" :disabled="loading" @click="loadAnalytics">
        {{ loading ? 'Refreshing…' : 'Refresh charts' }}
      </button>
    </div>
  </div>

  <div class="card reports-filters">
    <div class="section-kicker">Shared filters</div>
    <div class="filter-grid">
      <label class="field">
        <span>From</span>
        <input v-model="from" type="date" />
      </label>
      <label class="field">
        <span>To</span>
        <input v-model="to" type="date" />
      </label>
      <label class="field">
        <span>Status</span>
        <input v-model="status" placeholder="e.g. READY" />
      </label>
      <label class="field">
        <span>Airline</span>
        <select v-model="airline">
          <option value="">All airlines</option>
          <option v-for="row in airlines" :key="row.id" :value="row.name">
            {{ row.code }} — {{ row.name }}
          </option>
        </select>
      </label>
    </div>
    <p class="muted tiny">
      Charts use From/To (default last 14 days). CSV downloads also use Status and Airline where relevant.
    </p>
  </div>

  <p v-if="loading && !analytics" class="loading-line">Loading analytics…</p>
  <div v-else-if="loadError && !analytics" class="panel state-error">
    <h3>Analytics unavailable</h3>
    <p>{{ loadError }}</p>
    <button type="button" @click="loadAnalytics">Retry</button>
  </div>

  <template v-else-if="analytics">
    <div class="grid kpi-grid reports-kpi">
      <div v-for="card in kpis" :key="card.label" class="metric">
        <div class="label">{{ card.label }}</div>
        <div class="stat" :class="{ bad: card.bad }">{{ card.value }}</div>
        <div class="hint">{{ analytics.from }} → {{ analytics.to }}</div>
      </div>
    </div>

    <div class="chart-grid">
      <section class="panel chart-panel">
        <p class="section-kicker">Demand</p>
        <h3>Bookings trend</h3>
        <div class="chart-frame">
          <Line :data="trendChart" :options="lineOptions()" />
        </div>
      </section>
      <section class="panel chart-panel">
        <p class="section-kicker">Cash</p>
        <h3>Paid revenue trend</h3>
        <div class="chart-frame">
          <Line :data="revenueTrendChart" :options="lineOptions()" />
        </div>
      </section>
      <section class="panel chart-panel">
        <p class="section-kicker">Mix</p>
        <h3>Bookings by channel</h3>
        <div class="chart-frame">
          <Doughnut :data="channelChart" :options="doughnutOptions()" />
        </div>
      </section>
      <section class="panel chart-panel">
        <p class="section-kicker">Custody</p>
        <h3>Bag status snapshot</h3>
        <div class="chart-frame">
          <Bar :data="bagStatusChart" :options="barOptions()" />
        </div>
      </section>
      <section class="panel chart-panel">
        <p class="section-kicker">Quality</p>
        <h3>Exceptions by type</h3>
        <div class="chart-frame">
          <Bar :data="exceptionChart" :options="barOptions(null, true)" />
        </div>
      </section>
      <section class="panel chart-panel">
        <p class="section-kicker">Payments</p>
        <h3>Payment status mix</h3>
        <div class="chart-frame">
          <Doughnut :data="paymentChart" :options="doughnutOptions()" />
        </div>
      </section>
      <section class="panel chart-panel chart-panel-wide">
        <p class="section-kicker">Partners</p>
        <h3>Partner revenue</h3>
        <div class="chart-frame chart-frame-tall">
          <Bar :data="partnerChart" :options="barOptions(null, true)" />
        </div>
      </section>
    </div>
  </template>

  <div class="card">
    <div class="section-kicker">CSV library</div>
    <h3>Downloadable reports</h3>
    <div v-for="group in reportGroups" :key="group.name" class="report-group">
      <h4>{{ group.name }}</h4>
      <div class="report-list">
        <div v-for="report in group.items" :key="report.kind" class="report-row">
          <div class="report-copy">
            <strong>{{ report.label }}</strong>
            <span>{{ report.detail }}</span>
          </div>
          <button
            type="button"
            class="ghost"
            :disabled="!!busy"
            @click="download(report.kind)"
          >
            {{ busy === report.kind ? 'Downloading…' : 'Download CSV' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
