// Only the four owner-approved state guides and their directory are public. Other report previews remain denied.
const publicReports = new Set([
  '/reports',
  '/reports/california-university-admissions-guide',
  '/reports/texas-university-admissions-guide',
  '/reports/new-york-university-admissions-guide',
  '/reports/florida-university-admissions-guide',
]);
export async function onRequest(context) {
  const path = new URL(context.request.url).pathname.replace(/\/index\.html$/, '/').replace(/\/+$/, '');
  if (publicReports.has(path)) return context.next();
  return new Response('Not found', {status: 404, headers: {'Content-Type':'text/plain; charset=utf-8', 'X-Robots-Tag':'noindex, nofollow'}});
}
