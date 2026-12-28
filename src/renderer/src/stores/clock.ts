import { create } from 'zustand'

/** The current time for rendering, refreshed every minute (render itself must not read the clock). */
export const useClock = create<{ nowMs: number }>(() => ({ nowMs: Date.now() }))

export const useNow = (): number => useClock((s) => s.nowMs)
