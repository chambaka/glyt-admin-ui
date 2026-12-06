<script setup>
import { ref } from 'vue'
import { usePwaInstall } from '../composables/usePwaInstall'

const { visible, canPrompt, showIosTip, install, dismiss } = usePwaInstall()
const loading = ref(false)

async function onInstall() {
  loading.value = true
  try {
    await install()
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div
    v-if="visible"
    class="pwa-banner"
    role="status"
  >
    <div class="copy">
      <strong>Install GoLyt Ops</strong>
      <p v-if="canPrompt">Add the ops console to your home screen for faster access.</p>
      <p v-else-if="showIosTip">
        Tap <b>Share</b>, then <b>Add to Home Screen</b>.
      </p>
    </div>
    <div class="actions">
      <button
        v-if="canPrompt"
        class="install"
        type="button"
        :disabled="loading"
        @click="onInstall"
      >
        {{ loading ? 'Opening…' : 'Install' }}
      </button>
      <button class="ghost icon-btn dismiss" type="button" aria-label="Dismiss" @click="dismiss">
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round">
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
    </div>
  </div>
</template>
