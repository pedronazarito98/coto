#!/usr/bin/env node

import { findInstalledMacSigningIdentity } from './mac-signing-identity.cjs'

const required = [
  ...(process.env.APPLE_KEYCHAIN_PROFILE?.trim()
    ? []
    : ['APPLE_ID', 'APPLE_APP_SPECIFIC_PASSWORD', 'APPLE_TEAM_ID']),
  ...(process.env.ORCA_MAC_TEAM_ID?.trim() ? [] : ['APPLE_TEAM_ID']),
  ...(process.env.CSC_NAME?.trim() || findInstalledMacSigningIdentity()
    ? []
    : ['CSC_LINK', 'CSC_KEY_PASSWORD'])
]

const missing = required.filter((key) => {
  const value = process.env[key]
  return typeof value !== 'string' || value.trim().length === 0
})

if (missing.length > 0) {
  // Allow local ad-hoc validation but fail production release before unsigned/unnotarized package can appear successful.
  console.error('Missing required macOS release signing environment variables:')
  for (const key of missing) {
    console.error(`- ${key}`)
  }
  console.error('')
  console.error('Use `pnpm build:mac` for local ad-hoc builds, or configure a')
  console.error('Developer ID identity and Apple notarization credentials before')
  console.error('running the production release build.')
  process.exit(1)
}
