#!/usr/bin/env node
/**
 * Checks a deployed site's redirects and Markdown negotiation, hop by hop.
 *
 *   node apps/web/scripts/check-live-routes.mjs                  # production
 *   node apps/web/scripts/check-live-routes.mjs --origin https://deploy-preview-74--faris-aziz.netlify.app
 *   node apps/web/scripts/check-live-routes.mjs --before-cutover # skip faziz-dev.com (still on Vercel)
 *   node apps/web/scripts/check-live-routes.mjs --legacy-only    # just the faziz-dev.com / netlify.app chains
 *   node apps/web/scripts/check-live-routes.mjs --legacy-only --resolve 75.2.60.5   # old hosts against Netlify before DNS moves
 *
 * Every faziz-dev.com row also asserts that Netlify answered the first hop, so
 * a Vercel answer during DNS propagation fails instead of passing.
 *
 * --resolve pins faziz-dev.com and www.faziz-dev.com to that IP (curl --resolve,
 * certificate not checked), so the Netlify rules can be tested while DNS
 * still points at Vercel. Exits 1 when any check fails.
 */
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i === -1 ? undefined : args[i + 1] ?? '';
};
const ORIGIN = (flag('--origin') ?? 'https://farisaziz.com').replace(/\/$/, '');
const RESOLVE_IP = flag('--resolve');
const LEGACY_ONLY = args.includes('--legacy-only');
const BEFORE_CUTOVER = args.includes('--before-cutover');
const CANONICAL = 'https://farisaziz.com';
const LEGACY = ['https://faziz-dev.com', 'https://www.faziz-dev.com'];

/** One request, no redirects followed: status, location and selected headers. */
function hop(url, headers = {}) {
  const u = new URL(url);
  const extra = [];
  if (RESOLVE_IP && /(^|\.)faziz-dev\.com$/.test(u.hostname)) extra.push('--resolve', `${u.hostname}:443:${RESOLVE_IP}`, '-k');
  const out = execFileSync('curl', ['-sS', '-o', '/dev/null', '-D', '-', '--max-time', '20', ...extra, ...Object.entries(headers).flatMap(([k, v]) => ['-H', `${k}: ${v}`]), url], { encoding: 'utf8' });
  const lines = out.split(/\r?\n/);
  const status = Number(/^HTTP\/[\d.]+ (\d+)/.exec(lines[0])?.[1]);
  const get = (name) => lines.find((l) => l.toLowerCase().startsWith(`${name}:`))?.slice(name.length + 1).trim();
  return { status, location: get('location'), type: get('content-type'), vary: get('vary'), robots: get('x-robots-tag'), server: get('server'), cache: get('cache-status') };
}

/** Follow redirects by hand and return every hop. */
function chain(url, headers) {
  const hops = [];
  let current = url;
  for (let i = 0; i < 8; i++) {
    const h = hop(current, headers);
    hops.push({ url: current, ...h });
    if (h.status < 300 || h.status >= 400 || !h.location) break;
    current = new URL(h.location, current).toString();
  }
  return hops;
}

let failures = 0;
function reportRow(name, hops, expect) {
  const last = hops.at(-1);
  const redirects = hops.length - 1;
  const problems = [];
  if (expect.final && last.url !== expect.final) problems.push(`final ${last.url} ≠ ${expect.final}`);
  if (expect.status && last.status !== expect.status) problems.push(`status ${last.status} ≠ ${expect.status}`);
  if (expect.hops !== undefined && redirects > expect.hops) problems.push(`${redirects} redirects, want ≤ ${expect.hops}`);
  if (expect.permanent && hops.slice(0, -1).some((h) => h.status !== 301 && h.status !== 308)) problems.push('non-permanent redirect in chain');
  if (expect.firstServer && !new RegExp(expect.firstServer, 'i').test(hops[0].server ?? '')) problems.push(`first hop served by ${hops[0].server ?? 'unknown'}, want ${expect.firstServer}`);
  if (expect.markdown) {
    if (!/text\/markdown/.test(last.type ?? '')) problems.push(`content-type ${last.type}`);
    if (!/accept/i.test(last.vary ?? '')) problems.push(`vary ${last.vary}`);
    if (!/noindex/.test(last.robots ?? '')) problems.push(`x-robots-tag ${last.robots}`);
  }
  if (problems.length) failures++;
  const path = hops.map((h) => `${h.status} ${h.url}${h.server ? ` [${h.server}]` : ''}`).join('\n      → ');
  console.log(`${problems.length ? 'FAIL' : 'ok  '} ${name}\n      ${path}${problems.length ? `\n      ! ${problems.join('; ')}` : ''}`);
}

const HTML = { accept: 'text/html,application/xhtml+xml,*/*;q=0.8' };
const MD = { accept: 'text/markdown' };

if (!BEFORE_CUTOVER) console.log(`# Old hosts → ${CANONICAL}${RESOLVE_IP ? ` (pinned to ${RESOLVE_IP})` : ''}`);
for (const host of BEFORE_CUTOVER ? [] : LEGACY) {
  const report = (name, hops, expect) => reportRow(name, hops, { firstServer: 'netlify', ...expect });
  report(`${host}/`, chain(`${host}/`, HTML), { final: `${CANONICAL}/`, status: 200, hops: 1, permanent: true });
  report(`${host}/talks?ref=x (query kept, slash added)`, chain(`${host}/talks?ref=x`, HTML), { final: `${CANONICAL}/talks/?ref=x`, status: 200, hops: 1, permanent: true });
  report(`${host}/consulting (renamed)`, chain(`${host}/consulting`, HTML), { final: `${CANONICAL}/services/`, status: 200, hops: 1, permanent: true });
  report(`${host}/track-record/ (renamed)`, chain(`${host}/track-record/`, HTML), { final: `${CANONICAL}/impact/`, status: 200, hops: 1, permanent: true });
  report(`${host}/slides/caching-payloads-dark-arts/`, chain(`${host}/slides/caching-payloads-dark-arts/`, HTML), { final: `${CANONICAL}/slides/caching-payloads-dark-arts/`, status: 200, hops: 1, permanent: true });
  report(`${host}/connect (QR target)`, chain(`${host}/connect`, HTML), { final: `${CANONICAL}/connect/`, status: 200, hops: 1, permanent: true });
  report(`${host}/llms.txt`, chain(`${host}/llms.txt`, HTML), { final: `${CANONICAL}/llms.txt`, status: 200, hops: 1, permanent: true });
  report(`${host}/no-such-page-xyz (real 404)`, chain(`${host}/no-such-page-xyz`, HTML), { final: `${CANONICAL}/no-such-page-xyz`, status: 404, hops: 1, permanent: true });
  report(`${host}/talks/ Accept: text/markdown (redirect, not a copy)`, chain(`${host}/talks/`, MD), { final: `${CANONICAL}/talks/`, status: 200, hops: 1, permanent: true, markdown: true });
}
const report = reportRow;
// The production netlify.app host: static pages, the SSR home page and short-path
// route, and the Markdown edge function must all answer with the host redirect.
const netlifyApp = 'https://faris-aziz.netlify.app';
console.log(`\n# ${netlifyApp} → ${CANONICAL}`);
report(`${netlifyApp}/ (SSR)`, chain(`${netlifyApp}/`, HTML), { final: `${CANONICAL}/`, status: 200, hops: 1, permanent: true });
report(`${netlifyApp}/about/`, chain(`${netlifyApp}/about/`, HTML), { final: `${CANONICAL}/about/`, status: 200, hops: 1, permanent: true });
report(`${netlifyApp}/no-such-page-xyz (SSR short path)`, chain(`${netlifyApp}/no-such-page-xyz`, HTML), { final: `${CANONICAL}/no-such-page-xyz`, status: 404, hops: 1, permanent: true });
report(`${netlifyApp}/talks/ Accept: text/markdown`, chain(`${netlifyApp}/talks/`, MD), { final: `${CANONICAL}/talks/`, status: 200, hops: 1, permanent: true, markdown: true });
const preview = hop('https://main--faris-aziz.netlify.app/');
console.log(`${preview.status === 200 ? 'ok  ' : 'FAIL'} branch deploy main--faris-aziz.netlify.app is not redirected (${preview.status})`);
if (preview.status !== 200) failures++;

if (!LEGACY_ONLY) {
  console.log(`\n# ${ORIGIN}`);
  report('/consulting (renamed, one hop)', chain(`${ORIGIN}/consulting`, HTML), { final: `${ORIGIN}/services/`, status: 200, hops: 1, permanent: true });
  report('/talks (slash added)', chain(`${ORIGIN}/talks`, HTML), { final: `${ORIGIN}/talks/`, status: 200, hops: 1, permanent: true });
  for (const path of ['/', '/about/', '/talks/', '/blog/', '/speaking/', '/invite/', '/contact/', '/connect/', '/slides/caching-payloads-dark-arts/', '/sitemap-index.xml', '/robots.txt', '/llms.txt', '/about.md']) {
    report(`${path} HTML`, chain(`${ORIGIN}${path}`, HTML), { status: 200, hops: 0 });
  }
  const cold = `?cold=${Date.now()}`;
  for (const [label, path] of [['cold', `/talks/${cold}`], ['warm', '/talks/'], ['warm again', '/talks/']]) {
    report(`/talks/ Accept: text/markdown (${label})`, chain(`${ORIGIN}${path}`, MD), { status: 200, hops: 0, markdown: true });
  }
  report('/ Accept: text/markdown', chain(`${ORIGIN}/`, MD), { status: 200, hops: 0, markdown: true });
  report('/talks/ HTML after Markdown (cache not poisoned)', chain(`${ORIGIN}/talks/`, HTML), { status: 200, hops: 0 });
  const htmlType = hop(`${ORIGIN}/talks/`, HTML).type;
  if (!/text\/html/.test(htmlType ?? '')) { failures++; console.log(`FAIL /talks/ HTML content-type ${htmlType}`); }
  report('/no-such-page-xyz Accept: text/markdown (cold)', chain(`${ORIGIN}/no-such-page-xyz${cold}`, MD), { status: 404, hops: 0, markdown: true });
  report('/no-such-page-xyz Accept: text/markdown (warm)', chain(`${ORIGIN}/no-such-page-xyz`, MD), { status: 404, hops: 0, markdown: true });
  report('/no-such-page-xyz HTML', chain(`${ORIGIN}/no-such-page-xyz`, HTML), { status: 404, hops: 0 });
}

console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
process.exit(failures ? 1 : 0);
