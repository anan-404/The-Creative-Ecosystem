import { Resolver } from 'node:dns/promises';
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { BlockList, isIPv4 } from 'node:net';

const maxHtmlBytes = 192 * 1024;
const blocked = new BlockList();
for (const [network, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8],
  ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24],
  ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24],
  ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) blocked.addSubnet(network, prefix);

function webAddress(value: string, base?: URL) {
  const url = new URL(value, base);
  if (!['http:', 'https:'].includes(url.protocol) || url.port || url.username || url.password
    || !url.hostname.replace(/\.$/, '').includes('.') || url.hostname.endsWith('.localhost')) {
    throw Error('Unsupported preview address');
  }
  return url;
}

async function publicAddress(url: URL, signal: AbortSignal) {
  signal.throwIfAborted();
  if (isIPv4(url.hostname)) {
    if (blocked.check(url.hostname)) throw Error('Private preview address');
    return url.hostname;
  }
  const resolver = new Resolver({ timeout: 1200, tries: 1 });
  const cancel = () => resolver.cancel();
  signal.addEventListener('abort', cancel, { once: true });
  try {
    const addresses = await resolver.resolve4(url.hostname);
    if (!addresses.length || addresses.some(address => blocked.check(address))) throw Error('Private preview address');
    return addresses[0];
  } finally { signal.removeEventListener('abort', cancel); }
}

async function readPage(url: URL, signal: AbortSignal): Promise<{ html?: string; location?: string }> {
  const address = await publicAddress(url, signal);
  const request = url.protocol === 'https:' ? httpsRequest : httpRequest;
  return new Promise((resolve, reject) => {
    // Connect to the validated address. Preserve the original host for HTTP and TLS.
    const outgoing = request({
      hostname: address, servername: isIPv4(url.hostname) ? undefined : url.hostname,
      port: url.protocol === 'https:' ? 443 : 80, path: url.pathname + url.search,
      headers: { Host: url.host, Accept: 'text/html', 'User-Agent': 'Creative Ecosystem Link Preview' },
      agent: false, signal,
    }, incoming => {
      const status = incoming.statusCode || 0;
      if (status >= 300 && status < 400 && incoming.headers.location) {
        resolve({ location: incoming.headers.location });
        incoming.destroy();
        return;
      }
      if (status !== 200 || !incoming.headers['content-type']?.toLowerCase().startsWith('text/html')) {
        resolve({});
        incoming.destroy();
        return;
      }
      const chunks: Buffer[] = [];
      let size = 0;
      let prefix = '';
      incoming.on('data', (chunk: Buffer) => {
        const part = chunk.subarray(0, maxHtmlBytes - size);
        chunks.push(part);
        size += part.length;
        const text = prefix + part.toString('latin1').toLowerCase();
        if (size >= maxHtmlBytes || text.includes('</head>')) {
          resolve({ html: Buffer.concat(chunks, size).toString('utf8') });
          incoming.destroy();
        }
        prefix = text.slice(-7);
      });
      incoming.on('end', () => resolve({ html: Buffer.concat(chunks, size).toString('utf8') }));
      incoming.on('error', reject);
    });
    outgoing.on('error', reject);
    outgoing.end();
  });
}

function clean(value: string) {
  const entities: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };
  return value.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (match, key: string) => {
    if (key[0] !== '#') return entities[key.toLowerCase()] ?? match;
    const hex = key[1].toLowerCase() === 'x';
    const number = Number.parseInt(key.slice(hex ? 2 : 1), hex ? 16 : 10);
    return number <= 0x10ffff ? String.fromCodePoint(number) : match;
  }).trim();
}

function metadata(html: string) {
  const head = (html.split(/<\/head\s*>/i)[0]).replace(/<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '');
  const tags = new Map<string, string>();
  for (const [tag] of head.matchAll(/<meta\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)) {
    const values = new Map(Array.from(tag.matchAll(/([^\s=<>]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g),
      ([, key, double, single, bare]) => [key.toLowerCase(), double ?? single ?? bare]));
    const name = (values.get('property') || values.get('name'))?.toLowerCase();
    const content = values.get('content');
    if (name && content && !tags.has(name)) tags.set(name, clean(content));
  }
  const title = tags.get('og:title') || tags.get('twitter:title') || clean(head.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '');
  return { title: title.replace(/\s+/g, ' ').slice(0, 180), cover: tags.get('og:image:secure_url') || tags.get('og:image') || tags.get('twitter:image') };
}

export async function GET(request: Request) {
  const input = new URL(request.url).searchParams.get('url');
  if (!input || input.length > 2048) return Response.json({});
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(3500)]);
  try {
    let url = webAddress(input);
    for (let redirects = 0; redirects <= 3; redirects++) {
      const { html, location } = await readPage(url, signal);
      if (location) { url = webAddress(location, url); continue; }
      if (!html) break;
      const { title, cover } = metadata(html);
      let image: string | undefined;
      if (cover && cover.length <= 2048) {
        try {
          const target = webAddress(cover, url);
          if (target.protocol === 'https:') {
            await publicAddress(target, signal);
            image = target.href;
          }
        } catch { /* Keep the title when the cover is unavailable. */ }
      }
      return Response.json({ title, image });
    }
  } catch { /* The composer falls back to the source domain. */ }
  return Response.json({});
}
