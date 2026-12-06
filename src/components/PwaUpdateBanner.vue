<script setup>
import { usePwaUpdate } from '../composables/usePwaUpdate'

const { needRefresh, offlineReady, refresh, dismiss, dismissOffline } = usePwaUpdate()
</script>

<template>
  <div v-if="needRefresh" class="pwa-banner update" role="status">
    <div class="copy">
      <strong>Update available</strong>
      <p>A newer version of the ops console is ready.</p>
    </div>
    <div class="actions">
      <button type="button" class="install" @click="refresh">Refresh</button>
      <button class="ghost icon-btn dismiss" type="button" aria-label="Dismiss" @click="dismiss">
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round">
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
    </div>
  </div>

  <div v-else-if="offlineReady" class="pwa-banner offline" role="status">
    <div class="copy">
      <strong>Ready offline</strong>
      <p>The shell is cached for faster launches.</p>
    </div>
    <div class="actions">
      <button class="ghost icon-btn dismiss" type="button" aria-label="Dismiss" @click="dismissOffline">
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round">
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
    </div>
  </div>
</template>
