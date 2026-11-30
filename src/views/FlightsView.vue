<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { api } from '../api'
import { confirmDialog, notify } from '../dialog'
import { session } from '../session'

const rows = ref([])
const busy = ref(false)
const showDialog = ref(false)
const dialogMode = ref('create')
const selected = ref(null)
const filterCorridor = ref('')

const isAdmin = () => session.user?.role === 'ADMIN'

const emptyForm = () => ({
  code: '',
  corridor: 'INTERNATIONAL_ARRIVAL',
  routeNote: '',
  airlineCode: '',
  sortOrder: 100,
  active: true
})

const form = reactive(emptyForm())

const filtered = computed(() => {
  if (!filterCorridor.value) return rows.value
  return rows.value.filter((row) => row.corridor === filterCorridor.value)
})

async function load() {
  try {
    rows.value = await api('/api/v1/config/flights')
  } catch (err) {
    await notify.error(err.message)
  }
}

function openCreate() {
  selected.value = null
  Object.assign(form, emptyForm())
  if (filterCorridor.value) form.corridor = filterCorridor.value
  dialogMode.value = 'create'
  showDialog.value = true
}

function openEdit(row) {
  selected.value = row
  form.code = row.code || ''
  form.corridor = row.corridor || 'INTERNATIONAL_ARRIVAL'
  form.routeNote = row.routeNote || ''
  form.airlineCode = row.airlineCode || ''
  form.sortOrder = row.sortOrder ?? 100
  form.active = row.active !== false
  dialogMode.value = 'edit'
  showDialog.value = true
}

function closeDialog() {
  showDialog.value = false
  selected.value = null
}

async function save() {
  if (!isAdmin()) return
  busy.value = true
  try {
    if (dialogMode.value === 'create') {
      await api('/api/v1/config/flights', {
        method: 'POST',
        body: JSON.stringify(form)
      })
      closeDialog()
      await notify.success(`Flight ${form.code} created.`)
    } else if (selected.value) {
      await api(`/api/v1/config/flights/${selected.value.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          routeNote: form.routeNote,
          airlineCode: form.airlineCode,
          sortOrder: form.sortOrder,
          active: form.active
        })
      })
      closeDialog()
      await notify.success(`Flight ${selected.value.code} updated.`)
    }
    await load()
  } catch (err) {
    await notify.error(err.message)
  } finally {
    busy.value = false
  }
}

async function toggleActive(row) {
  if (!isAdmin()) return
  const next = row.active === false
  const ok = await confirmDialog({
    title: next ? 'Activate flight' : 'Deactivate flight',
    message: next
      ? `Activate ${row.code}?`
      : `Deactivate ${row.code}?`,
    detail: next
      ? 'It will appear again in booking flight dropdowns.'
      : 'It will be hidden from new bookings. Existing bookings keep the flight text.',
    confirmLabel: next ? 'Activate' : 'Deactivate',
    tone: next ? 'info' : 'warn'
  })
  if (!ok) return
  try {
    await api(`/api/v1/config/flights/${row.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ active: next })
    })
    await notify.success(next ? `${row.code} activated.` : `${row.code} deactivated.`)
    await load()
  } catch (err) {
    await notify.error(err.message)
  }
}

async function remove(row) {
  if (!isAdmin()) return
  const ok = await confirmDialog({
    title: 'Delete flight',
    message: `Delete ${row.code}?`,
    detail: 'Bookings that already used this code keep the text. Prefer deactivate if unsure.',
    confirmLabel: 'Delete',
    tone: 'danger'
  })
  if (!ok) return
  try {
    await api(`/api/v1/config/flights/${row.id}`, { method: 'DELETE' })
    await notify.success(`${row.code} deleted.`)
    await load()
  } catch (err) {
    await notify.error(err.message, { title: 'Cannot delete flight' })
  }
}

function corridorLabel(value) {
  if (value === 'ZNZ') return 'Zanzibar'
  if (value === 'INTERNATIONAL_ARRIVAL') return 'Intl arrival'
  return value || '—'
}

onMounted(load)
</script>

<template>
  <div class="page-toolbar" style="margin-top: 28px">
    <p class="tagline">Known flights for booking dropdowns (international arrivals + Zanzibar)</p>
    <div class="toolbar-actions">
      <select v-model="filterCorridor" style="margin-right: 8px">
        <option value="">All corridors</option>
        <option value="INTERNATIONAL_ARRIVAL">International arrival</option>
        <option value="ZNZ">Zanzibar</option>
      </select>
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
      <button v-if="isAdmin()" type="button" @click="openCreate">Add flight</button>
    </div>
  </div>

  <div class="card">
    <table>
      <thead>
        <tr>
          <th>Code</th>
          <th>Corridor</th>
          <th>Route</th>
          <th>Airline</th>
          <th>Order</th>
          <th>Status</th>
          <th v-if="isAdmin()"></th>
        </tr>
      </thead>
      <tbody>
        <tr v-if="!filtered.length">
          <td :colspan="isAdmin() ? 7 : 6" class="muted">No flights configured yet.</td>
        </tr>
        <tr v-for="row in filtered" :key="row.id">
          <td>{{ row.code }}</td>
          <td>{{ corridorLabel(row.corridor) }}</td>
          <td>{{ row.routeNote || '—' }}</td>
          <td>{{ row.airlineCode || '—' }}</td>
          <td>{{ row.sortOrder }}</td>
          <td>{{ row.active ? 'Active' : 'Inactive' }}</td>
          <td v-if="isAdmin()">
            <div class="row-actions">
              <button
                class="ghost icon-btn"
                type="button"
                title="Edit flight"
                aria-label="Edit flight"
                @click="openEdit(row)"
              >
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                </svg>
              </button>
              <button
                class="ghost icon-btn"
                :class="{ 'danger-icon': row.active !== false }"
                type="button"
                :title="row.active === false ? 'Activate flight' : 'Deactivate flight'"
                :aria-label="row.active === false ? 'Activate flight' : 'Deactivate flight'"
                @click="toggleActive(row)"
              >
                <svg
                  v-if="row.active === false"
                  viewBox="0 0 24 24"
                  width="16"
                  height="16"
                  aria-hidden="true"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path d="M18.36 6.64A9 9 0 1 1 5.64 6.64" />
                  <line x1="12" y1="2" x2="12" y2="12" />
                </svg>
                <svg
                  v-else
                  viewBox="0 0 24 24"
                  width="16"
                  height="16"
                  aria-hidden="true"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <circle cx="12" cy="12" r="9" />
                  <line x1="9" y1="9" x2="15" y2="15" />
                  <line x1="15" y1="9" x2="9" y2="15" />
                </svg>
              </button>
              <button
                class="ghost icon-btn danger-icon"
                type="button"
                title="Delete flight"
                aria-label="Delete flight"
                @click="remove(row)"
              >
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                  <path d="M10 11v6" />
                  <path d="M14 11v6" />
                  <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                </svg>
              </button>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
  </div>

  <div v-if="showDialog" class="modal-backdrop" @click.self="closeDialog">
    <div class="modal-panel card" role="dialog" aria-modal="true">
      <h3>{{ dialogMode === 'create' ? 'Add flight' : 'Edit flight' }}</h3>
      <label class="field">
        <span>Flight code</span>
        <input v-model="form.code" :disabled="dialogMode === 'edit'" maxlength="16" placeholder="e.g. KQ 480" />
      </label>
      <label class="field">
        <span>Corridor</span>
        <select v-model="form.corridor" :disabled="dialogMode === 'edit'">
          <option value="INTERNATIONAL_ARRIVAL">International arrival</option>
          <option value="ZNZ">Zanzibar</option>
        </select>
      </label>
      <label class="field">
        <span>Route note</span>
        <input v-model="form.routeNote" maxlength="80" placeholder="Nairobi → JRO" />
      </label>
      <label class="field">
        <span>Airline code</span>
        <input v-model="form.airlineCode" maxlength="8" placeholder="KQ" />
      </label>
      <label class="field">
        <span>Sort order</span>
        <input v-model.number="form.sortOrder" type="number" min="0" />
      </label>
      <label class="check-row">
        <input v-model="form.active" type="checkbox" />
        Active (shown in dropdowns)
      </label>
      <div class="row-actions" style="margin-top: 16px; justify-content: flex-end">
        <button class="ghost" type="button" @click="closeDialog">Cancel</button>
        <button type="button" :disabled="busy" @click="save">
          {{ busy ? 'Saving…' : 'Save' }}
        </button>
      </div>
    </div>
  </div>
</template>
