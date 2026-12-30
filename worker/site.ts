interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> }
}
const ART_API = '/api/art/'
const ACCESS_HOST = 'pipmint.geektechnow.com'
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
    if (url.pathname.startsWith(ART_API)) return new Response(null, { status: 404 })
    return serveSite(request, env, url)
  },
}
