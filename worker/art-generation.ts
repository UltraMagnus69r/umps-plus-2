import { GENERATED_ART_OPTIONS, getOpenAIArtSize } from '../src/authority/generatedArtSizes'

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> }
  ART_RATE_LIMIT: { limit(options: { key: string }): Promise<{ success: boolean }> }
  ART_GENERATION_PASSWORD?: string
  OPENAI_API_KEY?: string
}

const ART_API = '/api/art/'
const ACCESS_HOST = 'pipmint.geektechnow.com'
const MAX_JSON_BYTES = 16_384
const MAX_PROMPT = 4000
const MAX_REFERENCE_URL = 2048
const MODEL = 'gpt-image-2.5-sunburst'

function json(body: object, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

function error(message: string, status: number) {
  return json({ error: message }, status)
}

async function readRequest(request: Request): Promise<Record<string, unknown> | null> {
  const reader = request.body?.getReader()
  if (!reader) return null
  const decoder = new TextDecoder()
  let size = 0
  let text = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > MAX_JSON_BYTES) {
      await reader.cancel()
      return null
    }
    text += decoder.decode(value, { stream: true })
  }
  try {
    const body: unknown = JSON.parse(text + decoder.decode())
    return body && typeof body === 'object' && !Array.isArray(body) ? body as Record<string, unknown> : null
  } catch {
    return null
  }
}

async function matchesPassword(candidate: string, secret: string) {
  const encoder = new TextEncoder()
  const [actual, expected] = await Promise.all([candidate, secret].map(async (value) =>
    new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value))),
  ))
  let difference = 0
  for (let index = 0; index < actual.length; index++) difference |= actual[index] ^ expected[index]
  return difference === 0
}

function parseReference(value: string): string | null {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null
  } catch {
    return null
  }
}

async function serveSite(request: Request, env: Env, url: URL): Promise<Response> {
  const onAccessHost = url.hostname === ACCESS_HOST
  const browserNavigation = request.method === 'GET' &&
    (request.headers.get('Sec-Fetch-Mode') === 'navigate' ||
      request.headers.get('Accept')?.includes('text/html'))
  const lastSegment = url.pathname.split('/').filter(Boolean).at(-1) ?? ''
  const canServeShell = browserNavigation && !lastSegment.includes('.') &&
    !url.pathname.startsWith('/api/') && !url.pathname.startsWith('/cdn-cgi/')
  const retireServiceWorker = onAccessHost && url.pathname === '/sw.js'

  let response = await env.ASSETS.fetch(retireServiceWorker
    ? new Request(new URL('/access-service-worker.js', url), request)
    : request)
  if (response.status === 404 && canServeShell) {
    response = await env.ASSETS.fetch(new Request(new URL('/', url), request))
  }
  if (!retireServiceWorker && !response.headers.get('Content-Type')?.includes('text/html')) return response

  const headers = new Headers(response.headers)
  headers.set('Cache-Control', 'private, no-store')
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers })
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (!url.pathname.startsWith(ART_API)) return serveSite(request, env, url)
    const unlock = url.pathname === ART_API + 'unlock'
    if (!unlock && url.pathname !== ART_API + 'generate') return error('Endpoint unavailable.', 404)
    if (request.method !== 'POST') return error('Use POST.', 405)
    if (request.headers.get('Origin') !== url.origin) return error('Open PipMint to use Generate Art.', 403)
    if (!request.headers.get('Content-Type')?.startsWith('application/json')) return error('Invalid request.', 415)
    if (!env.ART_GENERATION_PASSWORD || !env.OPENAI_API_KEY) return error('Generate Art hasn’t been configured yet.', 503)

    const body = await readRequest(request)
    if (!body) return error('Invalid request.', 400)
    const password = typeof body.password === 'string' ? body.password : ''
    if (!password || password.length > 256 || !(await matchesPassword(password, env.ART_GENERATION_PASSWORD))) {
      const key = 'unlock:' + (request.headers.get('CF-Connecting-IP') ?? 'unknown')
      if (!(await env.ART_RATE_LIMIT.limit({ key })).success) return error('Too many password attempts. Try again in a minute.', 429)
      return error('Incorrect art generation password.', 401)
    }
    if (unlock) return json({ unlocked: true })

    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : ''
    const artworkSize = GENERATED_ART_OPTIONS.find((option) => option.id === body.orientation)
    const reference = typeof body.referenceUrl === 'string' ? body.referenceUrl.trim() : ''
    if (!prompt || prompt.length > MAX_PROMPT) return error('Enter an art prompt of up to 4,000 characters.', 400)
    if (!artworkSize) return error('Choose Portrait, Landscape, or B-Landscape.', 400)
    const imageUrl = reference.length <= MAX_REFERENCE_URL && reference ? parseReference(reference) : null
    if (reference && !imageUrl) return error('Enter a valid HTTPS reference image URL.', 400)
    if (!(await env.ART_RATE_LIMIT.limit({ key: 'generate' })).success) {
      return error('Art generation is busy. Try again in a minute.', 429)
    }

    try {
      const result = await fetch('https://api.openai.com/v1/images/' + (imageUrl ? 'edits' : 'generations'), {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + env.OPENAI_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: MODEL,
          prompt,
          size: getOpenAIArtSize(artworkSize),
          quality: 'medium',
          output_format: 'webp',
          n: 1,
          ...(imageUrl ? { images: [{ image_url: imageUrl }] } : {}),
        }),
        signal: AbortSignal.timeout(180_000),
      })
      if (result.status === 429) return error('OpenAI’s usage limit was reached. Try again later.', 429)
      if (result.status === 401 || result.status === 403) return error('OpenAI access needs attention from the site owner.', 502)
      if (result.status === 400) return error('OpenAI couldn’t use this prompt or reference URL. Try adjusting it.', 422)
      if (!result.ok) return error('OpenAI couldn’t generate the artwork. Try again later.', 502)
      const output = await result.json() as { data?: Array<{ b64_json?: string }> }
      const encoded = output.data?.[0]?.b64_json
      if (!encoded) return error('OpenAI returned no artwork.', 502)
      return new Response(Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0)), {
        headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
      })
    } catch {
      return error('Art generation didn’t finish. Try again later.', 502)
    }
  },
}
