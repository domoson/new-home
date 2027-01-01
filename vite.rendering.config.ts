import { realpathSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, mergeConfig } from 'vite'
import app from './vite.config.ts'

// Same real app as Vite dev. The only test-specific change is filesystem
// allowance for a shared/symlinked node_modules when comparing Git worktrees.
export default mergeConfig(app,defineConfig({
  server:{fs:{allow:[resolve('.'),realpathSync(resolve('node_modules'))]}},
}))
