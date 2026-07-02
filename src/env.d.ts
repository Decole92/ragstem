/// <reference types="vite/client" />
import type { RagstemBridge } from '../electron/shared/ipc-types'

declare global {
  interface Window {
    ragstem: RagstemBridge
  }
}

export {}
