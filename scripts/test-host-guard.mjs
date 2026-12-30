import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { onRequest } from '../functions/_middleware.js';

const source = readFileSync('js/gtag.js', 'utf8');
let checks = 0;
for (const host of ['velluminstitute.org','www.velluminstitute.org','vellum-institute-site.pages.dev','preview.vellum-institute-site.pages.dev','localhost','127.0.0.1','velluminstitute.org.evil.test']) {
  for (const protocol of ['https:', 'http:', 'file:']) {
    const loaded = [];
    const sandbox = {location:{hostname:host,protocol},document:{createElement:()=>({}),head:{appendChild:s=>loaded.push(s)}}};
    sandbox.window = sandbox;
    runInNewContext(source, sandbox);
    const enabled = protocol === 'https:' && ['velluminstitute.org','www.velluminstitute.org'].includes(host);
    assert.equal(loaded.length, enabled ? 1 : 0);
    assert.equal(sandbox.dataLayer?.length ?? 0, enabled ? 2 : 0);
    if (enabled) {
      assert.equal(loaded[0].src, 'https://www.googletagmanager.com/gtag/js?id=G-G39VWLZ05D');
      assert.equal(sandbox.dataLayer[1][1], 'G-G39VWLZ05D');
    }
    checks++;
  }
}
for (const host of ['www.velluminstitute.org','velluminstitute.org','vellum-institute-site.pages.dev','localhost']) {
  for (const method of ['GET','HEAD','POST','OPTIONS']) {
    const url = 'https://' + host + '/courses/?utm_source=verification&x=%2B';
    let next = 0;
    const response = await onRequest({request:new Request(url,{method}),next:()=>{next++;return new Response('next')}});
    if (host === 'www.velluminstitute.org') {
      assert.equal(response.status, ['GET','HEAD'].includes(method) ? 301 : 308);
      assert.equal(response.headers.get('location'),'https://velluminstitute.org/courses/?utm_source=verification&x=%2B');
      assert.equal(next,0);
    } else {
      assert.equal(next,1);
      assert.equal(response.status,200);
    }
    checks++;
  }
}
// Protected route content is not altered; canonical middleware passes apex requests to the existing gate.
const paths = readFileSync('sitemap.xml', 'utf8').matchAll(/<loc>https:\/\/velluminstitute\.org([^<]+)<\/loc>/g);
for (const match of paths) {
  if (!match[1].endsWith('/')) continue;
  const html=readFileSync(join('.',match[1],'index.html'),'utf8');
  assert.doesNotMatch(html,/Independent learning resources:/);
  assert.doesNotMatch(html,/Every course capped at fifteen students\. Applications reviewed on a rolling basis\./);
  assert.doesNotMatch(html,/href="https:\/\/corelooppress\.com\//);
  assert.doesNotMatch(html,/href="https:\/\/lexiconlabs\.store\//);
  assert.doesNotMatch(html,/src="https:\/\/www\.googletagmanager\.com\/gtag\/js/);
  checks++;
}
console.log(checks + ' offline host, redirect and public footer contracts passed; no requests sent');
