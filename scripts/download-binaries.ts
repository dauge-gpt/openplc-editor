/**
 * Verify the integrity-locked STruC++ installation and download the pinned HMI widget libraries.
 *
 * Usage:
 *   ts-node scripts/download-binaries.ts [--force] [--strucpp-only | --hmi-widgets-only]
 *
 * Use npm ci to reinstall STruC++. --force applies only to HMI widget setup. OPENPLC_HMI_WIDGETS_DIR set to
 * a local openplc-hmi-widgets build directory (its dist/) installs that build instead of the pinned release.
 */

import fs from 'fs'
import path from 'path'

import {
  setupWidgetsRelease,
  WIDGETS_OVERRIDE_ENV,
  WidgetsSetupError,
  type WidgetsSetupMechanisms,
  widgetsReleasePin,
} from '../src/backend/shared/hmi/lib/widgets-release-setup'

const { verifyCompiler } = require('./verify-compiler-lock.cjs')

// ---------------------------------------------------------------------------
// Paths
// ---------------------------------------------------------------------------

const ROOT_DIR = path.resolve(__dirname, '..')
const VERSIONS_FILE = path.join(ROOT_DIR, 'binary-versions.json')
const HMI_WIDGETS_DIR = path.join(ROOT_DIR, 'vendor', 'hmi-widgets')

// ---------------------------------------------------------------------------
// CLI argument parsing
// ---------------------------------------------------------------------------

function parseArgs(): { force: boolean; strucpp: boolean; hmiWidgets: boolean } {
  const args = process.argv.slice(2)
  return {
    force: args.includes('--force'),
    strucpp: !args.includes('--hmi-widgets-only'),
    hmiWidgets: !args.includes('--strucpp-only'),
  }
}

function rmrf(p: string): void {
  if (fs.existsSync(p)) {
    fs.rmSync(p, { recursive: true, force: true })
  }
}

// ---------------------------------------------------------------------------
// HMI widget libraries
// ---------------------------------------------------------------------------

function readIfExists(file: string): Promise<Uint8Array | null> {
  return Promise.resolve(fs.existsSync(file) ? new Uint8Array(fs.readFileSync(file)) : null)
}

/** File and network mechanisms of the shared HMI widgets setup. */
const widgetsMechanisms: WidgetsSetupMechanisms = {
  async fetchAsset(url) {
    const response = await fetch(url, { redirect: 'follow' })
    if (response.status === 404) return null
    if (!response.ok) throw new Error(`Failed to download ${url}: ${response.status} ${response.statusText}`)
    return new Uint8Array(await response.arrayBuffer())
  },
  readOverride: (dir, file) => readIfExists(path.join(dir, file)),
  readInstalled: (file) => readIfExists(path.join(HMI_WIDGETS_DIR, file)),
  writeInstalled(files) {
    fs.mkdirSync(path.dirname(HMI_WIDGETS_DIR), { recursive: true })
    const tmpDir = fs.mkdtempSync(path.join(path.dirname(HMI_WIDGETS_DIR), '.tmp-hmi-widgets-'))
    try {
      for (const [name, bytes] of files) fs.writeFileSync(path.join(tmpDir, name), bytes)
      rmrf(HMI_WIDGETS_DIR)
      fs.renameSync(tmpDir, HMI_WIDGETS_DIR)
      fs.chmodSync(HMI_WIDGETS_DIR, 0o755)
    } finally {
      rmrf(tmpDir)
    }
    return Promise.resolve()
  },
  log: (message) => console.log(`  ${message}`),
}

async function setupHmiWidgets(versions: unknown, force: boolean): Promise<void> {
  const pin = widgetsReleasePin(versions)
  const overrideDir = process.env[WIDGETS_OVERRIDE_ENV] ? path.resolve(process.env[WIDGETS_OVERRIDE_ENV]) : undefined
  const result = await setupWidgetsRelease(pin, { overrideDir, force }, widgetsMechanisms)
  const what = `HMI widgets ${overrideDir ? 'local build' : pin.version} (${result.libraries.join(', ')})`
  if (result.source === 'installed') console.log(`  ${what} already installed, skipping.`)
  else console.log(`  ${what} installed from ${result.source === 'override' ? overrideDir : 'the release'}.`)
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  const { force, strucpp, hmiWidgets } = parseArgs()

  if (strucpp) {
    if (force && !hmiWidgets) {
      throw new Error('--force no longer installs an untracked compiler; run npm ci to reinstall the locked toolchain')
    }
    const result = verifyCompiler(ROOT_DIR)
    console.log(`[download-binaries] verified locked STruCpp ${result.version} (${result.packages.length} packages)`)
  }

  if (hmiWidgets) {
    const versions: unknown = JSON.parse(fs.readFileSync(VERSIONS_FILE, 'utf-8'))
    await setupHmiWidgets(versions, force)
  }

  console.log(`[download-binaries] Done.`)
}

main().catch((err) => {
  console.error('[download-binaries] Fatal error:', err instanceof WidgetsSetupError ? err.message : err)
  process.exit(1)
})
