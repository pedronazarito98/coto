import type { Translate } from '../i18n/mobile-i18n'

function isOrcaInstallUrl(data: string): boolean {
  try {
    const url = new URL(data.trim())
    const path = url.pathname.replace(/\/$/, '')
    switch (url.origin) {
      case 'https://apps.apple.com':
        return /^\/(?:[a-z]{2}\/)?app\/(?:[^/]+\/)?id6766130217$/.test(path)
      // coto.app: desktops released before the move to coto.app show the old host.
      case 'https://coto.app':
      case 'https://www.coto.app':
        return path === '/download/android'
      // Older desktops offered TestFlight and versioned APK downloads.
      case 'https://testflight.apple.com':
        return path === '/join/YjeGMQBA'
      case 'https://github.com':
        return /^\/pedronazarito98\/coto\/releases\/download\/mobile-android-v[^/]+\/app-release\.apk$/.test(
          path
        )
      default:
        return false
    }
  } catch {
    return false
  }
}

export function getPairingScanErrorMessage(data: string, t: Translate): string {
  return isOrcaInstallUrl(data)
    ? t(
        'app.pairScan.downloadCodeScanned',
        'That’s the download code. Scan the pairing code in Settings → Mobile on your computer.'
      )
    : t('app.pairScan.invalidQrCode', 'Not a valid Coto QR code')
}
