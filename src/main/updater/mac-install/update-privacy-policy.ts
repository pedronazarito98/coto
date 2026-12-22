import { createHash } from 'node:crypto'

export const PRIVACY_RECEIPT = 'coto-privacy-v1.sha256'

// Match transport code, not the optional PostHog connector or its icons.
const telemetryTransport =
  /posthog[-](?:node|js)|@posthog[/]core|\bi[.]posthog[.]com|ORCA[_]POSTHOG_WRITE_KEY|phc[_][a-zA-Z0-9_-]{24}|telemetry[:](?:track|setOptIn|acknowledgeBanner)|pty[:]noteUserInput|[$]process_person_profile/
const MAX_ASAR_BYTES = 512 * 1024 * 1024

export async function checkedAsarDigest(chunks: AsyncIterable<Uint8Array>): Promise<string> {
  const hash = createHash('sha256')
  let size = 0
  let tail = ''
  for await (const chunk of chunks) {
    size += chunk.byteLength
    if (size > MAX_ASAR_BYTES) {
      throw new Error('Update archive exceeds the privacy check limit')
    }
    const text =
      tail + Buffer.from(chunk.buffer, chunk.byteOffset, chunk.byteLength).toString('latin1')
    if (telemetryTransport.test(text)) {
      throw new Error('Update blocked because the package contains product telemetry')
    }
    // Keep enough bytes for signatures that cross a stream boundary.
    tail = text.slice(-96)
    hash.update(chunk)
  }
  if (size === 0) {
    throw new Error('Missing application archive')
  }
  return hash.digest('hex')
}
