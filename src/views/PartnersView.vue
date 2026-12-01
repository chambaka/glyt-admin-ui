<script setup>
import { onMounted, reactive, ref } from 'vue'
import { api } from '../api'
import { confirmDialog, notify } from '../dialog'

const rows = ref([])
const busy = ref(false)
const showRateDialog = ref(false)
const ratePartner = ref(null)
const rateForm = reactive({
  wholesaleRateMinor: 7000,
  currency: 'USD'
})

async function load() {
  try {
    rows.value = await api('/api/v1/partners')
  } catch (err) {
    await notify.error(err.message)
  }
}

function money(minor, currency) {
  if (minor == null) return '—'
  const amount = Number(minor) / 100
  return `${currency || 'USD'} ${amount.toFixed(2)}`
}

async function approve(row) {
  if (row.wholesaleRateMinor == null) {
    openRate(row)
    await notify.warn('Set a wholesale rate, then approve.')
    return
  }
  const ok = await confirmDialog({
    title: 'Approve partner',
    message: `Approve ${row.legalName}? They can sign in to the partner portal.`,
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

function openRate(row) {
  ratePartner.value = row
  rateForm.wholesaleRateMinor = row.wholesaleRateMinor ?? 7000
  rateForm.currency = row.currency || 'USD'
  showRateDialog.value = true
}

function closeRate() {
  showRateDialog.value = false
  ratePartner.value = null
}

async function saveRate() {
  if (!ratePartner.value) return
  const minor = Number(rateForm.wholesaleRateMinor)
  if (!Number.isFinite(minor) || minor <= 0) {
    await notify.warn('Wholesale rate must be a positive amount in minor units (cents).')
    return
  }
  busy.value = true
  try {
    await api(`/api/v1/partners/${ratePartner.value.id}/assign-rate`, {
      method: 'POST',
      body: JSON.stringify({
        wholesaleRateMinor: Math.round(minor),
        currency: rateForm.currency
      })
    })
    closeRate()
    await notify.success('Wholesale rate updated.')
    await load()
  } catch (err) {
    await notify.error(err.message, { title: 'Could not set rate' })
  } finally {
    busy.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="page-toolbar">
    <p class="tagline">Wholesale partners and referral codes</p>
    <div class="toolbar-actions">
      <button
        class="ghost icon-btn"
        type="button"
        title="Refresh"
        aria-label="Refresh"
        @click="load"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round">
          <path d="M20 12a8 8 0 1 1-2.34-5.66" />
          <polyline points="20 4 20 9 15 9" />
        </svg>
      </button>
    </div>
  </div>

  <div class="card">
    <table>
      <thead>
        <tr>
          <th>Legal name</th>
          <th>Contact</th>
          <th>Email</th>
          <th>Referral</th>
          <th>Wholesale</th>
          <th>Status</th>
          <th></th>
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
          <td>{{ money(row.wholesaleRateMinor, row.currency) }}</td>
          <td>{{ row.status }}</td>
          <td>
            <div class="row-actions">
              <button class="ghost" type="button" @click="openRate(row)">Set rate</button>
              <button
                v-if="row.status !== 'APPROVED'"
                class="ghost"
                type="button"
                @click="approve(row)"
              >Approve</button>
              <button
                v-if="row.status !== 'DISABLED'"
                class="ghost danger-icon"
                type="button"
                @click="disable(row)"
              >Disable</button>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
  </div>

  <div
    v-if="showRateDialog"
    class="modal-backdrop"
    role="presentation"
    @click.self="closeRate"
  >
    <div class="modal-panel" role="dialog" aria-modal="true" aria-labelledby="partner-rate-title">
      <div class="modal-head">
        <h3 id="partner-rate-title">Wholesale rate</h3>
        <button class="ghost icon-btn" type="button" title="Close" aria-label="Close" @click="closeRate">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>
      <form class="modal-body" @submit.prevent="saveRate">
        <p class="muted">{{ ratePartner?.legalName }}</p>
        <label>Rate (minor units / bag)</label>
        <input v-model.number="rateForm.wholesaleRateMinor" type="number" min="1" step="1" required :disabled="busy" />
        <p class="muted tiny">Example: 7000 = USD 70.00 per bag</p>
        <label>Currency</label>
        <select v-model="rateForm.currency" :disabled="busy">
          <option>USD</option>
          <option>TZS</option>
          <option>EUR</option>
        </select>
        <div class="modal-actions">
          <button class="ghost" type="button" :disabled="busy" @click="closeRate">Cancel</button>
          <button type="submit" :disabled="busy">Save rate</button>
        </div>
      </form>
    </div>
  </div>
</template>
