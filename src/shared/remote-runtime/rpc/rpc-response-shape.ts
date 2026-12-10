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
  if (!value || typeof value !== 'object' || !('id' in value) || typeof value.id !== 'string') {
    return false
  }
  const ok = 'ok' in value ? value.ok : undefined
  if (ok === true) {
    // Not Object.hasOwn: the page's first scripts must run on iOS 15.1 to say it needs a newer iOS.
    // A parsed frame is a plain object, so nothing it inherits is named result.
    return 'result' in value
  }
  const error = 'error' in value ? value.error : undefined
  return (
    ok === false &&
    !!error &&
    typeof error === 'object' &&
    'code' in error &&
    typeof error.code === 'string' &&
    'message' in error &&
    typeof error.message === 'string'
  )
}
