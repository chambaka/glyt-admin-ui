<script setup>
import { onMounted, ref } from 'vue'
import { api } from '../api'
import { confirmDialog, notify } from '../dialog'

const rows = ref([])

function money(minor, currency = 'USD') {
  if (minor == null || minor === '') return '—'
  const amount = Number(minor) / 100
  return `${currency} ${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

async function load() {
  try {
    rows.value = await api('/api/v1/partners')
  } catch (err) {
    await notify.error(err.message)
  }
}

async function approve(row) {
  const ok = await confirmDialog({
    title: 'Approve Business Partner',
    message: `Approve ${row.legalName}? They can sign in to the partner portal and book at their assigned Business Partner rate (or the default from Configuration → Pricing).`,
    confirmLabel: 'Approve',
    tone: 'warn'
  })
  if (!ok) return
  try {
    await api(`/api/v1/partners/${row.id}/approve`, { method: 'POST', body: '{}' })
    await notify.success(`${row.legalName} approved.`)
    await load()
  } catch (err) {
    await notify.error(err.message, { title: 'Could not approve' })
  }
}

async function assignRate(row) {
  const current = row.wholesaleRateMinor != null ? String(row.wholesaleRateMinor) : '7565'
  const entered = window.prompt(
    `Assign Business Partner rate for ${row.legalName} (minor units, e.g. 7565 = USD 75.65)`,
    current
  )
  if (entered == null) return
  const wholesaleRateMinor = Math.round(Number(entered))
  if (!Number.isFinite(wholesaleRateMinor) || wholesaleRateMinor <= 0) {
    await notify.warn('Enter a positive rate in minor units (e.g. 7565).')
    return
  }
  try {
    await api(`/api/v1/partners/${row.id}/assign-rate`, {
      method: 'POST',
      body: JSON.stringify({ wholesaleRateMinor, currency: 'USD' })
    })
    await notify.success(`Rate assigned for ${row.legalName}.`)
    await load()
  } catch (err) {
    await notify.error(err.message, { title: 'Could not assign rate' })
  }
}

async function disable(row) {
  const ok = await confirmDialog({
    title: 'Disable partner',
    message: `Disable ${row.legalName}? Portal login will stop working.`,
    confirmLabel: 'Disable',
    tone: 'danger'
  })
  if (!ok) return
  try {
    await api(`/api/v1/partners/${row.id}/disable`, { method: 'POST', body: '{}' })
    await notify.success(`${row.legalName} disabled.`)
    await load()
  } catch (err) {
    await notify.error(err.message, { title: 'Could not disable' })
  }
}

onMounted(load)
</script>

<template>
  <div class="page-toolbar">
    <p class="tagline">
      Business Partners and referral codes. Partner booking fees use each partner’s assigned rate
      (see <strong>Assign rate</strong>) or the default under <strong>Configuration → Pricing</strong>.
    </p>
    <div class="toolbar-actions">
      <button
        class="ghost icon-btn"
        type="button"
        title="Refresh"
        aria-label="Refresh"
        @click="load"
      >
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round">
          <path d="M20 12a8 8 0 1 1-2.34-5.66" />
          <polyline points="20 4 20 9 15 9" />
        </svg>
      </button>
    </div>
  </div>

  <div class="table-scroll partners-table">
    <table>
      <thead>
        <tr>
          <th>Legal name</th>
          <th>Contact</th>
          <th>Email</th>
          <th>Referral</th>
          <th>Partner rate</th>
          <th>Status</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        <tr v-if="!rows.length">
          <td colspan="7" class="muted">No partners yet.</td>
        </tr>
        <tr v-for="row in rows" :key="row.id">
          <td>
            <strong>{{ row.legalName }}</strong>
            <div class="muted tiny">{{ row.country }}</div>
          </td>
          <td>{{ row.contactPerson }}</td>
          <td>{{ row.email }}</td>
          <td><code>{{ row.referralCode }}</code></td>
          <td>{{ money(row.wholesaleRateMinor, row.currency || 'USD') }}</td>
          <td>{{ row.status }}</td>
          <td>
            <div class="row-actions">
              <button
                v-if="row.status !== 'APPROVED'"
                class="ghost"
                type="button"
                @click="approve(row)"
              >Approve</button>
              <button
                class="ghost"
                type="button"
                @click="assignRate(row)"
              >Assign rate</button>
              <button
                v-if="row.status !== 'DISABLED'"
                class="ghost danger"
                type="button"
                @click="disable(row)"
              >Disable</button>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.partners-table :deep(th:first-child),
.partners-table :deep(td:first-child) {
  min-width: 180px;
}

.partners-table :deep(th:last-child),
.partners-table :deep(td:last-child) {
  min-width: 260px;
}
</style>
