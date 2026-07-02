import { contextBridge, ipcRenderer, webUtils } from 'electron'
import {
  EVENT_CHANNELS,
  INVOKE_CHANNELS,
  type EventChannels,
  type InvokeChannels,
  type RagstemBridge,
} from '../shared/ipc-types'

// The ONLY surface exposed to the sandboxed renderer. Channels are allowlisted;
// nothing else crosses the IPC border.
const bridge: RagstemBridge = {
  invoke(channel, ...args) {
    if (!INVOKE_CHANNELS.includes(channel)) {
      return Promise.reject(new Error(`Blocked IPC channel: ${String(channel)}`))
    }
    return ipcRenderer.invoke(channel, ...args) as Promise<
      InvokeChannels[typeof channel]['result']
    >
  },
  on(channel, listener) {
    if (!EVENT_CHANNELS.includes(channel)) {
      throw new Error(`Blocked IPC event channel: ${String(channel)}`)
    }
    const wrapped = (_event: unknown, payload: EventChannels[typeof channel]) => listener(payload)
    ipcRenderer.on(channel, wrapped)
    return () => ipcRenderer.removeListener(channel, wrapped)
  },
  getPathForFile(file) {
    return webUtils.getPathForFile(file)
  },
}

contextBridge.exposeInMainWorld('ragstem', bridge)
