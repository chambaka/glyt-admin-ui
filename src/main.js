import { createApp } from 'vue'
import { registerSW } from 'virtual:pwa-register'
import App from './App.vue'
import './styles.css'
import { bindPwaUpdate, markNeedRefresh, markOfflineReady } from './composables/usePwaUpdate'

const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    markNeedRefresh()
  },
  onOfflineReady() {
    markOfflineReady()
  }
})

bindPwaUpdate(updateSW)

createApp(App).mount('#app')
