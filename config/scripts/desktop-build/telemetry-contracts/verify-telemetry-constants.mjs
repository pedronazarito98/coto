#!/usr/bin/env node

import { createHash } from 'node:crypto'
import { createReadStream, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { listPackage } from '@electron/asar'
import {
  checkedAsarDigest,
  PRIVACY_RECEIPT
} from '../../../../src/main/updater/mac-install/update-privacy-policy.ts'

// A new transport can have unfamiliar signatures. Changes to the disabled entry points need review.
const disabledClients = {
  'src/main/telemetry/client.ts':
    'a6bceae0dca67631c06174d43b1a054285d6b4d28958cbe9091d8268e7fe3692',
  'src/main/telemetry/consent.ts':
    '6215c87b0fa455442de9c712e0f108d20b50268db99abe88cf41a09c96e9173b',
  'src/renderer/src/diagnostics/telemetry/telemetry.ts':
    '76cbcad4e7bf268534c91c806257604509375ab32d90789b6ecde368c12fdcda',
  'src/preload/api/diagnostics/telemetry-api.ts':
    '7f9fab7651783db7efefd72441801ca7049bd7c936ed45485d97eb0ec44018d6'
}

function verifyDisabledClients() {
  for (const [file, expected] of Object.entries(disabledClients)) {
    const text = readFileSync(resolve(import.meta.dirname, '../../../..', file), 'utf8')
    if (createHash('sha256').update(text.replaceAll('\r\n', '\n')).digest('hex') !== expected) {
      throw new Error(
        `Review changes to the disabled telemetry entry point before releasing ${file}`
      )
    }
  }
}

async function* unpackedScripts(resourcesDir) {
  const root = join(resourcesDir, 'app.asar.unpacked', 'out')
  for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (entry.isFile() && /\.[cm]?js$/.test(entry.name)) {
      yield* createReadStream(join(entry.parentPath, entry.name))
    }
  }
}

export async function verifyPackagedPrivacy(resourcesDir, { seal = false } = {}) {
  const asar = join(resourcesDir, 'app.asar')
  const entries = listPackage(asar).map((entry) => entry.replace(/\\/g, '/').replace(/^\/+/, ''))
  for (const target of ['main', 'preload', 'renderer']) {
    if (!entries.some((entry) => entry.startsWith(`out/${target}/`) && entry.endsWith('.js'))) {
      throw new Error(`Missing ${target} JavaScript in ${asar}`)
    }
  }
  verifyDisabledClients()
  const digest = await checkedAsarDigest(createReadStream(asar))
  await checkedAsarDigest(unpackedScripts(resourcesDir))
  const receipt = join(resourcesDir, PRIVACY_RECEIPT)
  if (seal) {
    writeFileSync(receipt, `${digest}\n`)
  } else if (readFileSync(receipt, 'utf8').trim() !== digest) {
    throw new Error(`Privacy receipt mismatch in ${resourcesDir}`)
  }
  console.log(`[privacy] Verified ${asar}`)
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  const root = process.argv[2] ?? 'dist'
  const archives = readdirSync(root, { recursive: true, withFileTypes: true }).filter(
    (entry) => entry.isFile() && entry.name === 'app.asar'
  )
  if (!archives.length) {
    throw new Error('No app.asar found')
  }
  for (const entry of archives) {
    await verifyPackagedPrivacy(entry.parentPath)
  }
}
