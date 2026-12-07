#!/usr/bin/env node
// Serves a built fixture flavour: pnpm fixture:serve broken|fixed
// Uses vite preview (SPA fallback included) on port 4173.
import { spawn } from 'node:child_process'

const flavour = process.argv[2]
if (flavour !== 'broken' && flavour !== 'fixed') {
  console.error('usage: pnpm fixture:serve <broken|fixed>')
  process.exit(2)
}

const child = spawn(
  'pnpm',
  [
    '--filter',
    '@tabsure-fixture/shop',
    'exec',
    'vite',
    'preview',
    '--outDir',
    `dist/${flavour}`,
    '--port',
    '4173',
    '--strictPort',
  ],
  { stdio: 'inherit', shell: process.platform === 'win32' },
)

child.on('exit', (code) => {
  process.exit(code ?? 0)
})
