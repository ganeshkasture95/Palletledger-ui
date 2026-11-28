/**
 * The only way the UI talks to the API.
 *
 * Every failure becomes one ApiError {status, code, detail, fields}, whether the API answered
 * with its JSON error, the network was down, the request timed out or a proxy returned HTML.
 * So every screen shows errors the same way.
 */
import { API_BASE_URL } from '../config'
import type { ApiErrorBody } from './types'

export const DEFAULT_TIMEOUT_MS = 20_000
/** Free hosting sleeps when idle; waking takes up to about a minute. */
export const LOGIN_TIMEOUT_MS = 90_000

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly fields: Record<string, string[]>

  constructor(status: number, code: string, detail: string, fields: Record<string, string[]> = {}) {
    super(detail)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fields = fields
  }
}

export function isNetworkError(error: unknown): boolean {
  return error instanceof ApiError && (error.code === 'NETWORK_ERROR' || error.code === 'TIMEOUT')
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
}

// --- Auth hooks (set by AuthProvider) ------------------------------------------------
let authToken: string | null = null
let unauthorizedHandler: (() => void) | null = null

export function setAuthToken(token: string | null): void {
  authToken = token
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler
}

// --- Connectivity (for the "connection lost" banner) -----------------------------------
type Connectivity = 'online' | 'offline'
let connectivity: Connectivity = 'online'
const connectivityListeners = new Set<() => void>()

function setConnectivity(next: Connectivity): void {
  if (next === connectivity) return
  connectivity = next
  connectivityListeners.forEach((listener) => listener())
}

export function subscribeConnectivity(listener: () => void): () => void {
  connectivityListeners.add(listener)
  return () => connectivityListeners.delete(listener)
}

export function getConnectivity(): Connectivity {
  return connectivity
}

// --- Requests ---------------------------------------------------------------------------
interface RequestOptions {
  body?: unknown
  timeoutMs?: number
  /** Login/logout: a 401 there is an answer, not "your session ended". */
  skipAuthHandling?: boolean
}

function isErrorBody(data: unknown): data is ApiErrorBody {
  return typeof data === 'object' && data !== null && 'code' in data && 'detail' in data
}

async function send(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(url, { ...init, signal: controller.signal })
    setConnectivity('online')
    return response
  } catch {
    setConnectivity('offline')
    if (controller.signal.aborted) {
      throw new ApiError(0, 'TIMEOUT', 'The server took too long to answer. Please try again.')
    }
    throw new ApiError(0, 'NETWORK_ERROR', "Can't reach the server. Check your connection and try again.")
  } finally {
    clearTimeout(timer)
  }
}

export async function api<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'
  if (authToken) headers.Authorization = `Token ${authToken}`

  const response = await send(
    `${API_BASE_URL}${path}`,
    { method, headers, body: options.body === undefined ? undefined : JSON.stringify(options.body) },
    options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
  )

  if (response.status === 204) return undefined as T
  const text = await response.text()
  let data: unknown = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = null // e.g. an HTML page from a proxy while the server wakes up
  }

  if (response.ok) return data as T

  if (response.status === 401 && !options.skipAuthHandling && authToken) {
    unauthorizedHandler?.()
  }
  if (isErrorBody(data)) {
    throw new ApiError(response.status, data.code, data.detail, data.fields ?? {})
  }
  if (response.status >= 500) {
    throw new ApiError(response.status, 'SERVER_ERROR', 'The server had a problem. Please try again.')
  }
  throw new ApiError(response.status, 'HTTP_ERROR', `Request failed (HTTP ${response.status}).`)
}

/** Unauthenticated readiness check; also wakes a sleeping server. */
export async function checkHealth(timeoutMs = LOGIN_TIMEOUT_MS): Promise<true> {
  const response = await send(`${API_BASE_URL}/health/`, { method: 'GET' }, timeoutMs)
  if (!response.ok) throw new ApiError(response.status, 'SERVER_ERROR', 'The server is not ready yet.')
  return true
}
