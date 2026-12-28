// Read-only. Test the loopback preview unless a specific CloudFront hostname is supplied.
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const host = process.argv[2];
if (host) assert(/^[a-z0-9]+\.cloudfront\.net$/.test(host),'Expected a distribution hostname only');
const base = host ? 'https://'+host : 'http://127.0.0.1:8794';
const get = path => fetch(base+path,{redirect:'manual',signal:AbortSignal.timeout(20000)});
const csp = readFileSync('hosting.yaml','utf8').match(/ContentSecurityPolicy: "([^"]+)"/)[1];
for (const key of ['',...readdirSync('site')]){
  const response = await get('/'+key);
  assert.equal(response.status,200,key);
  assert.equal(response.headers.get('content-security-policy'),csp,key);
  assert.equal(response.headers.get('x-content-type-options'),'nosniff',key);
  assert.equal(response.headers.get('x-frame-options'),'DENY',key);
  if (process.argv[3]!=='--custom-domain')
    assert.match(response.headers.get('x-robots-tag') || '',/noindex/);
  if (host) assert.match(response.headers.get('strict-transport-security') || '',/max-age=31536000/);
  assert.deepEqual(Buffer.from(await response.arrayBuffer()),readFileSync('site/'+(key||'index.html')),key);
}
for (const path of ['/missing/example.html','/hosting.yaml','/release.mjs']){
  const response = await get(path);
  assert.equal(response.status,404,path);
  assert.deepEqual(Buffer.from(await response.arrayBuffer()),readFileSync('site/404.html'),path);
}
console.log('Verified homepage, all public files, response headers, nested 404 and separation of deployment files at '+base);
