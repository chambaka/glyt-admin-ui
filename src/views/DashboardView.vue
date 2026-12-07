<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { api } from '../api'
import { notify } from '../dialog'
import { commandCentreQuery, commandFilters } from '../composables/useCommandFilters'

const props = defineProps({
  mode: { type: String, default: 'home' }
})
const emit = defineEmits(['navigate'])

const data = ref(null)
const busy = ref(false)
const loadError = ref('')
let pollTimer

const money = (minor, currency = 'USD') => {
  if (minor == null) return '—'
  const value = Number(minor) / 100
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: currency || 'USD' }).format(value)
  } catch {
    return `${value.toFixed(2)} ${currency || ''}`.trim()
  }
}

const growthLabel = (rate) => {
  if (rate == null) return null
  const sign = rate > 0 ? '+' : ''
  return `${sign}${rate}% vs prior`
}

const kpis = computed(() => {
  if (!data.value) return []
  const c = data.value.commercial || {}
  const f = data.value.finance || {}
  const o = data.value.operations || {}
  return [
    {
      key: 'sales',
      label: 'Sales volume',
      value: c.salesVolume ?? 0,
      hint: growthLabel(c.salesGrowthRate),
      tip: 'Number of bookings created in the selected period (all channels).',
      page: 'bookings'
    },
    {
      key: 'revenue',
      label: 'Recognized revenue',
      value: money(c.recognizedRevenueMinor, c.currency),
      money: true,
      hint: growthLabel(c.revenueGrowthRate),
      tip: 'Paid booking revenue recognized in this period. Growth compares to the previous equal-length window.',
      page: 'payments'
    },
    {
      key: 'contribution',
      label: 'Cash contribution',
      value: money(f.contributionMinor, f.currency),
      money: true,
      hint: f.basis === 'CASH_PROVISIONAL' ? 'Provisional · cash basis' : null,
      tip: 'Cash collected in the period (provisional cash basis). Not full accrual P&L.',
      page: 'payments'
    },
    {
      key: 'customers',
      label: 'Customers',
      value: c.customersCount ?? 0,
      tip: 'Distinct customers linked to bookings in the selected period.',
      page: 'customers'
    },
    {
      key: 'custody',
      label: 'Active custody',
      value: data.value.activeCustody ?? 0,
      tip: 'Bags currently in the corridor (not yet delivered / collected).',
      page: 'bags'
    },
    {
      key: 'deliveries',
      label: 'Deliveries done',
      value: o.deliveriesCompleted ?? 0,
      tip: 'Hotel deliveries completed in the selected period.',
      page: 'bags'
    },
    {
      key: 'sla',
      label: 'SLA compliance',
      value: o.slaCompliancePercent == null ? '—' : `${o.slaCompliancePercent}%`,
      tip: 'Share of closed exception work that met SLA targets in this period.',
      page: 'exceptions'
    },
    {
      key: 'exceptions',
      label: 'Open exceptions',
      value: o.openExceptions ?? 0,
      bad: (o.openExceptions || 0) > 0,
      tip: 'Open baggage exceptions still needing resolution.',
      page: 'exceptions'
    }
  ]
})

const integrityStats = computed(() => [
  {
    key: 'geofence',
    label: 'Geofence failures',
    value: data.value?.integrity?.geofenceFailures ?? 0,
    bad: (data.value?.integrity?.geofenceFailures || 0) > 0,
    tip: 'Custody events in this period with GPS that failed the geofence check.'
  },
  {
    key: 'overrides',
    label: 'Overrides',
    value: data.value?.integrity?.locationOverrides ?? 0,
    tip: 'Invalid location events completed with an admin override reason (still auditable).'
  },
  {
    key: 'invalid7d',
    label: 'Invalid (7d)',
    value: data.value?.integrity?.recentInvalidEvents ?? 0,
    tip: 'All custody events in the last 7 days marked location-invalid (rolling week, not period filter).'
  }
])

async function load() {
  busy.value = true
  loadError.value = ''
  try {
    data.value = await api(`/api/v1/command-centre?${commandCentreQuery()}`)
  } catch (err) {
    loadError.value = err.message || 'Command Centre data unavailable.'
    data.value = null
    await notify.error(loadError.value)
  } finally {
    busy.value = false
  }
}

function openPage(page, opts = {}) {
  emit('navigate', { page, ...opts })
}

function openAction(item) {
  const [page] = String(item.deepLink || '').split(':')
  if (page === 'cx') openPage('cx')
  else if (page === 'payments') openPage('payments')
  else openPage('exceptions')
}

function freshnessLabel() {
  if (!data.value?.dataFreshness) return ''
  try {
    return new Date(data.value.dataFreshness).toLocaleString()
  } catch {
    return data.value.dataFreshness
  }
}

function stopTip(event) {
  event.stopPropagation()
}

watch(
  () => [commandFilters.period, commandFilters.from, commandFilters.to, commandFilters.route, commandFilters.partnerId],
  () => { load() }
)

onMounted(() => {
  load()
  pollTimer = setInterval(load, 60000)
})

onBeforeUnmount(() => {
  clearInterval(pollTimer)
})
</script>

<template>
  <div class="page-toolbar">
    <p class="tagline">
      <template v-if="mode === 'action'">Prioritized exceptions, overdue CX work, and pending payments.</template>
      <template v-else>Executive view of commercial, operational, and cash performance for the selected period.</template>
    </p>
    <div class="toolbar-actions">
      <span v-if="data" class="freshness">Updated {{ freshnessLabel() }}</span>
      <button
        class="ghost icon-btn"
        type="button"
        title="Refresh"
        aria-label="Refresh"
        :disabled="busy"
        @click="load"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round">
          <path d="M20 12a8 8 0 1 1-2.34-5.66" />
          <polyline points="20 4 20 9 15 9" />
        </svg>
      </button>
    </div>
  </div>

  <p v-if="busy && !data" class="loading-line">Loading Command Centre…</p>
  <div v-else-if="loadError && !data" class="panel state-error">
    <h3>Data unavailable</h3>
    <p>{{ loadError }}</p>
    <button type="button" @click="load">Retry</button>
  </div>

  <template v-else-if="data">
    <template v-if="mode !== 'action'">
      <div class="grid kpi-grid">
        <button
          v-for="(card, i) in kpis"
          :key="card.key"
          type="button"
          class="metric clickable"
          :style="{ animationDelay: `${i * 30}ms` }"
          @click="openPage(card.page)"
        >
          <div class="label-row">
            <div class="label">{{ card.label }}</div>
            <span
              class="stat-tip"
              role="img"
              :aria-label="card.tip"
              :data-tip="card.tip"
              tabindex="0"
              @click="stopTip"
              @keydown.enter.stop.prevent
              @keydown.space.stop.prevent
            >i</span>
          </div>
          <div class="stat" :class="{ bad: card.bad, money: card.money }">{{ card.value }}</div>
          <div v-if="card.hint" class="hint">{{ card.hint }}</div>
        </button>
      </div>

      <section class="panel pipeline-panel">
        <div class="panel-head-row">
          <div>
            <p class="section-kicker">Live custody</p>
            <h3>Custody pipeline</h3>
          </div>
          <small class="muted">Active {{ data.activeCustody }} · Delivered excluded {{ data.deliveredExcluded }}</small>
        </div>
        <div class="pipeline">
          <button
            v-for="stage in data.pipeline || []"
            :key="stage.key"
            type="button"
            class="pipeline-stage"
            @click="openPage('bags', { bagStatus: stage.key })"
          >
            <div class="stage-head">
              <strong>{{ stage.count }}</strong>
              <span
                class="stat-tip"
                role="img"
                :aria-label="`Bags currently in status ${stage.label}`"
                :data-tip="`Bags currently in status “${stage.label}”. Click to open the Bags list filtered to this stage.`"
                tabindex="0"
                @click="stopTip"
                @keydown.enter.stop.prevent
                @keydown.space.stop.prevent
              >i</span>
            </div>
            <span>{{ stage.label }}</span>
          </button>
        </div>
      </section>

      <section class="panel">
        <p class="section-kicker">Accountability</p>
        <h3>Department performance</h3>
        <div class="dept-grid">
          <button
            v-for="dept in data.departments || []"
            :key="dept.key"
            type="button"
            class="dept-card"
            @click="openPage(dept.deepLink || 'workload')"
          >
            <div class="label-row">
              <div class="label">{{ dept.label }}</div>
              <span
                class="stat-tip"
                role="img"
                :aria-label="`${dept.primaryLabel}; ${dept.secondaryCount} ${dept.secondaryLabel}`"
                :data-tip="`${dept.label}: ${dept.primaryLabel} is the headline count. Secondary: ${dept.secondaryCount} ${dept.secondaryLabel}.`"
                tabindex="0"
                @click="stopTip"
                @keydown.enter.stop.prevent
                @keydown.space.stop.prevent
              >i</span>
            </div>
            <div class="stat">{{ dept.primaryCount }}</div>
            <div class="hint">{{ dept.primaryLabel }}</div>
            <div class="hint">{{ dept.secondaryCount }} {{ dept.secondaryLabel }}</div>
          </button>
        </div>
      </section>

      <div class="split-panels">
        <section class="panel">
          <h3>Business Partners</h3>
          <p v-if="!(data.partners || []).length" class="empty-zero">No partner activity in this period.</p>
          <table v-else>
            <thead>
              <tr>
                <th>Partner</th>
                <th>Bookings</th>
                <th>Paid</th>
                <th>Revenue</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in data.partners" :key="row.partnerId">
                <td>
                  <button type="button" class="linkish" @click="openPage('partners')">{{ row.partnerName }}</button>
                </td>
                <td>{{ row.bookings }}</td>
                <td>{{ row.paidBookings }}</td>
                <td>{{ money(row.revenueMinor, data.commercial?.currency) }}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section class="panel">
          <h3>Tracking integrity</h3>
          <div class="grid compact-grid">
            <div v-for="stat in integrityStats" :key="stat.key" class="metric">
              <div class="label-row">
                <div class="label">{{ stat.label }}</div>
                <span
                  class="stat-tip"
                  role="img"
                  :aria-label="stat.tip"
                  :data-tip="stat.tip"
                  tabindex="0"
                >i</span>
              </div>
              <div class="stat" :class="{ bad: stat.bad }">{{ stat.value }}</div>
            </div>
          </div>
          <p class="hint">Investigate rejected GPS events on bag custody timelines. Overrides remain auditable.</p>
        </section>
      </div>
    </template>

    <section class="panel">
      <div class="panel-head-row">
        <h3>Action Centre</h3>
        <small class="muted">{{ (data.actionCentre || []).length }} items</small>
      </div>
      <p v-if="!(data.actionCentre || []).length" class="empty-zero">
        No open actions for this period. Zero activity — not a data error.
      </p>
      <div v-else class="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Item</th>
              <th>Category</th>
              <th>Priority</th>
              <th>Owner</th>
              <th>Age</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in data.actionCentre" :key="item.id" :class="{ overdue: item.overdue }">
              <td>{{ item.title }}</td>
              <td>{{ item.category }}</td>
              <td>{{ item.priority }}</td>
              <td>{{ item.owner }}</td>
              <td>{{ item.ageHours }}h</td>
              <td>
                <button type="button" class="ghost" @click="openAction(item)">Open</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </template>
</template>
