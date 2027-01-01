import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const origin = 'https://velluminstitute.org';
const read = (path) => readFileSync(join(root, path), 'utf8');
const write = (path, text) => writeFileSync(join(root, path), text);

// Explicitly reviewed public routes only; the sitemap alone is insufficient:
// it currently lists the subscriber-gated October issue. Never enumerate
// arbitrary source files or export page bodies, API endpoints or private assets.
const sections = [
  ['Admissions resources', [
    ['/reports/', 'University admissions guides', 'Four free online samples and the forthcoming Fall 2028 guide collection.'],
    ['/reports/california-university-admissions-guide/', 'California sample', 'Compare UC campuses and selected private colleges, historical admissions by residency, testing and the UC timeline.'],
    ['/reports/texas-university-admissions-guide/', 'Texas sample', 'Automatic admission, major placement, public and private pathways, costs and transfer options.'],
    ['/reports/new-york-university-admissions-guide/', 'New York sample', 'SUNY, CUNY, honors programs, private institutions, financial aid and entry requirements.'],
    ['/reports/florida-university-admissions-guide/', 'Florida sample', 'University choices, testing, Bright Futures and Florida transfer pathways.'],
    ['/insights/college-selectivity/', 'Selective college acceptance rates', 'Eight institutions compared using separately dated historical admissions counts and primary sources.'],
    ['/insights/', 'Insights', 'Vellum Institute research and admissions analysis.'],
    ['/insights/facts.txt', 'Facts for citation', 'Dense citeable claims and source notes, dated September 12, 2026.'],
  ]],
  ['The Vellum Brief', [
    ['/newsletter/', 'The Vellum Brief archive', 'Admissions, learning and research briefs for students, parents and counselors; August through December 2026 editions are listed in the archive. Some content requires subscriber access.'],
    ['/newsletter/issue-01/', 'August 2026', 'Common App opening, direct admissions, FAFSA and testing policies.'],
    ['/newsletter/issue-02/', 'September 2026', 'Applicant responsibilities, QuestBridge, CSS Profile and California application timelines.'],
    ['/newsletter/issue-04/', 'November 2026', 'Early application trends, college-list planning and a student checklist.'],
    ['/newsletter/issue-05/', 'December 2026', 'Intellectual independence, learning with AI and a winter-break research plan.'],
  ]],
  ['Institute and seminars', [
    ['/', 'Vellum Institute', 'Public institute overview and current seminar interest.'],
    ['/about/', 'About Vellum', 'Educational approach and institute background.'],
    ['/courses/', 'Courses and seminars', 'Public catalog and each course’s faculty-status label. Faculty confirmation is distinct from confirmation that a cohort will run.'],
    ['/how-it-works/', 'How Vellum works', 'Application, cohort matching, live seminars and optional continuing mentorship.'],
    ['/guided-research/', 'Guided research and apprenticeship', 'Optional supervised continuation after a completed Vellum seminar.'],
    ['/pricing/', 'Seminar pricing', 'Public tuition is by inquiry.'],
    ['/faq/', 'Frequently asked questions', 'Application, seminar and cohort questions.'],
    ['/apply/', 'Express interest', 'Public inquiry information. No payment at the interest stage.'],
    ['/counselors/', 'Counselors and advisors', 'Public counselor information and instructions for requesting the handbook.'],
    ['/privacy/', 'Privacy notice', 'Public privacy information.'],
  ]],
];

const items = sections.flatMap(([, links]) => links);
const expectedPaths = new Set(items.map(([path]) => path));
const sitemapPaths = [...read('sitemap.xml').matchAll(/<loc>https:\/\/velluminstitute\.org([^<]*)<\/loc>/g)]
  .map((result) => result[1] || '/');

function localFile(path) {
  if (!/^\/[a-z0-9/.-]*$/.test(path) || path.includes('..')) throw new Error('Unexpected path: ' + path);
  return path.endsWith('/') ? path.slice(1) + 'index.html' : path.slice(1);
}

function isNoindex(html) {
  return /<meta\b[^>]*\bname\s*=\s*["'](?:robots|googlebot)["'][^>]*\bcontent\s*=\s*["'][^"']*(?:noindex|nofollow)/i.test(html)
    || /<meta\b[^>]*\bcontent\s*=\s*["'][^"']*(?:noindex|nofollow)[^>]*\bname\s*=\s*["'](?:robots|googlebot)["']/i.test(html);
}

function validatePublicPath(path) {
  if (!expectedPaths.has(path) || !sitemapPaths.includes(path)) throw new Error('Route not reviewed in current public sitemap: ' + path);
  const file = localFile(path);
  if (!existsSync(join(root, file))) throw new Error('Missing public file: ' + file);
  if (file.endsWith('.html')) {
    const html = read(file);
    if (isNoindex(html)) throw new Error('Noindex/nofollow route cannot be included: ' + path);
    if (!html.includes('<link rel="canonical" href="' + origin + path + '">')) {
      throw new Error('Canonical mismatch: ' + path);
    }
  }
  return file;
}

function headingLinks(groups, include, prefix = '##') {
  return groups.map(([heading, links]) => {
    const selected = links.filter(([path]) => include(path));
    return selected.length ? prefix + ' ' + heading + '\n\n' + selected.map(([path, title, description]) =>
      '- [' + title + '](' + origin + path + '): ' + description).join('\n') + '\n' : '';
  }).filter(Boolean).join('\n');
}

const intro = [
  '# Vellum Institute',
  '',
  '> Independent educational institute offering application-based live seminars for high school students, practical university admissions resources and The Vellum Brief.',
  '',
  'Use the canonical pages below for current information and cite their linked original sources for statistics and admissions policies. Preserve each source’s cohort, dates and scope.',
  '',
].join('\n');

const reportSummary = [
  '# University admissions guides',
  '',
  '> Vellum Institute’s public admissions guide directory, in a concise machine-readable edition.',
  '',
  'Canonical source: [University Admissions Guides](' + origin + '/reports/).',
  '',
  '## Available now',
  '',
  'Four free online samples help students, families and counselors explore university options, admission routes, costs, testing and timelines. Historical counts and published admissions-policy dates are identified in each source page. They are samples, not the forthcoming full digital guides.',
  '',
  ...sections[0][1].slice(1, 5).map(([path, name, desc]) => '- [' + name + '](' + origin + path + '): ' + desc),
  '',
  '## Coming soon: Fall 2028 admissions guides',
  '',
  'Designed for the high school class of 2028, applying in 2027–28 for Fall 2028 university entry. The public directory announces 19 guides: 15 state guides and four national or international guides.',
  '',
  '- State guides: Arizona, California, Florida, Georgia, Illinois, Indiana, Massachusetts, Michigan, New Jersey, New York, North Carolina, Ohio, Pennsylvania, Texas and Virginia.',
  '- National and international guides: Ivy League Admissions Guide; Beyond the Ivy League; International Students: U.S. Universities; International Students: Ivy League and Beyond.',
  '',
  'The announced digital editions include free updates through the Fall 2028 admissions cycle. International guides will be available in English and Chinese. The collection is forthcoming; check the canonical directory for release information.',
  '',
  'The public directory provides a release-notification form. The full forthcoming editions are not included here.',
  '',
].join('\n');

const compactPaths = new Set([
  '/reports/', '/reports/california-university-admissions-guide/', '/reports/texas-university-admissions-guide/',
  '/reports/new-york-university-admissions-guide/', '/reports/florida-university-admissions-guide/',
  '/insights/college-selectivity/', '/insights/facts.txt', '/newsletter/',
  '/newsletter/issue-01/', '/newsletter/issue-02/', '/newsletter/issue-04/', '/newsletter/issue-05/',
  '/', '/courses/', '/how-it-works/', '/pricing/', '/faq/', '/counselors/',
]);
const otherResources = [
  '## Machine-readable resources',
  '',
  '- [Admissions guide summary (Markdown)](' + origin + '/reports.md): Public sample descriptions and announced Fall 2028 collection.',
  '- [Extended public reference](' + origin + '/llms-full.txt): Additional public context and canonical page directory.',
  '- [Public sitemap](' + origin + '/sitemap.xml): Canonical site discovery; access restrictions on individual pages remain in effect.',
  '',
].join('\n');

const fullNotes = [
  '## Admissions guides',
  '',
  reportSummary.split('## Available now\n\n')[1].trimEnd(),
  '',
  '## Vellum Institute seminars',
  '',
  'Public seminars are application-based, eight weekly 90-minute live sessions with a maximum of fifteen students and a substantive original project. A course runs only when there is a professor in place and the published minimum of eight students is met. Public tuition is by inquiry. After a completed seminar, optional supervised guided research or apprenticeship can continue with the same professor. The inaugural cohort is planned for spring 2027; later cohorts depend on demand. See the current catalog, pricing and FAQ pages for published details.',
  '',
  '## Evidence and interpretation',
  '',
  'The selective-college acceptance-rate analysis labels its historical cohorts and source retrieval dates. It does not supply individual admission probabilities. State samples distinguish historical statistics and the published reference admissions cycle from future policies. Consult the original institutional sources linked in the relevant sample before applying a deadline or requirement to another cycle.',
  '',
  '## The Vellum Brief',
  '',
  'The archive lists issues from August through December 2026. The August and September issues address admissions changes; November covers list-building and early application trends; December emphasizes learning with AI, intellectual independence and research questions. Subscriber-access material is not reproduced or linked directly in this machine-readable edition.',
  '',
  '## Canonical public directory',
  '',
].join('\n');

export function buildMachineDiscovery() {
  for (const [path] of items) validatePublicPath(path);
  // Fail on public-directory drift rather than silently publish a newly listed
  // route. Existing gated October issue is intentionally excluded.
  for (const path of sitemapPaths) {
    if (path === '/newsletter/issue-03/') continue;
    if (!expectedPaths.has(path)) throw new Error('Review new sitemap route before machine export: ' + path);
  }

  write('llms.txt', intro + '\n' + headingLinks(sections, (path) => compactPaths.has(path)) + '\n' + otherResources);
  write('llms-full.txt', intro + '\n' + fullNotes + '\n' + headingLinks(sections, () => true, '###') +
    '\n## Additional reference\n\n- [Admissions guide summary (Markdown)](' + origin + '/reports.md)\n');
  write('reports.md', reportSummary);

  // Semantic discovery without changing visible content or gated routes.
  for (const [path] of items) {
    const file = localFile(path);
    if (!file.endsWith('.html')) continue;
    let html = read(file);
    const tag = '<link rel="describedby" href="/llms.txt">';
    if (!html.includes(tag)) {
      if (!html.includes('</head>')) throw new Error('Missing closing head tag: ' + file);
      html = html.replace('</head>', tag + '\n</head>');
    }
    if (path === '/reports/') {
      const alt = '<link rel="alternate" type="text/markdown" href="/reports.md">';
      if (!html.includes(alt)) html = html.replace('</head>', alt + '\n</head>');
    }
    if (html !== read(file)) write(file, html);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) buildMachineDiscovery();
