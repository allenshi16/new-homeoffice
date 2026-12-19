import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = path.join(rootDir, 'public');
const distDir = path.join(rootDir, 'dist');
const CANONICAL_ORIGIN = 'https://homeoffice-ai.com';

const EXPECTED_ROUTES = [
  '/',
  '/20-20-20-rule',
  '/color-temperature-chart',
  '/contact',
  '/cookies',
  '/privacy',
  '/terms',
  '/tools/break-timer',
  '/tools/eye-strain-calculator',
  '/tools/focus-timer',
  '/tools/noise-generator',
];

function parseRedirects(filePath) {
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  const rules = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const parts = line.split(/\s+/);
    assert.equal(parts.length, 3, `Expected 3 tokens in _redirects line: ${line}`);
    const [source, target, status] = parts;
    rules.push({ source, target, status });
  }
  return rules;
}

function routeToDistFile(route) {
  if (route === '/') return path.join(distDir, 'index.html');
  if (route.endsWith('.xml')) return path.join(distDir, route.slice(1));
  return path.join(distDir, `${route.slice(1)}.html`);
}

test('robots.txt points exclusively to canonical sitemap-index.xml', () => {
  const robots = fs.readFileSync(path.join(publicDir, 'robots.txt'), 'utf8');
  const sitemaps = robots
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => /^sitemap:/i.test(l));
  assert.deepEqual(sitemaps, [`Sitemap: ${CANONICAL_ORIGIN}/sitemap-index.xml`]);
});

test('_redirects rules are valid, loop-free, and cover legacy sitemap and color-temperature URLs', () => {
  const rules = parseRedirects(path.join(publicDir, '_redirects'));
  const sources = new Set();

  for (const { source, target, status } of rules) {
    assert.ok(source.startsWith('/'), `Source must be relative path (CF Pages _redirects has no hostname matching): ${source}`);
    assert.ok(target.startsWith('/'), `Target must be relative path: ${target}`);
    assert.equal(status, '301', `Expected 301 redirect for ${source}`);
    assert.notEqual(source, target, `Self-redirect detected: ${source}`);
    assert.ok(!sources.has(source), `Duplicate redirect source: ${source}`);
    sources.add(source);
  }

  for (const { source, target } of rules) {
    assert.ok(!sources.has(target), `Redirect chain/loop detected: ${source} -> ${target}`);
  }

  const bySource = new Map(rules.map((r) => [r.source, r]));
  assert.equal(bySource.get('/sitemap.xml')?.target, '/sitemap-index.xml');
  assert.equal(bySource.get('/tools/color-temperature')?.target, '/color-temperature-chart');
  assert.equal(bySource.get('/tools/color-temperature/')?.target, '/color-temperature-chart');
  assert.equal(bySource.get('/en/tools/break-timer')?.target, '/tools/break-timer');
  assert.equal(bySource.get('/tools')?.target, '/tools/break-timer');
  assert.equal(bySource.get('/en/tools/eye-strain-calculator')?.target, '/tools/eye-strain-calculator');
  assert.equal(bySource.get('/zh/tools/eye-strain-calculator')?.target, '/tools/eye-strain-calculator');
  assert.equal(bySource.get('/en/tools/eye-strain-calculator/')?.target, '/tools/eye-strain-calculator');
  assert.equal(bySource.get('/zh/tools/eye-strain-calculator/')?.target, '/tools/eye-strain-calculator');
  assert.equal(bySource.has('/tools/eye-strain-calculator'), false);
});

test('built dist sitemap, canonicals, OG URLs, redirect targets, and internal links are consistent', (t) => {
  if (!fs.existsSync(distDir)) {
    t.skip('dist/ not present; run pnpm build first');
    return;
  }

  const sitemapIndex = fs.readFileSync(path.join(distDir, 'sitemap-index.xml'), 'utf8');
  assert.ok(sitemapIndex.includes(`<loc>${CANONICAL_ORIGIN}/sitemap-0.xml</loc>`));

  const sitemap0 = fs.readFileSync(path.join(distDir, 'sitemap-0.xml'), 'utf8');
  const locs = [...sitemap0.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).sort();
  const expectedLocs = EXPECTED_ROUTES.map((r) => (r === '/' ? `${CANONICAL_ORIGIN}/` : `${CANONICAL_ORIGIN}${r}`)).sort();
  assert.deepEqual(locs, expectedLocs);

  const rules = parseRedirects(path.join(distDir, '_redirects'));
  for (const { source, target } of rules) {
    assert.ok(
      fs.existsSync(routeToDistFile(target)),
      `Redirect target ${target} (from ${source}) does not exist in dist/`,
    );
    assert.ok(
      !fs.existsSync(routeToDistFile(source)),
      `Redirect source ${source} conflicts with an existing static file in dist/`,
    );
  }

  const validRouteSet = new Set(EXPECTED_ROUTES);
  for (const route of EXPECTED_ROUTES) {
    const html = fs.readFileSync(routeToDistFile(route), 'utf8');
    const expectedUrl = route === '/' ? `${CANONICAL_ORIGIN}/` : `${CANONICAL_ORIGIN}${route}`;

    const canonicalMatch = html.match(/<link rel="canonical" href="([^"]+)">/);
    assert.ok(canonicalMatch, `Missing canonical tag on ${route}`);
    assert.equal(canonicalMatch[1], expectedUrl, `Canonical mismatch on ${route}`);

    const ogUrlMatch = html.match(/<meta property="og:url" content="([^"]+)">/);
    assert.ok(ogUrlMatch, `Missing og:url tag on ${route}`);
    assert.equal(ogUrlMatch[1], expectedUrl, `og:url mismatch on ${route}`);

    assert.equal(html.includes('www.homeoffice-ai.com'), false, `Unexpected www URL on ${route}`);
    assert.equal(html.includes('http://homeoffice-ai.com'), false, `Unexpected http:// URL on ${route}`);

    for (const [, href] of html.matchAll(/<a\b[^>]*\bhref="(\/[^"]*)"/g)) {
      const cleanPath = href.split('#')[0].split('?')[0];
      assert.ok(validRouteSet.has(cleanPath), `Internal link ${href} on ${route} is not a canonical live route`);
    }
  }

  const notFoundHtml = fs.readFileSync(path.join(distDir, '404.html'), 'utf8');
  assert.ok(notFoundHtml.includes('<meta name="robots" content="noindex, follow">'));
  assert.equal(locs.some((loc) => loc.endsWith('/404')), false);

  const calcHtml = fs.readFileSync(routeToDistFile('/tools/eye-strain-calculator'), 'utf8');
  assert.match(calcHtml, /<title>Screen Eye-Strain Risk Calculator &amp; 20-20-20 Break Planner \| HomeOffice Tools<\/title>/);
  assert.match(calcHtml, /<meta name="description" content="[^"]*not medical advice[^"]*">/i);
  assert.ok(calcHtml.includes('"@type":"WebApplication"'));
  assert.ok(calcHtml.includes('"@type":"FAQPage"'));
  assert.ok(calcHtml.includes('datetime="2026-12-04"'));
  assert.match(calcHtml, /not a medical diagnosis/i);
  assert.ok(calcHtml.includes('href="/tools/break-timer"'));
  assert.ok(calcHtml.includes('href="/20-20-20-rule"'));
  assert.ok(calcHtml.includes('href="/tools/noise-generator"'));

  const noiseHtml = fs.readFileSync(routeToDistFile('/tools/noise-generator'), 'utf8');
  assert.match(noiseHtml, /<title>Brown, Pink, White &amp; Green Noise Generator — Free Focus Audio \| HomeOffice Tools<\/title>/);
  assert.match(noiseHtml, /<meta name="description" content="[^"]*Web Audio API[^"]*">/);
  assert.ok(noiseHtml.includes('"@type":"WebApplication"'));
  assert.ok(noiseHtml.includes('"@type":"FAQPage"'));
  assert.ok(noiseHtml.includes('datetime="2026-12-14"'));
  assert.ok(noiseHtml.includes('-6 dB/octave'));
  assert.ok(noiseHtml.includes('-3 dB/octave'));
  assert.ok(noiseHtml.includes('0 dB/octave'));
  assert.ok(noiseHtml.includes('500 Hz'));
  assert.match(noiseHtml, /not a medical treatment/i);
  assert.ok(noiseHtml.includes('href="/tools/break-timer"'));
  assert.ok(noiseHtml.includes('href="/tools/eye-strain-calculator"'));
  assert.ok(noiseHtml.includes('href="/tools/focus-timer"'));

  const focusHtml = fs.readFileSync(routeToDistFile('/tools/focus-timer'), 'utf8');
  assert.match(focusHtml, /<title>Online Focus Timer — Pomodoro, Deep Work &amp; 20-20-20 Eye-Break Sync \| HomeOffice Tools<\/title>/);
  assert.match(focusHtml, /<meta name="description" content="[^"]*Pomodoro[^"]*CSV export[^"]*">/);
  assert.ok(focusHtml.includes('"@type":"WebApplication"'));
  assert.ok(focusHtml.includes('"@type":"FAQPage"'));
  assert.ok(focusHtml.includes('"@type":"BreadcrumbList"'));
  assert.ok(focusHtml.includes('datetime="2026-12-19"'));
  assert.ok(focusHtml.includes('25 / 5'));
  assert.ok(focusHtml.includes('50 / 10'));
  assert.ok(focusHtml.includes('52 / 17'));
  assert.ok(focusHtml.includes('90 / 20'));
  assert.ok(focusHtml.includes('href="/tools/noise-generator"'));
  assert.ok(focusHtml.includes('href="/tools/break-timer"'));
  assert.ok(focusHtml.includes('href="/tools/eye-strain-calculator"'));
});
