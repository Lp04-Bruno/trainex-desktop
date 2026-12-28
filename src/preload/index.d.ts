import type { TrainexApi } from '../shared/api'

declare global {
  interface Window {
    api: TrainexApi
  }
}
