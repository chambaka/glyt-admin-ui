<script setup>
import { computed, onMounted, ref } from 'vue'
import { api, downloadFile, uploadForm } from '../api'
import { confirmDialog, notify } from '../dialog'
import { session } from '../session'

const rows = ref([])
const status = ref('SUBMITTED')
const selected = ref(null)
const busy = ref(false)
const docType = ref('LPO')
const fileInput = ref(null)

const canWriteFinance = computed(
  () => session.user?.role === 'ADMIN' || session.user?.role === 'FINANCE_OFFICER'
)

const requiredTypes = ['LPO', 'AWB', 'INVOICE', 'PAYMENT_PROOF']

async function load() {
  try {
    const query = status.value ? `?status=${encodeURIComponent(status.value)}` : ''
    rows.value = await api(`/api/v1/shipments${query}`)
    if (selected.value) {
      const refreshed = rows.value.find((row) => row.id === selected.value.id)
      if (refreshed) selected.value = refreshed
      else selected.value = await api(`/api/v1/shipments/${selected.value.id}`)
    }
  } catch (err) {
    await notify.error(err.message)
  }
}

async function open(row) {
  try {
    selected.value = await api(`/api/v1/shipments/${row.id}`)
  } catch (err) {
    await notify.error(err.message)
  }
}

function hasDoc(type) {
  return (selected.value?.documents || []).some((doc) => doc.documentType === type)
}

async function uploadSelected() {
  if (!selected.value || !fileInput.value?.files?.length) {
    await notify.warn('Choose a file to upload.')
    return
  }
  busy.value = true
  try {
    const form = new FormData()
    form.append('file', fileInput.value.files[0])
    await uploadForm(
      `/api/v1/shipments/${selected.value.id}/documents?documentType=${encodeURIComponent(docType.value)}`,
      form
    )
    await notify.success(`${docType.value} uploaded.`)
    fileInput.value.value = ''
    selected.value = await api(`/api/v1/shipments/${selected.value.id}`)
    await load()
  } catch (err) {
    await notify.error(err.message, { title: 'Upload failed' })
  } finally {
    busy.value = false
  }
}

async function markPaid() {
  if (!selected.value) return
  const ok = await confirmDialog({
    title: 'Mark Payment Completed',
    message: `Unlock airline dispatch for ${selected.value.code}?`,
    detail: 'All four cargo documents must already be uploaded.',
    confirmLabel: 'Payment Completed',
    tone: 'warn'
  })
  if (!ok) return
  busy.value = true
  try {
    selected.value = await api(`/api/v1/shipments/${selected.value.id}/payment-completed`, {
      method: 'POST',
      body: '{}'
    })
    await notify.success(`${selected.value.code} is Payment Completed.`)
    await load()
  } catch (err) {
    await notify.error(err.message, { title: 'Payment gate failed' })
  } finally {
    busy.value = false
  }
}

async function downloadDoc(doc) {
  try {
    await downloadFile(
      `/api/v1/shipments/documents/${doc.id}/file`,
      doc.originalFilename || `${doc.documentType}.bin`,
      'Document download failed'
    )
  } catch (err) {
    await notify.error(err.message)
  }
}

onMounted(load)
</script>

<template>
  <div class="page-toolbar">
    <p class="tagline">Finance shipments — cargo docs and Payment Completed gate</p>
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
    <div class="filters">
      <label class="field">
        <span>Status</span>
        <select v-model="status" @change="load">
          <option value="">All</option>
          <option>DRAFT</option>
          <option>SUBMITTED</option>
          <option>PAYMENT_COMPLETED</option>
          <option>DISPATCHED</option>
          <option>CANCELLED</option>
        </select>
      </label>
    </div>
    <table>
      <thead>
        <tr>
          <th>Code</th>
          <th>Status</th>
          <th>Booking</th>
          <th>Bags</th>
          <th>Weight</th>
          <th>Submitted</th>
          <th></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="row.id" :class="{ on: selected?.id === row.id }">
          <td>{{ row.code }}</td>
          <td>{{ row.status }}</td>
          <td>{{ row.bookingNumber || '—' }}</td>
          <td>{{ row.bagCount }}</td>
          <td>{{ row.totalWeightKg.toFixed(1) }} kg</td>
          <td>{{ row.submittedAt ? row.submittedAt.slice(0, 16).replace('T', ' ') : '—' }}</td>
          <td>
            <button class="ghost" type="button" @click="open(row)">Open</button>
          </td>
        </tr>
      </tbody>
    </table>
  </div>

  <div v-if="selected" class="card" style="margin-top: 1rem">
    <div class="page-toolbar" style="margin-bottom: 0.75rem">
      <div>
        <strong>{{ selected.code }}</strong>
        <p class="tagline">{{ selected.status }} · {{ selected.bagCount }} bags · {{ selected.totalWeightKg.toFixed(1) }} kg</p>
      </div>
      <div class="toolbar-actions" v-if="canWriteFinance && selected.status === 'SUBMITTED'">
        <button class="primary" type="button" :disabled="busy" @click="markPaid">
          Mark Payment Completed
        </button>
      </div>
    </div>

    <p v-if="selected.missingDocumentTypes?.length" class="tagline">
      Missing: {{ selected.missingDocumentTypes.join(', ') }}
    </p>
    <p v-else class="tagline">All required documents present. Payment gate {{ selected.paymentGateOpen ? 'open' : 'closed' }}.</p>

    <h3 style="margin: 1rem 0 0.5rem; font-size: 1rem">Bags</h3>
    <table>
      <thead>
        <tr>
          <th>Code</th>
          <th>Customer</th>
          <th>Status</th>
          <th>Weight</th>
          <th>Seal</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="bag in selected.bags" :key="bag.id">
          <td>{{ bag.code }}</td>
          <td>{{ bag.customerName }}</td>
          <td>{{ bag.status }}</td>
          <td>{{ bag.weightKg }} kg</td>
          <td>{{ bag.sealNumber || '—' }}</td>
        </tr>
      </tbody>
    </table>

    <h3 style="margin: 1rem 0 0.5rem; font-size: 1rem">Documents</h3>
    <div class="filters" v-if="canWriteFinance && (selected.status === 'SUBMITTED' || selected.status === 'PAYMENT_COMPLETED')">
      <label class="field">
        <span>Type</span>
        <select v-model="docType" :disabled="busy">
          <option v-for="type in requiredTypes" :key="type">{{ type }}</option>
        </select>
      </label>
      <label class="field field-wide">
        <span>File</span>
        <input ref="fileInput" type="file" accept=".pdf,image/*" :disabled="busy" />
      </label>
      <button class="ghost" type="button" :disabled="busy" @click="uploadSelected">Upload</button>
    </div>
    <ul class="doc-list">
      <li v-for="type in requiredTypes" :key="type">
        <strong>{{ type }}</strong>
        <span v-if="hasDoc(type)">
          {{ selected.documents.find((d) => d.documentType === type)?.originalFilename }}
          <button
            class="ghost"
            type="button"
            @click="downloadDoc(selected.documents.find((d) => d.documentType === type))"
          >
            Download
          </button>
        </span>
        <span v-else class="muted">Not uploaded</span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.doc-list {
  list-style: none;
  padding: 0;
  margin: 0.75rem 0 0;
  display: grid;
  gap: 0.5rem;
}
.doc-list li {
  display: flex;
  gap: 0.75rem;
  align-items: center;
  flex-wrap: wrap;
}
.muted {
  opacity: 0.65;
}
tr.on td {
  background: color-mix(in srgb, var(--accent, #0f766e) 12%, transparent);
}
</style>
