import { ref } from 'vue'

const needRefresh = ref(false)
const offlineReady = ref(false)
let updateHandler = null

export function bindPwaUpdate(register) {
  updateHandler = register
}

export function markNeedRefresh() {
  needRefresh.value = true
}

export function markOfflineReady() {
  offlineReady.value = true
}

export function usePwaUpdate() {
  async function refresh() {
    needRefresh.value = false
    if (typeof updateHandler === 'function') {
      await updateHandler(true)
    } else {
      window.location.reload()
    }
  }

  function dismiss() {
    needRefresh.value = false
  }

  function dismissOffline() {
    offlineReady.value = false
  }

  return {
    needRefresh,
    offlineReady,
    refresh,
    dismiss,
    dismissOffline
  }
}
