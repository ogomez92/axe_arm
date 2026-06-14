/// <reference types="svelte" />
/// <reference types="vite/client" />

import type { AxeArmApi } from '@shared/ipc-contract'

declare global {
  interface Window {
    api: AxeArmApi
  }
}

export {}
