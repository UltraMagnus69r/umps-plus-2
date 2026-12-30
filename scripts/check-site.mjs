import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
const source = readFileSync('worker/site.ts','utf8')
const js = ts.transpile(source, { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 })
const site = (await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'))).default
const fetchSite = (path, options) => site.fetch(new Request('https://pipmint.geektechnow.com' + path, options), {
  ASSETS: { fetch(request) {
    const path = new URL(request.url).pathname
    assert(!path.startsWith('/api/art/'))
    if (path === '/') return new Response('studio', {headers:{'Content-Type':'text/html'}})
    if (path === '/access-service-worker.js') return new Response('retire')
    return new Response(null,{status:404})
  }}
})
for (const path of ['/api/art/unlock','/api/art/generate']) {
  for (const method of ['GET','POST']) assert.equal((await fetchSite(path,{method})).status,404)
}
const navigation = await fetchSite('/creator',{headers:{Accept:'text/html'}})
assert.equal(await navigation.text(),'studio')
assert.equal(navigation.headers.get('Cache-Control'),'private, no-store')
assert.equal(await (await fetchSite('/sw.js')).text(),'retire')
assert.equal((await fetchSite('/missing.png')).status,404)
