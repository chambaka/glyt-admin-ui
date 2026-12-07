import { computed, reactive, watch } from 'vue'

const STORAGE_KEY = 'golyt.command.filters'

function readStored() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

const stored = readStored()

export const commandFilters = reactive({
  period: stored?.period || 'TODAY',
  from: stored?.from || '',
  to: stored?.to || '',
  route: stored?.route || 'KIA-ZNZ',
  partnerId: stored?.partnerId || '',
  query: ''
})

watch(
  commandFilters,
  (value) => {
    try {
      sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          period: value.period,
          from: value.from,
          to: value.to,
          route: value.route,
          partnerId: value.partnerId
        })
      )
    } catch {
      // ignore
    }
  },
  { deep: true }
)

export function commandCentreQuery() {
  const params = new URLSearchParams()
  params.set('period', commandFilters.period || 'TODAY')
  if (commandFilters.period === 'CUSTOM') {
    if (commandFilters.from) params.set('from', commandFilters.from)
    if (commandFilters.to) params.set('to', commandFilters.to)
  }
  if (commandFilters.route) params.set('route', commandFilters.route)
  if (commandFilters.partnerId) params.set('partnerId', commandFilters.partnerId)
  return params.toString()
}

export function useCommandFilters() {
  const isCustom = computed(() => commandFilters.period === 'CUSTOM')
  return { commandFilters, isCustom, commandCentreQuery }
}
