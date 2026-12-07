<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { api } from '../api'
import { notify } from '../dialog'
import { session } from '../session'
import SupportView from './SupportView.vue'

const queues = [
  { id: 'mine', label: 'Mine' },
  { id: 'unassigned', label: 'Unassigned' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'critical', label: 'Critical' },
  { id: 'lost', label: 'Lost & Found' }
]

const deskTab = ref(session.cxTab === 'inbox' ? 'inbox' : 'cases')
const queue = ref('mine')
const rows = ref([])
const selected = ref(null)
const searchQ = ref('')
const searchHits = ref([])
const verified = ref(false)
const busy = ref(false)
const showCreate = ref(false)

const canWrite = computed(() => ['ADMIN', 'CX_OFFICER'].includes(session.user?.role))

const createForm = reactive({
  category: 'GENERAL',
  priority: 'NORMAL',
  description: '',
  bookingId: '',
  bagId: '',
  customerId: ''
})

const interactionForm = reactive({
  channel: 'CALL',
  summary: '',
  followUpAt: ''
})

const patchForm = reactive({
  status: '',
  priority: '',
  ownerId: '',
  resolutionNotes: ''
})

async function loadQueue() {
  try {
    rows.value = await api(`/api/v1/cx/cases?filter=${encodeURIComponent(queue.value)}`)
  } catch (err) {
    await notify.error(err.message)
  }
}

async function openCase(id) {
  busy.value = true
  try {
    selected.value = await api(`/api/v1/cx/cases/${id}`)
    patchForm.status = selected.value.status || ''
    patchForm.priority = selected.value.priority || 'NORMAL'
    patchForm.ownerId = selected.value.ownerId ? String(selected.value.ownerId) : ''
    patchForm.resolutionNotes = selected.value.resolutionNotes || ''
    interactionForm.channel = 'CALL'
    interactionForm.summary = ''
    interactionForm.followUpAt = ''
  } catch (err) {
    await notify.error(err.message)
  } finally {
    busy.value = false
  }
}

async function runSearch() {
  const q = searchQ.value.trim()
  if (!q) {
    searchHits.value = []
    return
  }
  try {
    const flag = verified.value ? '&verified=true' : ''
    searchHits.value = await api(`/api/v1/cx/search?q=${encodeURIComponent(q)}${flag}`)
  } catch (err) {
    await notify.error(err.message)
  }
}

async function createCase() {
  if (!canWrite.value) return
  busy.value = true
  try {
    const body = {
      category: createForm.category.trim(),
      priority: createForm.priority,
      description: createForm.description.trim(),
      bookingId: createForm.bookingId ? Number(createForm.bookingId) : null,
      bagId: createForm.bagId ? Number(createForm.bagId) : null,
      customerId: createForm.customerId ? Number(createForm.customerId) : null
    }
    const created = await api('/api/v1/cx/cases', { method: 'POST', body: JSON.stringify(body) })
    showCreate.value = false
    createForm.description = ''
    await notify.success(`Case ${created.caseNumber} opened.`)
    await loadQueue()
    await openCase(created.id)
  } catch (err) {
    await notify.error(err.message)
  } finally {
    busy.value = false
  }
}

async function savePatch() {
  if (!canWrite.value || !selected.value) return
  busy.value = true
  try {
    const body = {
      status: patchForm.status || null,
      priority: patchForm.priority || null,
      ownerId: patchForm.ownerId === '' ? null : Number(patchForm.ownerId),
      resolutionNotes: patchForm.resolutionNotes || null
    }
    selected.value = await api(`/api/v1/cx/cases/${selected.value.id}`, {
      method: 'PATCH',
      body: JSON.stringify(body)
    })
    await notify.success('Case updated.')
    await loadQueue()
  } catch (err) {
    await notify.error(err.message)
  } finally {
    busy.value = false
  }
}

async function assignToMe() {
  if (!canWrite.value || !selected.value) return
  patchForm.ownerId = String(session.user.id)
  if (patchForm.status === 'OPEN') patchForm.status = 'ASSIGNED'
  await savePatch()
}

async function addInteraction() {
  if (!canWrite.value || !selected.value) return
  busy.value = true
  try {
    await api(`/api/v1/cx/cases/${selected.value.id}/interactions`, {
      method: 'POST',
      body: JSON.stringify({
        channel: interactionForm.channel,
        summary: interactionForm.summary.trim(),
        followUpAt: interactionForm.followUpAt || null
      })
    })
    interactionForm.summary = ''
    interactionForm.followUpAt = ''
    await notify.success('Interaction logged.')
    await openCase(selected.value.id)
    await loadQueue()
  } catch (err) {
    await notify.error(err.message)
  } finally {
    busy.value = false
  }
}

async function reopen() {
  if (!canWrite.value || !selected.value) return
  busy.value = true
  try {
    selected.value = await api(`/api/v1/cx/cases/${selected.value.id}/reopen`, { method: 'POST', body: '{}' })
    await notify.success('Case reopened.')
    await loadQueue()
  } catch (err) {
    await notify.error(err.message)
  } finally {
    busy.value = false
  }
}

function useHit(hit) {
  if (hit.customerId) createForm.customerId = String(hit.customerId)
  if (hit.bookingId) createForm.bookingId = String(hit.bookingId)
  if (hit.bagId) createForm.bagId = String(hit.bagId)
  showCreate.value = true
}

watch(queue, loadQueue)
watch(deskTab, (tab) => {
  session.cxTab = tab
})
onMounted(() => {
  if (session.cxTab === 'inbox') deskTab.value = 'inbox'
  loadQueue()
})
</script>

<template>
  <div class="page-toolbar">
    <p class="tagline">Customer experience queues, support inbox, and case work</p>
    <div class="toolbar-actions">
      <div class="segmented">
        <button type="button" :class="{ on: deskTab === 'cases' }" @click="deskTab = 'cases'">Cases</button>
        <button type="button" :class="{ on: deskTab === 'inbox' }" @click="deskTab = 'inbox'">Support inbox</button>
      </div>
      <button
        v-if="canWrite && deskTab === 'cases'"
        type="button"
        @click="showCreate = !showCreate"
      >{{ showCreate ? 'Close form' : 'New case' }}</button>
      <button
        v-if="deskTab === 'cases'"
        class="ghost icon-btn"
        type="button"
        title="Refresh"
        aria-label="Refresh"
        @click="loadQueue"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round">
          <path d="M20 12a8 8 0 1 1-2.34-5.66" />
          <polyline points="20 4 20 9 15 9" />
        </svg>
      </button>
    </div>
  </div>

  <SupportView v-if="deskTab === 'inbox'" />

  <template v-if="deskTab === 'cases'">
  <div class="card">
    <div class="filters">
      <label class="field grow">
        <span>Customer 360 search</span>
        <input v-model="searchQ" type="search" placeholder="Booking ref, bag code, name, phone, email" @keyup.enter="runSearch" />
      </label>
      <label class="check-row">
        <input v-model="verified" type="checkbox" @change="runSearch" />
        Reveal full phone/email
      </label>
      <button type="button" class="ghost" @click="runSearch">Search</button>
    </div>
    <div v-if="searchHits.length" class="cx-hits">
      <button
        v-for="hit in searchHits"
        :key="`${hit.type}-${hit.id}`"
        type="button"
        class="ghost cx-hit"
        @click="useHit(hit)"
      >
        <strong>{{ hit.type }}</strong>
        <span>{{ hit.label }}</span>
        <span class="muted">{{ hit.secondary }}</span>
        <span class="muted">{{ hit.phone || '—' }} · {{ hit.email || '—' }}</span>
      </button>
    </div>
  </div>

  <div v-if="showCreate && canWrite" class="card">
    <h3>Open support case</h3>
    <div class="filters">
      <label class="field">
        <span>Category</span>
        <input v-model="createForm.category" />
      </label>
      <label class="field">
        <span>Priority</span>
        <select v-model="createForm.priority">
          <option>NORMAL</option>
          <option>HIGH</option>
          <option>CRITICAL</option>
        </select>
      </label>
      <label class="field">
        <span>Customer ID</span>
        <input v-model="createForm.customerId" inputmode="numeric" />
      </label>
      <label class="field">
        <span>Booking ID</span>
        <input v-model="createForm.bookingId" inputmode="numeric" />
      </label>
      <label class="field">
        <span>Bag ID</span>
        <input v-model="createForm.bagId" inputmode="numeric" />
      </label>
    </div>
    <label class="field">
      <span>Description</span>
      <textarea v-model="createForm.description" rows="3" required />
    </label>
    <div class="toolbar-actions">
      <button type="button" :disabled="busy" @click="createCase">{{ busy ? 'Saving…' : 'Create case' }}</button>
    </div>
  </div>

  <div class="cx-layout">
    <div class="card">
      <div class="filters">
        <button
          v-for="item in queues"
          :key="item.id"
          type="button"
          class="ghost"
          :class="{ on: queue === item.id }"
          @click="queue = item.id"
        >{{ item.label }}</button>
      </div>
      <table>
        <thead>
          <tr>
            <th>Case</th>
            <th>Priority</th>
            <th>Status</th>
            <th>Customer</th>
            <th>Due</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="row in rows"
            :key="row.id"
            :class="{ overdue: row.overdue, selected: selected?.id === row.id }"
            @click="openCase(row.id)"
          >
            <td>
              <strong>{{ row.caseNumber }}</strong>
              <div class="muted">{{ row.category }}</div>
            </td>
            <td>{{ row.priority }}</td>
            <td>{{ row.status }}</td>
            <td>{{ row.customerName || '—' }}</td>
            <td>{{ row.overdue ? 'OVERDUE' : (row.dueAt || '—') }}</td>
          </tr>
          <tr v-if="!rows.length">
            <td colspan="5" class="ok">No cases in this queue.</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="selected" class="card">
      <div class="page-toolbar">
        <div>
          <div class="eyebrow">{{ selected.caseNumber }}</div>
          <h3>{{ selected.category }} · {{ selected.status }}</h3>
          <p class="muted">{{ selected.description }}</p>
        </div>
        <div v-if="canWrite" class="toolbar-actions">
          <button class="ghost" type="button" :disabled="busy" @click="assignToMe">Assign to me</button>
          <button
            v-if="selected.status === 'RESOLVED' || selected.status === 'CLOSED'"
            class="ghost"
            type="button"
            :disabled="busy"
            @click="reopen"
          >Reopen</button>
        </div>
      </div>

      <div class="filters">
        <div><span class="muted">Customer</span><div>{{ selected.customerName || '—' }}</div></div>
        <div><span class="muted">Booking</span><div>{{ selected.bookingNumber || '—' }}</div></div>
        <div><span class="muted">Bags</span><div>{{ selected.bagCodes?.join(', ') || '—' }}</div></div>
        <div><span class="muted">Owner</span><div>{{ selected.ownerName || 'Unassigned' }}</div></div>
        <div><span class="muted">Due</span><div>{{ selected.dueAt || '—' }}{{ selected.overdue ? ' (overdue)' : '' }}</div></div>
      </div>

      <template v-if="canWrite">
        <div class="filters">
          <label class="field">
            <span>Status</span>
            <select v-model="patchForm.status">
              <option>OPEN</option>
              <option>ASSIGNED</option>
              <option>IN_PROGRESS</option>
              <option>AWAITING_CUSTOMER</option>
              <option>AWAITING_DEPARTMENT</option>
              <option>RESOLVED</option>
              <option>CLOSED</option>
            </select>
          </label>
          <label class="field">
            <span>Priority</span>
            <select v-model="patchForm.priority">
              <option>NORMAL</option>
              <option>HIGH</option>
              <option>CRITICAL</option>
            </select>
          </label>
          <label class="field">
            <span>Owner user ID</span>
            <input v-model="patchForm.ownerId" inputmode="numeric" placeholder="blank = unassign" />
          </label>
        </div>
        <label class="field">
          <span>Resolution notes</span>
          <textarea v-model="patchForm.resolutionNotes" rows="2" />
        </label>
        <button type="button" :disabled="busy" @click="savePatch">Save case</button>
      </template>

      <h4>Interactions</h4>
      <ul class="cx-interactions">
        <li v-for="note in selected.interactions || []" :key="note.id">
          <strong>{{ note.channel }}</strong>
          <span class="muted">{{ note.officerName }} · {{ note.createdAt }}</span>
          <div>{{ note.summary }}</div>
        </li>
        <li v-if="!(selected.interactions || []).length" class="muted">No interactions yet.</li>
      </ul>

      <form v-if="canWrite" class="cx-interaction-form" @submit.prevent="addInteraction">
        <label class="field">
          <span>Channel</span>
          <select v-model="interactionForm.channel">
            <option>CALL</option>
            <option>WHATSAPP</option>
            <option>EMAIL</option>
            <option>OTHER</option>
          </select>
        </label>
        <label class="field grow">
          <span>Summary</span>
          <input v-model="interactionForm.summary" required />
        </label>
        <label class="field">
          <span>Follow-up (ISO)</span>
          <input v-model="interactionForm.followUpAt" placeholder="optional" />
        </label>
        <button type="submit" :disabled="busy">Log</button>
      </form>
    </div>
  </div>
  </template>
</template>

<style scoped>
.cx-layout {
  display: grid;
  gap: 1rem;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
}
.cx-hits {
  display: grid;
  gap: 0.5rem;
  margin-top: 0.75rem;
}
.cx-hit {
  display: grid;
  gap: 0.15rem;
  text-align: left;
  padding: 0.65rem 0.75rem;
  border: 1px solid color-mix(in srgb, currentColor 12%, transparent);
}
.cx-interactions {
  list-style: none;
  padding: 0;
  margin: 0.75rem 0 1rem;
  display: grid;
  gap: 0.65rem;
}
.cx-interaction-form {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  align-items: end;
}
.grow {
  flex: 1 1 12rem;
}
tr.selected td {
  background: color-mix(in srgb, currentColor 6%, transparent);
}
tr.overdue td {
  color: #9a3412;
}
@media (max-width: 960px) {
  .cx-layout {
    grid-template-columns: 1fr;
  }
}
</style>
