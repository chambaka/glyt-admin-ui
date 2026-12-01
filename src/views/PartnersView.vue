<script setup>
import { onMounted, ref } from 'vue'
import { api } from '../api'
import { confirmDialog, notify } from '../dialog'

const rows = ref([])

async function load() {
  try {
    rows.value = await api('/api/v1/partners')
  } catch (err) {
    await notify.error(err.message)
  }
}

async function approve(row) {
  const ok = await confirmDialog({
    title: 'Approve partner',
    message: `Approve ${row.legalName}? They can sign in to the partner portal and book at the Configuration wholesale rate.`,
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

onMounted(load)
</script>

<template>
  <div class="page-toolbar">
    <p class="tagline">
      Wholesale partners and referral codes. Partner booking fees use the wholesale rate under
      <strong>Configuration → Pricing</strong>.
    </p>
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
          <th>Status</th>
          <th></th>
        </tr>
      </thead>
      <tbody>
        <tr v-if="!rows.length">
          <td colspan="6" class="muted">No partners yet.</td>
        </tr>
        <tr v-for="row in rows" :key="row.id">
          <td>
            <strong>{{ row.legalName }}</strong>
            <div class="muted tiny">{{ row.country }}</div>
          </td>
          <td>{{ row.contactPerson }}</td>
          <td>{{ row.email }}</td>
          <td><code>{{ row.referralCode }}</code></td>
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
</template>
