import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildMachineDiscovery } from './build-machine-discovery.mjs';
import { onRequest as reportsGate } from '../functions/reports/_middleware.js';
import { onRequest as canonicalMiddleware } from '../functions/_middleware.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(join(root, path), 'utf8');
const origin = 'https://velluminstitute.org';
const sitemap = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const extract = (text) => [...text.matchAll(/\]\((https:\/\/velluminstitute\.org[^)]+)\)/g)].map((m) => m[1]);
const outputs = ['llms.txt', 'llms-full.txt', 'reports.md'];
const before = Object.fromEntries(outputs.map((file) => [file, read(file)]));
buildMachineDiscovery();
for (const file of outputs) assert.equal(read(file), before[file], 'generator is idempotent: ' + file);

for (const file of outputs) {
  const text = read(file);
  assert.match(text, /^# .+\n\n> /, 'H1 and summary: ' + file);
  assert.doesNotMatch(text, /<html|<script|<form|\/offer\/|\/tuition\/|\/api\/|\/full-application|\/partner-survey|\/newsletter\/issue-03\/|\.pages\.dev|\/preview\/|\.pdf|\$1,750|\$3,300|password|studentName|parentName|AKfycbw/i);
  for (const url of extract(text)) {
    assert.ok(sitemap.includes(url) || ['/llms-full.txt', '/reports.md', '/sitemap.xml'].some((path) => url === origin + path),
      'all links are reviewed canonical public routes or generated resources: ' + url);
    const path = new URL(url).pathname;
    assert.ok(existsSync(join(root, path.endsWith('/') ? path.slice(1) + 'index.html' : path.slice(1))), 'linked artifact exists');
  }
}

const allText = read('llms-full.txt');
const publicRoutes = sitemap.filter((url) => !url.endsWith('/newsletter/issue-03/'));
assert.deepEqual([...new Set(extract(allText).filter((url) => sitemap.includes(url)))].sort(), publicRoutes.sort(),
  'extended reference covers each reviewed public sitemap route exactly once as a unique URL');

const llms = read('llms.txt');
for (const path of ['reports/', 'newsletter/issue-01/', 'newsletter/issue-02/', 'newsletter/issue-04/', 'newsletter/issue-05/', 'reports.md', 'llms-full.txt']) {
  assert.ok(extract(llms).includes(origin + '/' + path), 'concise index includes ' + path);
}

const report = read('reports.md');
const reportHtml = read('reports/index.html');
for (const phrase of ['Four free online samples', '2028 Admissions Guides', '15 STATE GUIDES', '4 NATIONAL AND INTERNATIONAL GUIDES', 'International Guides will be available in English and Chinese.', 'free updates through the Fall 2028 admissions cycle']) {
  assert.ok(reportHtml.includes(phrase), 'review report source changed: ' + phrase);
}
assert.match(reportHtml, /Coming soon: 19 Fall 2028 admissions guides/);
assert.match(report, /19 guides: 15 state guides and four national or international guides/);
assert.match(report, /Four free online samples/);
assert.doesNotMatch(report, /2027 planning edition|available for purchase/i);

for (const url of publicRoutes) {
  const path = new URL(url).pathname;
  if (!path.endsWith('/')) continue;
  const html = read(path.slice(1) + 'index.html');
  assert.equal((html.match(/rel="describedby" href="\/llms\.txt"/g) || []).length, 1);
  assert.doesNotMatch(html, /<meta\b[^>]*name="robots"[^>]*content="[^"]*noindex/i, path);
}
for (const file of ['newsletter/issue-03/index.html', 'newsletter/issue-03/access/index.html', 'offer/index.html', 'offer/unlock.html', 'tuition/index.html', 'partner-survey.html', 'full-application.html']) {
  const html = read(file);
  assert.doesNotMatch(html, /rel="describedby" href="\/llms\.txt"|rel="alternate" type="text\/markdown"/i, 'protected route not advertised');
  assert.match(html, /noindex/i, 'protected directive retained');
}

assert.match(reportHtml, /<link rel="alternate" type="text\/markdown" href="\/reports\.md">/);
const headers = read('_headers');
for (const file of ['llms.txt', 'llms-full.txt']) assert.ok(headers.includes('/' + file + '\n  Content-Type: text/plain; charset=utf-8'));
assert.ok(headers.includes('/reports.md\n  Content-Type: text/markdown; charset=utf-8\n  Link: <https://velluminstitute.org/reports/>; rel="canonical"'));
for (const path of ['/reports/', '/reports/california-university-admissions-guide/', '/reports/texas-university-admissions-guide/', '/reports/new-york-university-admissions-guide/', '/reports/florida-university-admissions-guide/']) {
  const resp = await reportsGate({request:new Request(origin + path),next:() => new Response('existing report')});
  assert.equal(resp.status, 200);
}
for (const path of ['/reports/shop/', '/reports/private-preview/', '/reports/index.md', '/reports/download.pdf']) {
  const resp = await reportsGate({request:new Request(origin + path),next:() => { throw new Error('protected route leaked'); }});
  assert.equal(resp.status, 404);
  assert.equal(resp.headers.get('x-robots-tag'), 'noindex, nofollow');
}
for (const path of outputs) {
  const resp = await canonicalMiddleware({request:new Request(origin + '/' + path),next:() => new Response(read(path))});
  assert.equal(resp.status, 200);
  assert.equal(await resp.text(), read(path));
}
console.log('Machine-discovery tests passed: public links, generated resources, protected routes, idempotence and homepage/report discovery.');
