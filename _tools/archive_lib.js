// shared: request key normalisation
const VOLATILE = new Set(['date', 'sid', 'v', '_', 't', 'ts', 'timestamp', 'cb']);
function keyOf(method, url) {
  const u = new URL(url);
  const params = [...u.searchParams.entries()].filter(([k, v]) => !VOLATILE.has(k.toLowerCase()) && !(/^\d{6,}$/.test(k) && v === ''));
  params.sort((a, b) => (a[0] + a[1]).localeCompare(b[0] + b[1]));
  return `${method} ${u.host}${u.pathname}${params.length ? '?' + params.map(([k, v]) => `${k}=${v}`).join('&') : ''}`;
}
function looseKeyOf(method, url) { const u = new URL(url); return `${method} ${u.host}${u.pathname}`; }
module.exports = { keyOf, looseKeyOf };
