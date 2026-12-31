import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { EVENTS, REQUESTS } from '../shared/requests'

const ask =
  (name: string) =>
  (input: unknown): Promise<unknown> =>
    ipcRenderer.invoke(name, input)

const listen =
  (name: string) =>
  (callback: (payload: unknown) => void): (() => void) => {
    const handler = (_event: IpcRendererEvent, payload: unknown): void => callback(payload)
    ipcRenderer.on(name, handler)
    return () => ipcRenderer.removeListener(name, handler)
  }

const forEach = <T>(list: object, make: (name: string) => T): Record<string, T> =>
  Object.fromEntries(Object.keys(list).map((name) => [name, make(name)]))

contextBridge.exposeInMainWorld('api', { ...forEach(REQUESTS, ask), on: forEach(EVENTS, listen) })
