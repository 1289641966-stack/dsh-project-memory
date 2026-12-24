/**
 * Authenticated localhost API for the project-memory boundaries page and the
 * composer memory chip. webServer registers this prefix with auth: 'required'.
 */
import { MemoryStoreError } from './store.js'

export const API_PREFIX = '/api/project-memory'
const MAX_JSON_BYTES = 64 * 1024

class RequestError extends Error {
  constructor(status, code, message) {
    super(message)
    this.name = 'RequestError'
    this.status = status
    this.code = code
  }
}

function sendJson(response, status, payload, extraHeaders = {}) {
  if (response.headersSent) return
  const body = Buffer.from(JSON.stringify(payload), 'utf8')
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': body.length,
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    ...extraHeaders,
  })
  response.end(body)
}

function sendMethodNotAllowed(response, allow) {
  sendJson(response, 405, {
    ok: false,
    error: { code: 'METHOD_NOT_ALLOWED', message: '不支持的请求方法。' },
  }, { allow })
}

async function readJsonBody(request) {
  const declared = Number(request.headers['content-length'] || 0)
  if (Number.isFinite(declared) && declared > MAX_JSON_BYTES) {
    request.resume()
    throw new RequestError(413, 'REQUEST_TOO_LARGE', '请求内容过大。')
  }
  const chunks = []
  let size = 0
  for await (const chunk of request) {
    size += chunk.length
    if (size > MAX_JSON_BYTES) throw new RequestError(413, 'REQUEST_TOO_LARGE', '请求内容过大。')
    chunks.push(chunk)
  }
  if (size === 0) return {}
  let parsed
  try { parsed = JSON.parse(Buffer.concat(chunks).toString('utf8')) } catch {
    throw new RequestError(400, 'INVALID_JSON', '请求内容必须是有效的 JSON。')
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new RequestError(400, 'INVALID_JSON', '请求内容必须是一个 JSON 对象。')
  }
  return parsed
}

const STATUS_BY_CODE = {
  INVALID_BOOLEAN: 400,
  INVALID_TITLE: 400,
  INVALID_PATH: 400,
  INVALID_WORKSPACE: 400,
  INVALID_SESSION: 400,
  PROJECT_NOT_FOUND: 404,
  NO_PROJECT: 409,
  LINK_CONFLICT: 409,
  POOL_UNAVAILABLE: 409,
  ENGINE_UNAVAILABLE: 409,
  ENGINE_WRITE_FAILED: 500,
  GRANT_REVOKE_FAILED: 500,
  PROJECT_CREATE_FAILED: 400,
  PROJECT_UPDATE_FAILED: 400,
  LINK_FAILED: 500,
  UNLINK_FAILED: 500,
}

function errorStatus(error) {
  if (error instanceof RequestError) return error.status
  if (error instanceof MemoryStoreError) return STATUS_BY_CODE[error.code] || 500
  return 500
}

function errorPayload(error) {
  if (error instanceof RequestError || error instanceof MemoryStoreError) {
    return { code: error.code || 'ERROR', message: error.message || '操作失败。' }
  }
  return { code: 'INTERNAL_ERROR', message: '处理请求时发生了内部错误。' }
}

export function createApiHandler(host) {
  return async function handleProjectMemoryRequest(request, response) {
    try {
      const url = new URL(request.url || '/', 'http://localhost')
      if (url.pathname !== API_PREFIX && !url.pathname.startsWith(`${API_PREFIX}/`)) {
        sendJson(response, 404, { ok: false, error: { code: 'NOT_FOUND', message: '找不到项目记忆接口。' } })
        return
      }
      const subpath = url.pathname.slice(API_PREFIX.length) || '/'
      const method = request.method || 'GET'

      if (subpath === '/panel') {
        if (method !== 'GET') return sendMethodNotAllowed(response, 'GET')
        return sendJson(response, 200, { ok: true, bundled: host.bundledPanel() })
      }
      if (subpath === '/state') {
        if (method !== 'GET') return sendMethodNotAllowed(response, 'GET')
        sendJson(response, 200, { ok: true, state: await host.snapshot() })
        return
      }

      if (subpath === '/scope') {
        if (method !== 'GET') return sendMethodNotAllowed(response, 'GET')
        const sessionId = url.searchParams.get('sessionId') || ''
        if (sessionId === '') throw new RequestError(400, 'INVALID_SESSION', '缺少有效的对话 id。')
        sendJson(response, 200, { ok: true, scope: host.scopeFor(sessionId) })
        return
      }

      if (method !== 'POST') return sendMethodNotAllowed(response, subpath === '/state' || subpath === '/scope' ? 'GET' : 'POST')
      const body = await readJsonBody(request)

      if(subpath==='/maintain')return sendJson(response,200,{ok:true,result:await host.maintain(body),state:await host.snapshot()})
      if (subpath === '/training') {
        if (typeof body.allowed !== 'boolean') throw new RequestError(400, 'INVALID_BOOLEAN', '开关值必须是布尔值。')
        host.setTrainingUploadAllowed(body.allowed)
        sendJson(response, 200, { ok: true, state: await host.snapshot() })
        return
      }

      if (subpath === '/projects/create') {
        const result = await host.createProject(body)
        sendJson(response, 200, { ok: true, ...result, state: await host.snapshot() })
        return
      }

      if (subpath === '/projects/update') {
        const result = await host.updateProject(body)
        sendJson(response, 200, { ok: true, ...result, state: await host.snapshot() })
        return
      }

      if (subpath === '/conversations/update') {
        const scope = await host.setConversationIndependent(body)
        sendJson(response, 200, { ok: true, scope, state: await host.snapshot() })
        return
      }

      throw new RequestError(404, 'NOT_FOUND', '找不到这个项目记忆接口。')
    } catch (error) {
      sendJson(response, errorStatus(error), { ok: false, error: errorPayload(error) })
    }
  }
}
