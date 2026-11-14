import { readFileSync, readdirSync } from 'node:fs';
import { ProxyAgent, fetch } from 'undici';

const HOST = 'homeoffice-ai.com';
const ENDPOINT = 'https://api.indexnow.org/indexnow';

const keyFile = readdirSync('public').find((f) => /^[0-9a-f]{32}\.txt$/.test(f));
if (!keyFile) {
  console.error('No IndexNow key file (public/<32-hex>.txt) found.');
  process.exit(1);
}
const key = keyFile.slice(0, -4);

function urlsFromSitemap() {
  const xml = readFileSync('dist/sitemap-0.xml', 'utf8');
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
}

const urls = process.argv.slice(2).length > 0 ? process.argv.slice(2) : urlsFromSitemap();
const foreign = urls.filter((u) => new URL(u).host !== HOST);
if (foreign.length > 0) {
  console.error(`Refusing to submit URLs outside ${HOST}: ${foreign.join(', ')}`);
  process.exit(1);
}

const proxy =
  process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy;

const res = await fetch(ENDPOINT, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({
    host: HOST,
    key,
    keyLocation: `https://${HOST}/${key}.txt`,
    urlList: urls,
  }),
  ...(proxy ? { dispatcher: new ProxyAgent(proxy) } : {}),
});

// IndexNow answers 200 (accepted) or 202 (accepted, key validation pending).
if (res.status === 200 || res.status === 202) {
  console.log(`IndexNow ${res.status}: submitted ${urls.length} URL(s) for ${HOST}.`);
} else {
  console.error(`IndexNow ${res.status}: ${await res.text()}`);
  process.exit(1);
}