#!/usr/bin/env node

import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { extractFile, listPackage } from '@electron/asar'

function findAsar(rootDir) {
  const matches = []
  const stack = [rootDir]
  while (stack.length > 0) {
    const dir = stack.pop()
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const fullPath = join(dir, entry.name)
      if (entry.isDirectory()) {
        stack.push(fullPath)
      } else if (entry.isFile() && entry.name === 'app.asar') {
        matches.push(fullPath)
      }
    }
  }
  return matches
}

const asars = findAsar(process.argv[2] ?? 'dist')
if (asars.length === 0) {
  throw new Error('No app.asar found')
}

// The optional PostHog connector has its own branding. Only reject SDK and ingestion markers.
const transport =
  /posthog-node|(?:[a-z]+\.)?i\.posthog\.com|ORCA_POSTHOG_WRITE_KEY|phc_[a-zA-Z0-9_-]{24,}/
for (const asar of asars) {
  let foundMain = false
  for (const entry of listPackage(asar)) {
    const path = entry.replace(/\\/g, '/').replace(/^\/+/, '')
    if (path.includes('node_modules/posthog-node/')) {
      throw new Error(`Unexpected telemetry SDK in ${asar}`)
    }
    if (!/^out\/(main|preload|renderer)\/.*\.[cm]?js$/.test(path)) {
      continue
    }
    foundMain ||= path.startsWith('out/main/')
    if (transport.test(extractFile(asar, entry.replace(/^[\\/]+/, '')).toString('utf8'))) {
      throw new Error(`Unexpected telemetry transport in ${asar} (${path})`)
    }
  }
  if (!foundMain) {
    throw new Error(`No main-process JavaScript in ${asar}`)
  }
  console.log(`No product telemetry transport found in ${asar}`)
}
