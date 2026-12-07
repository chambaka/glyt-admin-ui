<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { api, logout } from './api'
import { confirmDialog, notify } from './dialog'
import { commandFilters } from './composables/useCommandFilters'
import { session } from './session'
import AppDialogs from './components/AppDialogs.vue'
import PwaInstallBanner from './components/PwaInstallBanner.vue'
import PwaUpdateBanner from './components/PwaUpdateBanner.vue'
import LoginView from './views/LoginView.vue'
import PasswordView from './views/PasswordView.vue'
import DashboardView from './views/DashboardView.vue'
import WorkloadView from './views/WorkloadView.vue'
import ExceptionsView from './views/ExceptionsView.vue'
import ReportsView from './views/ReportsView.vue'
import UsersView from './views/UsersView.vue'
import PartnersView from './views/PartnersView.vue'
import BagsView from './views/BagsView.vue'
import BagLabelsView from './views/BagLabelsView.vue'
import CustomersView from './views/CustomersView.vue'
import BookingsView from './views/BookingsView.vue'
import ManifestsView from './views/ManifestsView.vue'
import PaymentsView from './views/PaymentsView.vue'
import ShipmentsView from './views/ShipmentsView.vue'
import FacilitiesView from './views/FacilitiesView.vue'
import AirlinesView from './views/AirlinesView.vue'
import FlightsView from './views/FlightsView.vue'
import PricingConfigView from './views/PricingConfigView.vue'
import SupportView from './views/SupportView.vue'
import CxView from './views/CxView.vue'
import AuditView from './views/AuditView.vue'

const titles = {
  home: 'Command Centre',
  workload: 'Workload & SLA',
  action: 'Action Centre',
  bags: 'Bags',
  'bag-labels': 'Bag labels',
  customers: 'Customers',
  bookings: 'Bookings',
  manifests: 'Manifests',
  exceptions: 'Exceptions',
  support: 'Support inbox',
  cx: 'Customer experience',
  payments: 'Payments',
  shipments: 'Shipments',
  facilities: 'Facilities',
  configuration: 'Configuration',
  reports: 'Reports',
  audits: 'Audits',
  users: 'Users',
  partners: 'Partners'
}

const canSeeCx = computed(() =>
  ['ADMIN', 'CX_OFFICER', 'READONLY'].includes(session.user?.role)
)
const isAdmin = computed(() => session.user?.role === 'ADMIN')
const RAIL_COLLAPSED_KEY = 'golyt-admin-rail-collapsed'
const navOpen = ref(false)
const mobileNav = ref(false)
const railCollapsed = ref(true)
const collapsedGroups = ref({})
const searchHits = ref([])
const searchBusy = ref(false)
const showSearch = ref(false)
const pageTitle = computed(() => titles[session.page] || 'Command Centre')
const railHidden = computed(() => mobileNav.value && !navOpen.value)
const bagStatusFilter = ref('')

let mobileMq
let onMobileMqChange
let searchTimer

const navGroups = computed(() => [
  {
    id: 'command',
    label: 'Command Centre',
    items: [
      { page: 'home', label: 'Home' },
      { page: 'action', label: 'Action Centre' },
      { page: 'workload', label: 'Workload' }
    ]
  },
  {
    id: 'commercial',
    label: 'Commercial',
    items: [
      { page: 'bookings', label: 'Bookings' },
      { page: 'customers', label: 'Customers' },
      ...(isAdmin.value ? [{ page: 'partners', label: 'Partners' }] : []),
      { page: 'reports', label: 'Reports' }
    ]
  },
  {
    id: 'ops',
    label: 'Operations & Logistics',
    items: [
      { page: 'bags', label: 'Bags' },
      ...(isAdmin.value ? [{ page: 'bag-labels', label: 'Bag labels' }] : []),
      { page: 'manifests', label: 'Manifests' },
      { page: 'shipments', label: 'Shipments' },
      { page: 'facilities', label: 'Facilities' },
      { page: 'configuration', label: 'Flights & pricing' }
    ]
  },
  {
    id: 'finance',
    label: 'Finance',
    items: [
      { page: 'payments', label: 'Payments' },
      { page: 'shipments', label: 'Settlements' }
    ]
  },
  {
    id: 'cx',
    label: 'Customer Experience',
    items: [
      ...(canSeeCx.value ? [{ page: 'cx', label: 'CX desk' }] : []),
      { page: 'support', label: 'Support inbox' },
      { page: 'exceptions', label: 'Exceptions' }
    ]
  },
  {
    id: 'gov',
    label: 'Governance & Admin',
    items: [
      ...(isAdmin.value ? [{ page: 'users', label: 'Users' }] : []),
      { page: 'audits', label: 'Audits' },
      { page: 'configuration', label: 'Configuration' }
    ]
  }
])

function go(page, opts = {}) {
  session.page = page
  if (opts.bagStatus) bagStatusFilter.value = opts.bagStatus
  else if (page !== 'bags') bagStatusFilter.value = ''
  if (opts.cxTab) session.cxTab = opts.cxTab
  navOpen.value = false
  showSearch.value = false
}

function toggleNav() {
  navOpen.value = !navOpen.value
}

function closeNav() {
  navOpen.value = false
}

function toggleGroup(id) {
  if (railCollapsed.value) return
  collapsedGroups.value = {
    ...collapsedGroups.value,
    [id]: !collapsedGroups.value[id]
  }
}

function toggleRailCollapsed() {
  if (mobileNav.value) return
  railCollapsed.value = !railCollapsed.value
  try {
    localStorage.setItem(RAIL_COLLAPSED_KEY, railCollapsed.value ? '1' : '0')
  } catch {
    /* ignore quota / private mode */
  }
}

function bottomGo(page) {
  if (page === 'more') {
    toggleNav()
    return
  }
  go(page)
}

async function signOut() {
  const ok = await confirmDialog({
    title: 'Sign out',
    message: 'Sign out of the GoLyt Command Centre?',
    confirmLabel: 'Sign out',
    tone: 'warn'
  })
  if (ok) logout()
}

async function runSearch() {
  const q = commandFilters.query.trim()
  if (q.length < 2) {
    searchHits.value = []
    return
  }
  searchBusy.value = true
  try {
    const body = await api(`/api/v1/search?q=${encodeURIComponent(q)}`)
    searchHits.value = body.hits || []
    showSearch.value = true
  } catch (err) {
    await notify.error(err.message)
  } finally {
    searchBusy.value = false
  }
}

function onSearchInput() {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(runSearch, 280)
}

function openHit(hit) {
  const [page, id] = String(hit.deepLink || '').split(':')
  if (!page) return
  if (page === 'bags' && id) bagStatusFilter.value = ''
  go(page)
  session.focusId = id || null
  commandFilters.query = ''
  searchHits.value = []
  showSearch.value = false
}

watch(
  () => session.user,
  (user) => {
    if (!user) navOpen.value = false
  }
)

watch(navOpen, (open) => {
  document.body.classList.toggle('nav-locked', open)
})

watch(mobileNav, (isMobile) => {
  if (!isMobile) {
    navOpen.value = false
    document.body.classList.remove('nav-locked')
  }
})

onMounted(() => {
  try {
    const saved = localStorage.getItem(RAIL_COLLAPSED_KEY)
    railCollapsed.value = saved === null ? true : saved === '1'
  } catch {
    railCollapsed.value = true
  }
  mobileMq = window.matchMedia('(max-width: 960px)')
  onMobileMqChange = () => {
    mobileNav.value = mobileMq.matches
  }
  onMobileMqChange()
  if (mobileMq.addEventListener) mobileMq.addEventListener('change', onMobileMqChange)
  else mobileMq.addListener(onMobileMqChange)
})

onBeforeUnmount(() => {
  document.body.classList.remove('nav-locked')
  clearTimeout(searchTimer)
  if (!mobileMq || !onMobileMqChange) return
  if (mobileMq.removeEventListener) mobileMq.removeEventListener('change', onMobileMqChange)
  else mobileMq.removeListener(onMobileMqChange)
})

</script>

<template>
  <AppDialogs />
  <PwaUpdateBanner />
  <PwaInstallBanner />

  <div v-if="!session.user || session.user.mustChangePassword" class="app-shell auth-only">
    <LoginView v-if="!session.user" />
    <PasswordView v-else />
  </div>

  <div
    v-else
    class="app-shell"
    :class="{
      'nav-open': navOpen,
      'has-bottom-nav': mobileNav,
      'rail-collapsed': railCollapsed && !mobileNav
    }"
  >
    <header class="mobile-topbar">
      <button
        class="ghost icon-btn menu-toggle"
        type="button"
        :aria-expanded="navOpen"
        aria-controls="side-rail"
        :aria-label="navOpen ? 'Close menu' : 'Open menu'"
        @click="toggleNav"
      >
        <svg v-if="!navOpen" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <line x1="4" y1="7" x2="20" y2="7" />
          <line x1="4" y1="12" x2="20" y2="12" />
          <line x1="4" y1="17" x2="20" y2="17" />
        </svg>
        <svg v-else viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
      <div class="mobile-topbar-copy">
        <div class="eyebrow">Command Centre</div>
        <strong>{{ pageTitle }}</strong>
      </div>
      <button
        class="ghost icon-btn"
        type="button"
        title="Sign out"
        aria-label="Sign out"
        @click="signOut"
      >
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" y1="12" x2="9" y2="12" />
        </svg>
      </button>
    </header>

    <div
      class="nav-backdrop"
      :class="{ show: navOpen }"
      aria-hidden="true"
      @click="closeNav"
    />

    <aside id="side-rail" class="side-rail" :aria-hidden="railHidden">
      <div class="side-brand">
        <div class="side-brand-row">
          <div class="logo-plate">
            <img src="/logo.png" alt="GoLyt — Go light. Explore more." />
          </div>
          <button
            class="ghost icon-btn rail-collapse-btn"
            type="button"
            :title="railCollapsed ? 'Expand menu' : 'Collapse menu'"
            :aria-label="railCollapsed ? 'Expand side menu' : 'Collapse side menu'"
            :aria-pressed="railCollapsed"
            @click="toggleRailCollapsed"
          >
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline v-if="railCollapsed" points="9 18 15 12 9 6" />
              <polyline v-else points="15 18 9 12 15 6" />
            </svg>
          </button>
        </div>
        <div class="route">Operations Lead · KIA → Zanzibar</div>
      </div>

      <div class="nav-groups">
        <div v-for="group in navGroups" :key="group.id" class="nav-accordion">
          <button
            type="button"
            class="nav-group-toggle"
            :aria-expanded="railCollapsed || !collapsedGroups[group.id]"
            @click="toggleGroup(group.id)"
          >
            <span class="nav-group-label">{{ group.label }}</span>
            <span class="nav-caret" aria-hidden="true">{{ collapsedGroups[group.id] ? '+' : '–' }}</span>
          </button>
          <div v-show="railCollapsed || !collapsedGroups[group.id]" class="nav-group">
            <button
              v-for="item in group.items"
              :key="group.id + '-' + item.page + '-' + item.label"
              type="button"
              :class="{ on: session.page === item.page }"
              :title="item.label"
              @click="go(item.page)"
            >
              <span class="nav-item-full">{{ item.label }}</span>
              <span class="nav-item-short" aria-hidden="true">{{ item.label.charAt(0) }}</span>
            </button>
          </div>
        </div>
      </div>

      <div class="side-foot">
        <div class="who-rail">
          <strong>{{ session.user.fullName }}</strong>
          <small>{{ session.user.role }}</small>
        </div>
        <button
          class="ghost icon-btn"
          type="button"
          title="Sign out"
          aria-label="Sign out"
          @click="signOut"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
        </button>
      </div>
    </aside>

    <main class="canvas" :key="session.page">
      <header class="canvas-masthead">
        <div class="masthead-copy">
          <div class="eyebrow">GoLyt · Command Centre</div>
          <h1>{{ pageTitle }}</h1>
          <div class="corridor-ribbon" aria-label="Active corridor KIA to Zanzibar">
            <span class="node">KIA</span>
            <span class="track" aria-hidden="true"></span>
            <span class="node accent">ZNZ</span>
            <span class="ribbon-meta">Hotel delivery corridor</span>
          </div>
        </div>
        <div class="global-filters">
          <label>
            Period
            <select v-model="commandFilters.period">
              <option value="TODAY">Today</option>
              <option value="YESTERDAY">Yesterday</option>
              <option value="WEEK">Week</option>
              <option value="MTD">MTD</option>
              <option value="YTD">YTD</option>
              <option value="CUSTOM">Custom</option>
            </select>
          </label>
          <template v-if="commandFilters.period === 'CUSTOM'">
            <label>
              From
              <input v-model="commandFilters.from" type="date" />
            </label>
            <label>
              To
              <input v-model="commandFilters.to" type="date" />
            </label>
          </template>
          <label>
            Route
            <select v-model="commandFilters.route">
              <option value="KIA-ZNZ">KIA–ZNZ</option>
            </select>
          </label>
          <label class="search-field">
            Search
            <input
              v-model="commandFilters.query"
              type="search"
              placeholder="Bag, booking, phone, AWB…"
              @input="onSearchInput"
              @focus="showSearch = searchHits.length > 0"
            />
          </label>
        </div>
      </header>

      <div v-if="showSearch && searchHits.length" class="search-popover" role="listbox">
        <button
          v-for="hit in searchHits"
          :key="hit.type + hit.id"
          type="button"
          class="search-hit"
          @click="openHit(hit)"
        >
          <strong>{{ hit.title }}</strong>
          <span>{{ hit.type }} · {{ hit.subtitle }}</span>
        </button>
        <p v-if="searchBusy" class="muted tiny">Searching…</p>
      </div>

      <DashboardView
        v-if="session.page === 'home' || session.page === 'action'"
        :mode="session.page === 'action' ? 'action' : 'home'"
        @navigate="({ page, bagStatus, cxTab }) => go(page, { bagStatus, cxTab })"
      />
      <WorkloadView v-else-if="session.page === 'workload'" />
      <BagsView v-else-if="session.page === 'bags'" :initial-status="bagStatusFilter" />
      <BagLabelsView v-else-if="session.page === 'bag-labels'" />
      <CustomersView v-else-if="session.page === 'customers'" />
      <BookingsView v-else-if="session.page === 'bookings'" />
      <ManifestsView v-else-if="session.page === 'manifests'" />
      <ExceptionsView v-else-if="session.page === 'exceptions'" />
      <SupportView v-else-if="session.page === 'support'" />
      <PaymentsView v-else-if="session.page === 'payments'" />
      <CxView v-else-if="session.page === 'cx'" />
      <ShipmentsView v-else-if="session.page === 'shipments'" />
      <FacilitiesView v-else-if="session.page === 'facilities'" />
      <template v-else-if="session.page === 'configuration'">
        <PricingConfigView />
        <AirlinesView />
        <FlightsView />
      </template>
      <ReportsView v-else-if="session.page === 'reports'" />
      <AuditView v-else-if="session.page === 'audits'" />
      <UsersView v-else-if="session.page === 'users'" />
      <PartnersView v-else-if="session.page === 'partners'" />
    </main>

    <nav v-if="mobileNav" class="bottom-nav" aria-label="Primary">
      <button type="button" :class="{ on: session.page === 'home' }" @click="bottomGo('home')">Home</button>
      <button type="button" :class="{ on: session.page === 'bags' }" @click="bottomGo('bags')">Bags</button>
      <button type="button" :class="{ on: session.page === 'workload' }" @click="bottomGo('workload')">Tasks</button>
      <button type="button" :class="{ on: session.page === 'action' || session.page === 'exceptions' }" @click="bottomGo('action')">Alerts</button>
      <button type="button" @click="bottomGo('more')">More</button>
    </nav>
  </div>
</template>
