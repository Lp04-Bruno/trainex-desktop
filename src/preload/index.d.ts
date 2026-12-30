import type { TrainexApi } from '../shared/requests'

declare global {
  interface Window {
    api: TrainexApi
  }
}
