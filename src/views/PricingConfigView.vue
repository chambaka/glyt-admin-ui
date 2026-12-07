<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { api } from '../api'
import { notify } from '../dialog'
import { session } from '../session'

const busy = ref(false)
const loaded = ref(false)
const form = reactive({
  retailAmountMinor: 8900,
  wholesaleAmountMinor: 7565,
  walkInAmountMinor: 8900,
  excessPerKgMinor: 400,
  currency: 'USD',
  unit: 'PER_BAG',
  productCode: 'KIA_ZNZ_HOTEL',
  productName: 'KIA–Zanzibar hotel transfer',
  productDescription: '',
  updatedAt: null
})

const isAdmin = () => session.user?.role === 'ADMIN'

const retailDisplay = computed(() => money(form.retailAmountMinor, form.currency))
const wholesaleDisplay = computed(() => money(form.wholesaleAmountMinor, form.currency))
const walkInDisplay = computed(() => money(form.walkInAmountMinor, form.currency))
const excessDisplay = computed(() => money(form.excessPerKgMinor, form.currency))

function money(minor, currency) {
  const amount = Number(minor || 0) / 100
  return `${currency || 'USD'} ${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function applyRow(row) {
  form.retailAmountMinor = row.retailAmountMinor
  form.wholesaleAmountMinor = row.wholesaleAmountMinor
  form.walkInAmountMinor = row.walkInAmountMinor ?? 8900
  form.excessPerKgMinor = row.excessPerKgMinor ?? 400
  form.currency = row.currency || 'USD'
  form.unit = row.unit || 'PER_BAG'
  form.productCode = row.productCode || ''
  form.productName = row.productName || ''
  form.productDescription = row.description || ''
  form.updatedAt = row.updatedAt || null
}

async function load() {
  try {
    const row = await api('/api/v1/config/pricing')
    applyRow(row)
    loaded.value = true
  } catch (err) {
    await notify.error(err.message)
  }
}

async function save() {
  if (!isAdmin()) {
    await notify.warn('Only ADMIN can edit pricing.')
    return
  }
  const retail = Number(form.retailAmountMinor)
  const wholesale = Number(form.wholesaleAmountMinor)
  const walkIn = Number(form.walkInAmountMinor)
  const excess = Number(form.excessPerKgMinor)
  if (
    !Number.isFinite(retail) || retail <= 0 ||
    !Number.isFinite(wholesale) || wholesale <= 0 ||
    !Number.isFinite(walkIn) || walkIn <= 0 ||
    !Number.isFinite(excess) || excess <= 0
  ) {
    await notify.warn('All amounts must be positive minor units (e.g. 8900 = 89.00).')
    return
  }
  busy.value = true
  try {
    const row = await api('/api/v1/config/pricing', {
      method: 'PATCH',
      body: JSON.stringify({
        retailAmountMinor: Math.round(retail),
        wholesaleAmountMinor: Math.round(wholesale),
        walkInAmountMinor: Math.round(walkIn),
        excessPerKgMinor: Math.round(excess),
        currency: form.currency,
        unit: form.unit,
        productCode: form.productCode,
        productName: form.productName,
        productDescription: form.productDescription
      })
    })
    applyRow(row)
    await notify.success('Pricing saved.')
  } catch (err) {
    await notify.error(err.message)
  } finally {
    busy.value = false
  }
}

onMounted(load)
</script>

<template>
  <section class="panel">
    <header class="panel-head">
      <div>
        <h2>Pricing</h2>
        <p class="muted">
          Corridor retail, Business Partner, walk-in, and excess-per-kg fees.
          Stored in the database — not YAML. Website quotes use retail; the partner portal uses the Business Partner rate; KIA desk uses walk-in; overweight is charged via excess.
        </p>
      </div>
      <button v-if="isAdmin()" type="button" class="primary" :disabled="busy || !loaded" @click="save">
        Save pricing
      </button>
    </header>

    <div class="price-summary">
      <article>
        <h3>Retail</h3>
        <p class="price">{{ retailDisplay }}</p>
        <p class="muted">{{ form.unit }}</p>
      </article>
      <article>
        <h3>Business Partner</h3>
        <p class="price">{{ wholesaleDisplay }}</p>
        <p class="muted">{{ form.unit }}</p>
      </article>
      <article>
        <h3>Walk-in</h3>
        <p class="price">{{ walkInDisplay }}</p>
        <p class="muted">{{ form.unit }}</p>
      </article>
      <article>
        <h3>Excess / kg</h3>
        <p class="price">{{ excessDisplay }}</p>
        <p class="muted">over allowance</p>
      </article>
    </div>

    <form class="grid-form" @submit.prevent="save">
      <label>
        Retail amount (minor units)
        <input v-model.number="form.retailAmountMinor" type="number" min="1" step="1" :disabled="busy || !isAdmin()" required />
        <span class="hint">USD 89.00 → enter 8900</span>
      </label>
      <label>
        Business Partner amount (minor units)
        <input v-model.number="form.wholesaleAmountMinor" type="number" min="1" step="1" :disabled="busy || !isAdmin()" required />
        <span class="hint">USD 75.65 → enter 7565</span>
      </label>
      <label>
        Walk-in amount (minor units)
        <input v-model.number="form.walkInAmountMinor" type="number" min="1" step="1" :disabled="busy || !isAdmin()" required />
        <span class="hint">USD 89.00 → enter 8900</span>
      </label>
      <label>
        Excess per kg (minor units)
        <input v-model.number="form.excessPerKgMinor" type="number" min="1" step="1" :disabled="busy || !isAdmin()" required />
        <span class="hint">USD 4.00/kg → enter 400</span>
      </label>
      <label>
        Currency
        <input v-model="form.currency" maxlength="3" :disabled="busy || !isAdmin()" required />
      </label>
      <label>
        Unit
        <input v-model="form.unit" :disabled="busy || !isAdmin()" required />
      </label>
      <label class="span-2">
        Product code
        <input v-model="form.productCode" :disabled="busy || !isAdmin()" required />
      </label>
      <label class="span-2">
        Product name
        <input v-model="form.productName" :disabled="busy || !isAdmin()" required />
      </label>
      <label class="span-2">
        Description
        <textarea v-model="form.productDescription" rows="3" :disabled="busy || !isAdmin()" />
      </label>
    </form>
    <p v-if="form.updatedAt" class="muted tiny">Last updated {{ form.updatedAt }}</p>
  </section>
</template>

<style scoped>
.panel {
  margin-bottom: 1.5rem;
  padding: 1rem 1.25rem;
  border: 1px solid rgba(0, 32, 80, 0.12);
  border-radius: 12px;
  background: #fff;
}
.panel-head {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  align-items: flex-start;
  margin-bottom: 1rem;
}
.panel-head h2 {
  margin: 0 0 0.25rem;
  color: #002050;
}
.muted { color: #5a7188; margin: 0; }
.tiny { font-size: 0.85rem; margin-top: 0.75rem; }
.price-summary {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.75rem;
  margin-bottom: 1rem;
}
.price-summary article {
  border: 1px solid rgba(232, 244, 251, 0.12);
  border-radius: 10px;
  padding: 0.75rem 1rem;
  background:
    linear-gradient(180deg, rgba(0, 165, 232, 0.14), transparent 28%),
    linear-gradient(165deg, #08345c 0%, #052445 42%, #021525 100%);
  box-shadow: 0 12px 28px rgba(5, 36, 69, 0.22);
  color: #e8f4fb;
}
.price-summary h3 {
  margin: 0 0 0.35rem;
  font-size: 0.85rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: rgba(232, 244, 251, 0.72);
}
.price {
  margin: 0;
  font-size: 1.4rem;
  font-weight: 700;
  color: #ffffff;
}
.grid-form {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem 1rem;
}
.grid-form label {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  font-size: 0.9rem;
  color: #243a52;
}
.grid-form .span-2 { grid-column: 1 / -1; }
.grid-form input,
.grid-form textarea {
  border: 1px solid rgba(0, 32, 80, 0.18);
  border-radius: 8px;
  padding: 0.5rem 0.65rem;
  font: inherit;
}
.hint {
  font-size: 0.78rem;
  color: #5a7188;
}
button.primary {
  border: 0;
  border-radius: 8px;
  background: #00a8e8;
  color: #fff;
  font-weight: 700;
  padding: 0.55rem 0.9rem;
  cursor: pointer;
}
button.primary:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
@media (max-width: 900px) {
  .price-summary { grid-template-columns: 1fr 1fr; }
}
@media (max-width: 720px) {
  .price-summary,
  .grid-form { grid-template-columns: 1fr; }
  .panel-head { flex-direction: column; }
}
</style>
