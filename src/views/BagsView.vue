<script setup>
import { onMounted, ref, watch } from 'vue'
import { api } from '../api'
import { confirmDialog, notify } from '../dialog'

const props = defineProps({
  initialStatus: { type: String, default: '' }
})

const q = ref('')
const status = ref(props.initialStatus || '')
const rows = ref([])
const selected = ref(null)

async function search() {
  try {
    const params = new URLSearchParams()
    if (q.value.trim()) params.set('q', q.value.trim())
    if (status.value) params.set('status', status.value)
    const qs = params.toString()
    rows.value = await api(`/api/v1/bags${qs ? `?${qs}` : ''}`)
    selected.value = null
  } catch (err) {
    await notify.error(err.message)
  }
}

let searchTimer
watch(q, () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    search()
  }, 280)
})

watch(
  () => props.initialStatus,
  (value) => {
    status.value = value || ''
    search()
  }
)

onMounted(search)

async function openBag(row) {
  try {
    selected.value = await api(`/api/v1/bags/${row.id}`)
  } catch (err) {
    await notify.error(err.message)
  }
}

async function deleteBag(row, event) {
  event?.stopPropagation?.()
  const ok = await confirmDialog({
    title: 'Delete bag',
    message: `Delete ${row.code}?`,
    detail: 'Only bags that have not been handed to the airline can be deleted. This cannot be undone.',
    confirmLabel: 'Delete bag',
    tone: 'danger'
  })
  if (!ok) return
  try {
    await api(`/api/v1/bags/${row.id}`, { method: 'DELETE' })
    await notify.success(`${row.code} deleted.`)
    if (selected.value?.id === row.id) selected.value = null
    await search()
  } catch (err) {
    await notify.error(err.message, { title: 'Cannot delete bag' })
  }
}
</script>

<template>
  <div class="page-toolbar">
    <p class="tagline">Search corridor bags by code, customer, phone, or passport</p>
    <div class="toolbar-actions">
      <button
        class="ghost icon-btn"
        type="button"
        title="Refresh"
        aria-label="Refresh"
        @click="search"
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
      <input v-model="q" placeholder="Bag, name, phone, passport — type to search" />
      <select v-model="status" @change="search">
        <option value="">All custody stages</option>
        <option value="RECEIVED_KIA">Received at KIA</option>
        <option value="SEALED">Sealed / ready for airline</option>
        <option value="HANDED_AIRLINE">With airline</option>
        <option value="RECEIVED_ZNZ">Received in Zanzibar</option>
        <option value="STORED">Zanzibar storage</option>
        <option value="READY">Hotel delivery / handover</option>
        <option value="IN_TRANSIT_HOTEL">En route to hotel</option>
        <option value="DELIVERED_HOTEL">Delivered to hotel</option>
        <option value="COLLECTED">Collected</option>
      </select>
      <button
        class="ghost icon-btn"
        type="button"
        title="Search"
        aria-label="Search"
        @click="search"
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
          <th>Code</th>
          <th>Customer</th>
          <th>Status</th>
          <th>Location</th>
          <th></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="row.id" class="clickable" @click="openBag(row)">
          <td>{{ row.code }}</td>
          <td>{{ row.customerName }}</td>
          <td>{{ row.statusLabel || row.status }}</td>
          <td>{{ row.currentLocation }}</td>
          <td>
            <div class="row-actions">
              <button
                class="ghost icon-btn danger-icon"
                type="button"
                title="Delete bag"
                aria-label="Delete bag"
                @click="deleteBag(row, $event)"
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
  <div v-if="selected" class="card">
    <h3>{{ selected.code }} · {{ selected.customer?.fullName }}</h3>
    <p>{{ selected.statusLabel }} · {{ selected.currentLocation }}</p>
    <p>Seal {{ selected.sealNumber || '—' }} · Storage {{ selected.storageCode || '—' }}</p>
    <p v-if="selected.shareMessage" class="muted">{{ selected.shareMessage }}</p>
  </div>
</template>
