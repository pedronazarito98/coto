// Keep upstream callers typed without recording installs or clicks.
export function recordBrowserExtensionInstalled(_source: 'web_store' | 'unpacked'): void {}

export function recordBrowserExtensionUsed(): void {}
