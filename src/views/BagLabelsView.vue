<script setup>
import { computed, onMounted, ref } from 'vue'
import { api, downloadFile } from '../api'
import { confirmDialog, notify } from '../dialog'
import { session } from '../session'

const rows = ref([])
const busy = ref(false)
const allocateCount = ref(50)
const statusFilter = ref('UNUSED')
const lastBatchId = ref('')

const isAdmin = computed(() => session.user?.role === 'ADMIN')

const batches = computed(() => {
  const map = new Map()
  for (const row of rows.value) {
    const existing = map.get(row.batchId) || {
      batchId: row.batchId,
      total: 0,
      unused: 0,
      claimed: 0,
      voided: 0,
      createdAt: row.createdAt
    }
    existing.total += 1
    if (row.status === 'UNUSED') existing.unused += 1
    if (row.status === 'CLAIMED') existing.claimed += 1
    if (row.status === 'VOID') existing.voided += 1
    if (row.createdAt > existing.createdAt) existing.createdAt = row.createdAt
    map.set(row.batchId, existing)
  }
  return [...map.values()].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
})

async function load() {
  if (!isAdmin.value) return
  try {
    const params = new URLSearchParams()
    if (statusFilter.value) params.set('status', statusFilter.value)
    const query = params.toString()
    rows.value = await api(`/api/v1/bag-labels${query ? `?${query}` : ''}`)
  } catch (err) {
    await notify.error(err.message)
  }
}

async function allocate() {
  if (!isAdmin.value) return
  const count = Number(allocateCount.value)
  if (!Number.isInteger(count) || count < 1 || count > 500) {
    await notify.error('Choose between 1 and 500 labels.')
    return
  }
  busy.value = true
  try {
    const batch = await api('/api/v1/bag-labels/allocate', {
      method: 'POST',
      body: JSON.stringify({ count })
    })
    lastBatchId.value = batch.batchId
    await notify.success(`Allocated ${batch.count} labels. Download the ZIP for the printer.`)
    statusFilter.value = 'UNUSED'
    await load()
  } catch (err) {
    await notify.error(err.message, { title: 'Allocate failed' })
  } finally {
    busy.value = false
  }
}

async function downloadZip(batchId) {
  try {
    await downloadFile(
      `/api/v1/bag-labels/batches/${encodeURIComponent(batchId)}/download`,
      `bag-labels-${batchId}.zip`,
      'Label pack download failed'
    )
  } catch (err) {
    await notify.error(err.message)
  }
}

async function voidLabel(row) {
  if (!isAdmin.value || row.status !== 'UNUSED') return
  const ok = await confirmDialog({
    title: 'Void label',
    message: `Void ${row.code}?`,
    detail: 'Voided stickers cannot be claimed at intake.',
    confirmLabel: 'Void',
    tone: 'danger'
  })
  if (!ok) return
  try {
    await api(`/api/v1/bag-labels/${encodeURIComponent(row.code)}/void`, { method: 'POST' })
    await notify.success(`${row.code} voided.`)
    await load()
  } catch (err) {
    await notify.error(err.message)
  }
}

onMounted(load)
</script>

<template>
  <div v-if="!isAdmin" class="page-toolbar">
    <p class="tagline">Only administrators can allocate and download pre-printed bag labels.</p>
  </div>
  <div v-else>
    <div class="page-toolbar">
      <p class="tagline">
        Allocate unused bag codes, download a ZIP of sticker PNGs (one Lost &amp; Found QR each; ops scans the same sticker) for the print shop, then claim at KIA intake.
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

    <section class="panel">
      <h2 class="panel-title">Allocate batch</h2>
      <div class="allocate-row">
        <label>
          Count
          <input v-model.number="allocateCount" type="number" min="1" max="500" />
        </label>
        <button class="primary" type="button" :disabled="busy" @click="allocate">
          {{ busy ? 'Allocating…' : 'Allocate labels' }}
        </button>
        <button
          v-if="lastBatchId"
          class="ghost"
          type="button"
          @click="downloadZip(lastBatchId)"
        >
          Download last ZIP
        </button>
      </div>
    </section>

    <section class="panel">
      <h2 class="panel-title">Batches in view</h2>
      <div v-if="!batches.length" class="muted">No labels match this filter.</div>
      <div v-else class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Batch</th>
              <th>Total</th>
              <th>Unused</th>
              <th>Claimed</th>
              <th>Void</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="batch in batches" :key="batch.batchId">
              <td class="mono">{{ batch.batchId }}</td>
              <td>{{ batch.total }}</td>
              <td>{{ batch.unused }}</td>
              <td>{{ batch.claimed }}</td>
              <td>{{ batch.voided }}</td>
              <td>
                <button class="ghost" type="button" @click="downloadZip(batch.batchId)">Download ZIP</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="panel">
      <div class="panel-head">
        <h2 class="panel-title">Labels</h2>
        <label class="filter">
          Status
          <select v-model="statusFilter" @change="load">
            <option value="">All (recent)</option>
            <option value="UNUSED">Unused</option>
            <option value="CLAIMED">Claimed</option>
            <option value="VOID">Void</option>
          </select>
        </label>
      </div>
      <div v-if="!rows.length" class="muted">No labels to show.</div>
      <div v-else class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Code</th>
              <th>Status</th>
              <th>Batch</th>
              <th>Created</th>
              <th>Claimed bag</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in rows" :key="row.id">
              <td class="mono">{{ row.code }}</td>
              <td>{{ row.status }}</td>
              <td class="mono tiny">{{ row.batchId }}</td>
              <td class="tiny">{{ row.createdAt?.slice(0, 19)?.replace('T', ' ') }}</td>
              <td>{{ row.claimedBagId || '—' }}</td>
              <td>
                <button
                  v-if="row.status === 'UNUSED'"
                  class="danger"
                  type="button"
                  @click="voidLabel(row)"
                >
                  Void
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<style scoped>
.panel {
  margin-bottom: 1.25rem;
}
.panel-title {
  margin: 0 0 0.75rem;
  font-size: 1.05rem;
}
.panel-head {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.5rem;
}
.panel-head .panel-title {
  margin: 0;
}
.allocate-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  align-items: flex-end;
}
.allocate-row label,
.filter {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  font-size: 0.85rem;
  font-weight: 600;
  margin: 0;
}
.allocate-row input,
.filter select {
  min-width: 8rem;
  margin: 0;
  height: 44px;
  box-sizing: border-box;
}
.allocate-row > button {
  margin: 0;
  height: 44px;
  min-height: 44px;
  align-self: flex-end;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}
.tiny {
  font-size: 0.8rem;
}
</style>
