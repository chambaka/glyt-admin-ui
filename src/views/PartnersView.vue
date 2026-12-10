<script setup>
import { computed, onMounted, ref } from 'vue'
import { api, downloadFile } from '../api'
import { confirmDialog, notify } from '../dialog'
import { session } from '../session'

const rows = ref([])
const isAdmin = computed(() => session.user?.role === 'ADMIN')
const showRateDialog = ref(false)
const rateBusy = ref(false)
const ratePartner = ref(null)
const rateAmount = ref('75.65')
const rateCurrency = ref('USD')

const showLicenceDialog = ref(false)
const licenceBusy = ref(false)
const licencePartner = ref(null)
const licenceMode = ref('review') // review | reject
const rejectReason = ref('')

const ratePreview = computed(() => {
  const major = Number(rateAmount.value)
  if (!Number.isFinite(major) || major <= 0) return null
  const minor = Math.round(major * 100)
  return {
    minor,
    display: money(minor, rateCurrency.value || 'USD')
  }
})

const rateValid = computed(() => ratePreview.value != null)

const rejectValid = computed(() => rejectReason.value.trim().length >= 3)

function money(minor, currency = 'USD') {
  if (minor == null || minor === '') return '—'
  const amount = Number(minor) / 100
  return `${currency} ${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function licenceLabel(row) {
  return row.licenceStatus || 'NONE'
}

function canApprovePartner(row) {
  return row.status === 'PENDING' || row.status === 'DISABLED'
}

function canReviewLicence(row) {
  return row.status === 'APPROVED' && (row.licenceStatus === 'SUBMITTED' || row.licenceOnFile)
}

function waitingLicence(row) {
  return row.status === 'APPROVED' && !canReviewLicence(row)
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
    message: `Approve ${row.legalName}? They can sign in and upload a business licence. Full portal access starts only after licence activation.`,
    confirmLabel: 'Approve',
    tone: 'warn'
  })
  if (!ok) return
  try {
    await api(`/api/v1/partners/${row.id}/approve`, { method: 'POST', body: '{}' })
    await notify.success(`${row.legalName} approved for licence upload.`)
    await load()
  } catch (err) {
    await notify.error(err.message, { title: 'Could not approve' })
  }
}

function openAssignRate(row) {
  ratePartner.value = row
  rateCurrency.value = row.currency || 'USD'
  const currentMinor = row.wholesaleRateMinor != null ? Number(row.wholesaleRateMinor) : 7565
  rateAmount.value = (Number.isFinite(currentMinor) ? currentMinor / 100 : 75.65).toFixed(2)
  rateBusy.value = false
  showRateDialog.value = true
}

function closeRateDialog() {
  if (rateBusy.value) return
  showRateDialog.value = false
  ratePartner.value = null
}

async function saveAssignRate() {
  if (!ratePartner.value || !rateValid.value) {
    await notify.warn('Enter a positive rate in USD (e.g. 75.65).')
    return
  }
  const wholesaleRateMinor = ratePreview.value.minor
  rateBusy.value = true
  try {
    await api(`/api/v1/partners/${ratePartner.value.id}/assign-rate`, {
      method: 'POST',
      body: JSON.stringify({
        wholesaleRateMinor,
        currency: rateCurrency.value || 'USD'
      })
    })
    await notify.success(`Rate assigned for ${ratePartner.value.legalName}.`)
    showRateDialog.value = false
    ratePartner.value = null
    await load()
  } catch (err) {
    await notify.error(err.message, { title: 'Could not assign rate' })
  } finally {
    rateBusy.value = false
  }
}

function openLicenceReview(row) {
  licencePartner.value = row
  licenceMode.value = 'review'
  rejectReason.value = ''
  licenceBusy.value = false
  showLicenceDialog.value = true
}

function closeLicenceDialog() {
  if (licenceBusy.value) return
  showLicenceDialog.value = false
  licencePartner.value = null
  licenceMode.value = 'review'
  rejectReason.value = ''
}

async function downloadLicence() {
  if (!licencePartner.value) return
  try {
    const name = licencePartner.value.licenceFileName || `partner-${licencePartner.value.id}-licence`
    await downloadFile(
      `/api/v1/partners/${licencePartner.value.id}/licence/file`,
      name,
      'Could not download licence'
    )
  } catch (err) {
    await notify.error(err.message, { title: 'Download failed' })
  }
}

async function approveLicence() {
  if (!licencePartner.value) return
  const ok = await confirmDialog({
    title: 'Activate partner',
    message: `Approve the business licence for ${licencePartner.value.legalName} and grant full portal access?`,
    confirmLabel: 'Activate',
    tone: 'warn'
  })
  if (!ok) return
  licenceBusy.value = true
  try {
    await api(`/api/v1/partners/${licencePartner.value.id}/licence/approve`, {
      method: 'POST',
      body: '{}'
    })
    await notify.success(`${licencePartner.value.legalName} activated.`)
    closeLicenceDialog()
    await load()
  } catch (err) {
    await notify.error(err.message, { title: 'Could not activate' })
  } finally {
    licenceBusy.value = false
  }
}

function startReject() {
  licenceMode.value = 'reject'
  rejectReason.value = ''
}

async function rejectLicence() {
  if (!licencePartner.value || !rejectValid.value) {
    await notify.warn('Enter a clear rejection reason (at least 3 characters).')
    return
  }
  licenceBusy.value = true
  try {
    await api(`/api/v1/partners/${licencePartner.value.id}/licence/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason: rejectReason.value.trim() })
    })
    await notify.success(`Licence rejected for ${licencePartner.value.legalName}.`)
    showLicenceDialog.value = false
    licencePartner.value = null
    await load()
  } catch (err) {
    await notify.error(err.message, { title: 'Could not reject licence' })
  } finally {
    licenceBusy.value = false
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

async function removePartner(row) {
  if (!isAdmin.value) return
  const ok = await confirmDialog({
    title: 'Delete partner',
    message: `Delete ${row.legalName} (${row.email})?`,
    detail: 'Partners with bookings cannot be deleted — disable them instead.',
    confirmLabel: 'Delete partner',
    tone: 'danger'
  })
  if (!ok) return
  try {
    await api(`/api/v1/partners/${row.id}`, { method: 'DELETE' })
    await notify.success(`${row.legalName} deleted.`)
    await load()
  } catch (err) {
    await notify.error(err.message, { title: 'Cannot delete partner' })
  }
}

onMounted(load)
</script>

<template>
  <div class="page-toolbar">
    <p class="tagline">
      Business Partners and referral codes. After partner approval they upload a business licence;
      full portal access starts at <strong>ACTIVATED</strong>. Booking fees use each partner’s assigned rate
      or the default under <strong>Configuration → Pricing</strong>.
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
          <th>Licence</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        <tr v-if="!rows.length">
          <td colspan="8" class="muted">No partners yet.</td>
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
            <div>{{ licenceLabel(row) }}</div>
            <div
              v-if="row.licenceStatus === 'REJECTED' && row.licenceRejectionReason"
              class="muted tiny reject-snip"
              :title="row.licenceRejectionReason"
            >
              {{ row.licenceRejectionReason }}
            </div>
            <div v-else-if="waitingLicence(row)" class="muted tiny">Awaiting upload</div>
          </td>
          <td>
            <div class="row-actions">
              <button
                v-if="canApprovePartner(row)"
                class="ghost"
                type="button"
                @click="approve(row)"
              >Approve</button>
              <button
                v-if="canReviewLicence(row)"
                class="ghost"
                type="button"
                @click="openLicenceReview(row)"
              >Review licence</button>
              <button
                class="ghost"
                type="button"
                @click="openAssignRate(row)"
              >Assign rate</button>
              <button
                v-if="row.status !== 'DISABLED'"
                class="ghost danger"
                type="button"
                @click="disable(row)"
              >Disable</button>
              <button
                v-if="isAdmin"
                class="ghost icon-btn danger-icon"
                type="button"
                title="Delete partner"
                aria-label="Delete partner"
                @click="removePartner(row)"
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
    v-if="showRateDialog"
    class="modal-backdrop"
    role="presentation"
    @click.self="closeRateDialog"
  >
    <div
      class="modal-panel"
      role="dialog"
      aria-modal="true"
      aria-labelledby="assign-rate-title"
    >
      <div class="modal-head">
        <h3 id="assign-rate-title">Assign Business Partner rate</h3>
        <button
          class="ghost icon-btn"
          type="button"
          title="Close"
          aria-label="Close"
          :disabled="rateBusy"
          @click="closeRateDialog"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>

      <form class="modal-body" @submit.prevent="saveAssignRate">
        <div class="detail-grid rate-partner-meta">
          <div>
            <span class="detail-label">Partner</span>
            <strong>{{ ratePartner?.legalName }}</strong>
          </div>
          <div>
            <span class="detail-label">Referral</span>
            <strong><code>{{ ratePartner?.referralCode || '—' }}</code></strong>
          </div>
        </div>

        <label class="field">
          <span>Rate ({{ rateCurrency }})</span>
          <div class="rate-input-row">
            <span class="rate-currency" aria-hidden="true">{{ rateCurrency }}</span>
            <input
              v-model="rateAmount"
              type="number"
              min="0.01"
              step="0.01"
              inputmode="decimal"
              required
              autofocus
              :disabled="rateBusy"
              placeholder="75.65"
            />
          </div>
          <p class="hint">Enter dollars and cents. Example: 75.65</p>
        </label>

        <p class="rate-preview" :class="{ muted: !rateValid }">
          <template v-if="rateValid">
            Saves as <strong>{{ ratePreview.display }}</strong>
            <span class="muted"> ({{ ratePreview.minor }} minor units)</span>
          </template>
          <template v-else>
            Enter a positive amount to preview the saved rate.
          </template>
        </p>

        <div class="modal-actions">
          <button class="ghost" type="button" :disabled="rateBusy" @click="closeRateDialog">
            Cancel
          </button>
          <button type="submit" :disabled="rateBusy || !rateValid">
            {{ rateBusy ? 'Saving…' : 'Assign rate' }}
          </button>
        </div>
      </form>
    </div>
  </div>

  <div
    v-if="showLicenceDialog"
    class="modal-backdrop"
    role="presentation"
    @click.self="closeLicenceDialog"
  >
    <div
      class="modal-panel"
      role="dialog"
      aria-modal="true"
      aria-labelledby="licence-review-title"
    >
      <div class="modal-head">
        <h3 id="licence-review-title">Review business licence</h3>
        <button
          class="ghost icon-btn"
          type="button"
          title="Close"
          aria-label="Close"
          :disabled="licenceBusy"
          @click="closeLicenceDialog"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>

      <div class="modal-body">
        <div class="detail-grid rate-partner-meta">
          <div>
            <span class="detail-label">Partner</span>
            <strong>{{ licencePartner?.legalName }}</strong>
          </div>
          <div>
            <span class="detail-label">Licence status</span>
            <strong>{{ licencePartner?.licenceStatus || 'NONE' }}</strong>
          </div>
          <div>
            <span class="detail-label">File</span>
            <strong>{{ licencePartner?.licenceFileName || '—' }}</strong>
          </div>
          <div>
            <span class="detail-label">Uploaded</span>
            <strong>{{ licencePartner?.licenceUploadedAt || '—' }}</strong>
          </div>
        </div>

        <template v-if="licenceMode === 'review'">
          <p class="hint">
            Download the file, then activate the partner or reject with a reason. Rejection keeps status APPROVED so they can re-upload.
          </p>
          <div class="modal-actions">
            <button class="ghost" type="button" :disabled="licenceBusy" @click="closeLicenceDialog">
              Cancel
            </button>
            <button class="ghost" type="button" :disabled="licenceBusy" @click="downloadLicence">
              Download
            </button>
            <button class="ghost danger" type="button" :disabled="licenceBusy" @click="startReject">
              Reject
            </button>
            <button type="button" :disabled="licenceBusy" @click="approveLicence">
              {{ licenceBusy ? 'Saving…' : 'Approve licence' }}
            </button>
          </div>
        </template>

        <form v-else @submit.prevent="rejectLicence">
          <label class="field">
            <span>Rejection reason</span>
            <textarea
              v-model="rejectReason"
              rows="4"
              maxlength="1000"
              required
              :disabled="licenceBusy"
              placeholder="Explain what must be fixed so the partner can re-upload."
            />
          </label>
          <div class="modal-actions">
            <button class="ghost" type="button" :disabled="licenceBusy" @click="licenceMode = 'review'">
              Back
            </button>
            <button class="danger" type="submit" :disabled="licenceBusy || !rejectValid">
              {{ licenceBusy ? 'Saving…' : 'Reject licence' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<style scoped>
.partners-table :deep(th:first-child),
.partners-table :deep(td:first-child) {
  min-width: 180px;
}

.partners-table :deep(th:last-child),
.partners-table :deep(td:last-child) {
  min-width: 280px;
}

.reject-snip {
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rate-partner-meta {
  grid-template-columns: 1.4fr 1fr;
}

.rate-input-row {
  display: flex;
  align-items: stretch;
  gap: 0;
}

.rate-currency {
  display: inline-flex;
  align-items: center;
  padding: 0 12px;
  border: 1px solid rgba(5, 36, 69, 0.22);
  border-right: 0;
  border-radius: var(--btn-radius, 8px) 0 0 var(--btn-radius, 8px);
  background: #eef5fa;
  color: var(--navy);
  font-weight: 700;
  font-size: 0.85rem;
}

.rate-input-row input {
  border-radius: 0 var(--btn-radius, 8px) var(--btn-radius, 8px) 0;
  flex: 1;
  min-width: 0;
}

.hint {
  margin: 0 0 8px;
  color: var(--muted);
  font-size: 0.78rem;
  font-weight: 500;
}

.rate-preview {
  margin: 12px 0 0;
  padding: 10px 12px;
  border-radius: var(--btn-radius, 8px);
  background: #f3f8fc;
  border: 1px solid rgba(5, 36, 69, 0.1);
  font-size: 0.9rem;
}
</style>
