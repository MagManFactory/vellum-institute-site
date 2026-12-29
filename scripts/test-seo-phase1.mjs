import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');
const { courses, faqs } = JSON.parse(read('scripts/seo-content.json'));

const pages = {
  '/': { file: 'index.html', title: 'Vellum Institute | Live seminars with real faculty' },
  '/about/': { file: 'about/index.html', title: 'About Vellum | Vellum Institute' },
  '/courses/': { file: 'courses/index.html', title: 'Courses and seminars | Vellum Institute' },
  '/how-it-works/': { file: 'how-it-works/index.html', title: 'How Vellum works | Vellum Institute' },
  '/pricing/': { file: 'pricing/index.html', title: 'Seminar pricing | Vellum Institute' },
  '/guided-research/': { file: 'guided-research/index.html', title: 'Guided research and apprenticeship | Vellum Institute' },
  '/faq/': { file: 'faq/index.html', title: 'FAQ | Vellum Institute' },
  '/apply/': { file: 'apply/index.html', title: 'Apply to Vellum | Vellum Institute' },
  '/counselors/': { file: 'counselors/index.html', title: 'Counselors &amp; advisors | Vellum Institute' },
  '/insights/': { file: 'insights/index.html', title: 'Insights | Vellum Institute' },
  '/insights/college-selectivity/': { file: 'insights/college-selectivity/index.html', title: 'Selective-college acceptance rates | Vellum Institute' },
  '/privacy/': { file: 'privacy/index.html', title: 'Privacy Notice | Vellum Institute' },
  '/newsletter/': { file: 'newsletter/index.html', title: 'The Vellum Brief | Vellum Institute' },
  '/offer/': { file: 'offer/index.html', title: 'Seminar tuition and application | Vellum Institute' }
};

const gtagConfig = read('js/gtag.js');
assert.match(gtagConfig, /gtag\('config', 'G-G39VWLZ05D'\)/, 'gtag.js config id');
assert.doesNotMatch(gtagConfig, /G-W4TVNVLX3X/, 'gtag.js retired GA4 id');

const titles = Object.values(pages).map((page) => page.title);
assert.equal(new Set(titles).size, titles.length, 'page titles must be unique');

for (const [path, page] of Object.entries(pages)) {
  const html = read(page.file);
  assert.match(html, new RegExp(`<title>${page.title}</title>`), `${path} title`);
  assert.match(html, /<meta name="description" content="[^"]+"/, `${path} description`);
  assert.doesNotMatch(html, /googletagmanager\.com\/gtag\/js\?id=G-G39VWLZ05D/, `${path} must load GA only via guard`);
  assert.match(html, /\/js\/gtag\.js/, `${path} gtag config`);
  assert.doesNotMatch(html, /G-W4TVNVLX3X/, `${path} retired GA4 id`);
  if (path !== '/offer/') {
    assert.match(html, /EducationalOrganization/, `${path} Organization JSON-LD`);
  }
}

const titleSet = new Set([
  read('index.html').match(/<title>([^<]+)<\/title>/)[1],
  read('pricing/index.html').match(/<title>([^<]+)<\/title>/)[1],
  read('faq/index.html').match(/<title>([^<]+)<\/title>/)[1],
  read('courses/index.html').match(/<title>([^<]+)<\/title>/)[1]
]);
assert.equal(titleSet.size, 4, 'home/pricing/faq/courses titles must differ');

const descSet = new Set([
  read('index.html').match(/<meta name="description" content="([^"]+)"/)[1],
  read('pricing/index.html').match(/<meta name="description" content="([^"]+)"/)[1],
  read('faq/index.html').match(/<meta name="description" content="([^"]+)"/)[1],
  read('courses/index.html').match(/<meta name="description" content="([^"]+)"/)[1]
]);
assert.equal(descSet.size, 4, 'home/pricing/faq/courses descriptions must differ');

const faqHtml = read('faq/index.html');
const homeHtml = read('index.html');
for (const item of faqs) {
  assert.match(faqHtml, new RegExp(item.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(homeHtml, new RegExp(item.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  const snippet = item.a ? item.a.slice(0, 40) : 'Complete the short survey and we send';
  assert.ok(faqHtml.includes(snippet), `faq page missing answer snippet: ${snippet}`);
  assert.ok(homeHtml.includes(snippet), `homepage missing answer snippet: ${snippet}`);
}
assert.match(faqHtml, /"@type":"FAQPage"/);
assert.match(faqHtml, /Who is Vellum Institute for\?/);
assert.doesNotMatch(faqHtml, /id="faqList"><\/div>/);

const coursesHtml = read('courses/index.html');
for (const course of courses) {
  assert.ok(coursesHtml.includes(course.title), `courses page missing ${course.title}`);
  assert.ok(homeHtml.includes(course.title), `homepage missing ${course.title}`);
}
assert.match(coursesHtml, /"@type":"Course"/);
assert.match(read('pricing/index.html'), /By inquiry/);
assert.match(read('pricing/index.html'), /Eight live 90-minute sessions/);

const sitemap = read('sitemap.xml');
assert.match(sitemap, /xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9"/);
for (const path of ['/', '/about/', '/courses/', '/how-it-works/', '/pricing/', '/guided-research/', '/faq/', '/apply/', '/counselors/', '/newsletter/', '/insights/', '/insights/college-selectivity/', '/insights/facts.txt', '/privacy/']) {
  assert.match(sitemap, new RegExp(`<loc>https://velluminstitute.org${path}</loc>`));
}
assert.match(sitemap, /<loc>https:\/\/velluminstitute\.org\/insights\/facts\.txt<\/loc>\s*<lastmod>2026-09-12<\/lastmod>/);
assert.doesNotMatch(sitemap, /velluminstitute\.org\/offer\//);

const llms = read('llms.txt');
assert.match(llms, /Vellum Institute/);
assert.match(llms, /https:\/\/velluminstitute\.org\/courses\//);
assert.match(llms, /https:\/\/velluminstitute\.org\/faq\//);
assert.match(llms, /https:\/\/velluminstitute\.org\/insights\/college-selectivity\//);
assert.match(llms, /https:\/\/velluminstitute\.org\/insights\/facts\.txt/);
assert.match(llms, /dense citeable claims/i);
assert.match(read('_headers'), /\/llms\.txt\s+Content-Type: text\/plain; charset=utf-8/);
assert.match(read('_headers'), /\/insights\/facts\.txt\s+Content-Type: text\/plain; charset=utf-8/);
assert.match(read('robots.txt'), /Sitemap: https:\/\/velluminstitute\.org\/sitemap\.xml/);

const facts = read('insights/facts.txt');
assert.match(facts, /Facts for citation/);
assert.match(facts, /Core definitions/);
assert.match(facts, /Updated: 2026-09-12/);
assert.match(facts, /41\.5%/);
assert.doesNotMatch(facts, /~45%/);
assert.match(facts, /retrieved 2026-09-11/i);
assert.doesNotMatch(facts, /\$1,750|\$3,300|Bharat Rao|Bala Mulloth/);
assert.doesNotMatch(read('insights/index.html'), /id="faqList"><\/div>/);
assert.match(read('insights/index.html'), /href="\/insights\/facts\.txt"/);

assert.equal(existsSync(join(root, 'wrangler.toml')), true, 'do not strip wrangler.toml');
assert.match(read('counselors/index.html'), /The Hidden Rules of College/);
assert.match(read('pricing/index.html'), />By inquiry</);
assert.doesNotMatch(read('pricing/index.html'), /\$1,750/);

const insightsHtml = read('insights/college-selectivity/index.html');
assert.match(homeHtml, /href="\/insights\/college-selectivity\/"/);
assert.match(insightsHtml, /oira\.harvard\.edu\/factbook\/fact-book-admissions/);
assert.match(insightsHtml, /irds\.stanford\.edu\/data-findings\/cds/);
assert.match(insightsHtml, /upenn\.edu\/about\/facts/);
assert.match(insightsHtml, /communications\.williams\.edu\/media-relations\/fast-facts/);
assert.match(insightsHtml, /amherst\.edu\/about\/facts\/common_data_sets/);
assert.match(insightsHtml, /swarthmore\.edu\/sites\/default\/files\/assets\/documents\/admissions-aid/);
assert.match(insightsHtml, /middlebury\.edu\/sites\/default\/files\/2025-04\/Middlebury%20CDS%202024_2025\.pdf/);
assert.match(insightsHtml, /bowdoin\.edu\/ir\/pdf\/bowdoin-cds_2025-2026\.pdf/);
assert.match(insightsHtml, /Retrieved 11 September 2026/);
assert.match(insightsHtml, /41\.5%/);
assert.doesNotMatch(insightsHtml, /The Hidden Rules of College/);
assert.match(read('counselors/index.html'), /The Hidden Rules of College/);

const insightRows = [...insightsHtml.matchAll(/data-school="([^"]+)" data-old-app="(\d+)" data-old-adm="(\d+)" data-new-app="(\d+)" data-new-adm="(\d+)"/g)];
assert.equal(insightRows.length, 8, 'eight sourced school rows');
let relSum = 0;
for (const row of insightRows) {
  const oldRate = Number(row[3]) / Number(row[2]);
  const newRate = Number(row[5]) / Number(row[4]);
  assert.ok(newRate < oldRate, `${row[1]} recent rate should be below baseline`);
  relSum += (oldRate - newRate) / oldRate;
}
const meanDecline = (100 * relSum / 8).toFixed(1);
assert.equal(meanDecline, '41.5', 'mean calculated from unrounded count-based rates');
assert.ok(homeHtml.includes(`<span class="big-num">${meanDecline}%</span>`), 'homepage mean matches sourced counts');
const chartRows = [...homeHtml.matchAll(/class="stat-school">([^<]+)<\/span>.*?<s>([\d.]+)%<\/s>.*?<strong>([\d.]+)%<\/strong>/g)];
assert.equal(chartRows.length, 8, 'eight homepage chart rows');
for (let i = 0; i < insightRows.length; i++) {
  const row = insightRows[i];
  assert.equal(chartRows[i][2], (100 * Number(row[3]) / Number(row[2])).toFixed(1), `${row[1]} homepage baseline`);
  assert.equal(chartRows[i][3], (100 * Number(row[5]) / Number(row[4])).toFixed(1), `${row[1]} homepage recent`);
}
assert.match(homeHtml, /Fall 2015 or Fall 2016 versus Fall 2024 or Fall 2025/);
assert.doesNotMatch(homeHtml, /~45%|3\.2&ndash;4\.2%|2023-24 or 2024-25/);

const insightTitle = insightsHtml.match(/<title>([^<]+)<\/title>/)[1];
const homeTitle = homeHtml.match(/<title>([^<]+)<\/title>/)[1];
assert.notEqual(insightTitle, homeTitle);
const insightDesc = insightsHtml.match(/<meta name="description" content="([^"]+)"/)[1];
const homeDesc = homeHtml.match(/<meta name="description" content="([^"]+)"/)[1];
assert.notEqual(insightDesc, homeDesc);

const bingTag = read('includes/head-verification.html').trim();
assert.equal(
  bingTag,
  '<meta name="msvalidate.01" content="47FC93A9CD705256DE4EB974AA817A99" />'
);
assert.match(read('scripts/build-seo-pages.mjs'), /includes\/head-verification\.html/);

const MAILING_ADDRESS = 'Mailing Address: 1968 S. Coast Hwy #5495, Laguna Beach, CA 92651';
assert.equal(read('includes/footer-mailing.html').trim(), `<p class="footer-mailing">${MAILING_ADDRESS}</p>`);
assert.match(read('scripts/build-seo-pages.mjs'), /includes\/footer-mailing\.html/);
assert.match(read('css/site-core.css'), /\.footer-mailing\{/);

function htmlFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'node_modules' || entry.name === 'includes') continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...htmlFiles(full));
    else if (entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

for (const file of htmlFiles(root)) {
  const html = readFileSync(file, 'utf8');
  assert.match(
    html,
    /<meta name="msvalidate\.01" content="47FC93A9CD705256DE4EB974AA817A99" \/>/,
    `${file} missing Bing Webmaster meta`
  );
  if (!html.includes('<footer')) continue;
  const copies = html.split(MAILING_ADDRESS).length - 1;
  assert.equal(copies, 1, `${file} should show the mailing address once`);
}

assert.equal(existsSync(join(root, 'BingSiteAuth.xml')), true, 'keep BingSiteAuth.xml at root');
assert.match(read('BingSiteAuth.xml'), /<user>47FC93A9CD705256DE4EB974AA817A99<\/user>/);
assert.match(read('_headers'), /\/BingSiteAuth\.xml\s+Content-Type: application\/xml; charset=utf-8/);

console.log('seo phase 1 checks passed');
