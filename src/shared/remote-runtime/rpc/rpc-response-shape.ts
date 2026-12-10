// Wire validation does not require _meta, and shell-produced native replies have no runtime to name.
export type RpcSuccess = {
  id: string
  ok: true
  result: unknown
  streaming?: true
  _meta?: { runtimeId: string }
}

export type RpcFailure = {
  id: string
  ok: false
  error: { code: string; message: string; data?: unknown }
  _meta?: { runtimeId: string }
}

export type RpcResponse = RpcSuccess | RpcFailure

export function isRpcResponse(value: unknown): value is RpcResponse {
  if (!value || typeof value !== 'object') {
    return false
  }
  const id: unknown = Reflect.get(value, 'id')
  const ok: unknown = Reflect.get(value, 'ok')
  if (typeof id !== 'string') {
    return false
  }
  if (ok === true) {
    // Not Object.hasOwn: the page's first scripts must run on iOS 15.1 to say it needs a newer iOS.
    // A parsed frame is a plain object, so nothing it inherits is named result.
    return 'result' in value
  }
  return ok === false && isRecordWithStrings(Reflect.get(value, 'error'), 'code', 'message')
}

function isRecordWithStrings(value: unknown, ...keys: string[]): boolean {
  return (
    !!value &&
    typeof value === 'object' &&
    keys.every((key) => typeof Reflect.get(value, key) === 'string')
  )
}
