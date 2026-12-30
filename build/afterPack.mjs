import { rm } from 'fs/promises'
import { join } from 'path'

// Electron only needs it for WebGPU, which the app does not use
export default ({ appOutDir }) => rm(join(appOutDir, 'dxcompiler.dll'))
