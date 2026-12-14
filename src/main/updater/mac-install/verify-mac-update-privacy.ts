import { once } from 'node:events'
import { runProcess, spawnProcess } from '@orca/process-host'
import { checkedAsarDigest, PRIVACY_RECEIPT } from './update-privacy-policy'

const RESOURCES = 'Coto.app/Contents/Resources'
const UNZIP = '/usr/bin/unzip'

export async function verifyMacUpdatePrivacy(zip: string): Promise<void> {
  const receipt = await runProcess({
    program: UNZIP,
    args: ['-p', zip, `${RESOURCES}/${PRIVACY_RECEIPT}`],
    timeoutMs: 10_000,
    maxOutputBytes: 256,
    killOnOutputLimit: true
  })
  if (receipt.code !== 0 || receipt.outputTruncated || !/^[a-f0-9]{64}\n?$/.test(receipt.stdout)) {
    throw new Error('Update blocked because the Coto privacy receipt is missing or invalid')
  }

  const digest = await inspectArchiveEntries(zip, 'app.asar')
  if (digest !== receipt.stdout.trim()) {
    throw new Error('Update blocked because the application did not pass the Coto privacy check')
  }
  await inspectArchiveEntries(zip, 'app.asar.unpacked/out/*.js')
}

async function inspectArchiveEntries(zip: string, pattern: string): Promise<string> {
  const archive = spawnProcess({
    program: UNZIP,
    args: ['-p', zip, `${RESOURCES}/${pattern}`],
    stdio: ['ignore', 'pipe', 'ignore']
  })
  const timeout = setTimeout(() => archive.kill('SIGKILL'), 60_000)
  try {
    if (!archive.stdout) {
      throw new Error('Unable to read the update archive')
    }
    const [digest, [code]] = await Promise.all([
      checkedAsarDigest(archive.stdout),
      once(archive, 'close')
    ])
    if (code !== 0) {
      throw new Error('Unable to verify the update archive')
    }
    return digest
  } finally {
    clearTimeout(timeout)
    if (archive.exitCode === null) {
      archive.kill()
    }
  }
}
