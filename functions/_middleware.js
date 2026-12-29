// Preserve URL path/query on the official host without bypassing nested gates.
export async function onRequest(context) {
  const url = new URL(context.request.url);
  if (url.hostname !== 'www.velluminstitute.org') return context.next();
  url.protocol = 'https:';
  url.hostname = 'velluminstitute.org';
  url.port = '';
  const read = context.request.method === 'GET' || context.request.method === 'HEAD';
  return Response.redirect(url, read ? 301 : 308);
}
