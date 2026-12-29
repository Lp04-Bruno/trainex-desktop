import { create } from 'zustand'

export const useClock = create<{ nowMs: number }>(() => ({ nowMs: Date.now() }))

export const useNow = (): number => useClock((s) => s.nowMs)
