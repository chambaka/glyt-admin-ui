<script setup>
import { onMounted, reactive, ref, watch } from 'vue'
import { api } from '../api'
import { confirmDialog, notify } from '../dialog'
import { session } from '../session'

const q = ref('')
const rows = ref([])
const busy = ref(false)
const showDialog = ref(false)
const dialogMode = ref('create') // create | edit | view
const selected = ref(null)

const canWrite = () => ['ADMIN', 'KIA_OFFICER'].includes(session.user?.role)

const emptyForm = () => ({
  fullName: '',
  phone: '',
  email: '',
  nationality: 'TZ',
  passportNumber: ''
})

const form = reactive(emptyForm())

async function load() {
  try {
    const term = encodeURIComponent(q.value.trim())
    const path = term ? `/api/v1/customers?q=${term}` : '/api/v1/customers'
    rows.value = await api(path)
  } catch (err) {
    await notify.error(err.message)
  }
}

let searchTimer
watch(q, () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    load()
  }, 280)
})

function openCreate() {
  if (!canWrite()) return
  selected.value = null
  Object.assign(form, emptyForm())
  dialogMode.value = 'create'
  showDialog.value = true
}

function openView(row) {
  selected.value = row
  Object.assign(form, {
    fullName: row.fullName || '',
    phone: row.phone || '',
    email: row.email || '',
    nationality: row.nationality || '',
    passportNumber: row.passportNumber || ''
  })
  dialogMode.value = 'view'
  showDialog.value = true
}

function openEdit(row) {
  if (!canWrite()) return
  selected.value = row
  Object.assign(form, {
    fullName: row.fullName || '',
    phone: row.phone || '',
    email: row.email || '',
    nationality: row.nationality || 'TZ',
    passportNumber: row.passportNumber || ''
  })
  dialogMode.value = 'edit'
  showDialog.value = true
}

function closeDialog() {
  showDialog.value = false
  selected.value = null
}

async function save() {
  if (!canWrite() || dialogMode.value === 'view') return
  busy.value = true
  try {
    const body = {
      fullName: form.fullName,
      phone: form.phone,
      email: form.email,
      nationality: form.nationality,
      passportNumber: form.passportNumber
    }
    if (dialogMode.value === 'create') {
      await api('/api/v1/customers', { method: 'POST', body: JSON.stringify(body) })
      closeDialog()
      await notify.success(`${form.fullName || 'Customer'} saved.`)
    } else if (selected.value) {
      await api(`/api/v1/customers/${selected.value.id}`, { method: 'PUT', body: JSON.stringify(body) })
      closeDialog()
      await notify.success(`${form.fullName || selected.value.fullName} updated.`)
    }
    await load()
  } catch (err) {
    await notify.error(err.message)
  } finally {
    busy.value = false
  }
}

async function remove(row) {
  if (!canWrite()) return
  const ok = await confirmDialog({
    title: 'Delete customer',
    message: `Delete ${row.fullName}?`,
    detail: session.user?.role === 'ADMIN'
      ? 'Admin delete removes this customer’s bookings and bags too. Website accounts still block deletion.'
      : 'Customers with bookings or a website account cannot be deleted.',
    confirmLabel: 'Delete customer',
    tone: 'danger'
  })
  if (!ok) return
  try {
    await api(`/api/v1/customers/${row.id}`, { method: 'DELETE' })
    await notify.success(`${row.fullName} deleted.`)
    if (selected.value?.id === row.id) closeDialog()
    await load()
  } catch (err) {
    await notify.error(err.message, { title: 'Cannot delete customer' })
  }
}

function field(value) {
  return value || '—'
}

onMounted(load)
</script>

<template>
  <div class="page-toolbar">
    <p class="tagline">Travellers linked to corridor bookings</p>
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
      <button v-if="canWrite()" type="button" @click="openCreate">Add customer</button>
    </div>
  </div>

  <div class="card">
    <div class="filters">
      <input v-model="q" placeholder="Search name, phone, passport…" />
      <button
        class="ghost icon-btn"
        type="button"
        title="Search"
        aria-label="Search"
        @click="load"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="11" cy="11" r="7" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
      </button>
    </div>
    <table>
      <thead>
        <tr>
          <th>Number</th>
          <th>Name</th>
          <th>Phone</th>
          <th>Passport</th>
          <th>Nationality</th>
          <th></th>
        </tr>
      </thead>
      <tbody>
        <tr v-if="!rows.length">
          <td colspan="6" class="muted">No customers found.</td>
        </tr>
        <tr v-for="row in rows" :key="row.id">
          <td>{{ row.customerNumber || ('#' + row.id) }}</td>
          <td>{{ row.fullName }}</td>
          <td>{{ row.phone || '—' }}</td>
          <td>{{ row.passportNumber || '—' }}</td>
          <td>{{ row.nationality || '—' }}</td>
          <td>
            <div class="row-actions">
              <button
                class="ghost icon-btn"
                type="button"
                title="View customer"
                aria-label="View customer"
                @click="openView(row)"
              >
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              </button>
              <button
                v-if="canWrite()"
                class="ghost icon-btn"
                type="button"
                title="Edit customer"
                aria-label="Edit customer"
                @click="openEdit(row)"
              >
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                </svg>
              </button>
              <button
                v-if="canWrite()"
                class="ghost icon-btn danger-icon"
                type="button"
                title="Delete customer"
                aria-label="Delete customer"
                @click="remove(row)"
              >
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                  <line x1="10" y1="11" x2="10" y2="17" />
                  <line x1="14" y1="11" x2="14" y2="17" />
                </svg>
              </button>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
  </div>

  <div
    v-if="showDialog"
    class="modal-backdrop"
    role="presentation"
    @click.self="closeDialog"
  >
    <div
      class="modal-panel"
      role="dialog"
      aria-modal="true"
      :aria-labelledby="'customer-dialog-title'"
    >
      <div class="modal-head">
        <h3 id="customer-dialog-title">
          {{ dialogMode === 'create' ? 'Add customer' : dialogMode === 'edit' ? 'Edit customer' : 'Customer' }}
        </h3>
        <button
          class="ghost icon-btn"
          type="button"
          title="Close"
          aria-label="Close"
          @click="closeDialog"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>

      <div class="modal-body">
        <template v-if="dialogMode === 'view'">
          <div class="detail-grid">
            <div>
              <span class="detail-label">Number</span>
              <strong>{{ field(selected?.customerNumber) }}</strong>
            </div>
            <div>
              <span class="detail-label">Name</span>
              <strong>{{ field(form.fullName) }}</strong>
            </div>
            <div>
              <span class="detail-label">Phone</span>
              <strong>{{ field(form.phone) }}</strong>
            </div>
            <div>
              <span class="detail-label">Email</span>
              <strong>{{ field(form.email) }}</strong>
            </div>
            <div>
              <span class="detail-label">Passport</span>
              <strong>{{ field(form.passportNumber) }}</strong>
            </div>
            <div>
              <span class="detail-label">Nationality</span>
              <strong>{{ field(form.nationality) }}</strong>
            </div>
          </div>
        </template>
        <template v-else>
          <label class="field">
            <span>Full name</span>
            <input v-model="form.fullName" :disabled="busy" autocomplete="name" />
          </label>
          <label class="field">
            <span>Mobile number</span>
            <input v-model="form.phone" :disabled="busy" autocomplete="tel" />
          </label>
          <label class="field">
            <span>Email</span>
            <input v-model="form.email" type="email" :disabled="busy" autocomplete="email" />
          </label>
          <label class="field">
            <span>Passport number</span>
            <input v-model="form.passportNumber" :disabled="busy" />
          </label>
          <label class="field">
            <span>Nationality (ISO code)</span>
            <input v-model="form.nationality" maxlength="2" :disabled="busy" placeholder="TZ" />
          </label>
        </template>

        <div class="modal-actions">
          <button class="ghost" type="button" @click="closeDialog">
            {{ dialogMode === 'view' ? 'Close' : 'Cancel' }}
          </button>
          <button
            v-if="dialogMode === 'view' && canWrite()"
            type="button"
            @click="dialogMode = 'edit'"
          >
            Edit
          </button>
          <button
            v-if="dialogMode !== 'view'"
            type="button"
            :disabled="busy"
            @click="save"
          >
            {{ busy ? 'Saving…' : 'Save' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
