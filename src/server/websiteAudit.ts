import net from 'node:net';

function isPrivateOrBlockedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase().trim();
  if (!lower) return true;
  if (
    lower === 'localhost' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower === 'metadata.google.internal'
  ) {
    return true;
  }

  const ipVersion = net.isIP(lower);
  if (ipVersion === 4) {
    const parts = lower.split('.').map(Number);
    const [a, b] = parts;
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  if (ipVersion === 6) {
    if (
      lower === '::1' ||
      lower.startsWith('fc') ||
      lower.startsWith('fd') ||
      lower.startsWith('fe80') ||
      lower.startsWith('::ffff:')
    ) {
      return true;
    }
  }
  return false;
}

async function fetchPublicHttpSafe(initialUrl: URL): Promise<globalThis.Response> {
  let current = initialUrl;
  for (let hop = 0; hop < 4; hop += 1) {
    if (current.protocol !== 'http:' && current.protocol !== 'https:') {
      throw new Error('Seuls les protocoles http et https sont autorisés.');
    }
    if (isPrivateOrBlockedHostname(current.hostname)) {
      throw new Error('Adresse interne ou non publique bloquée.');
    }
    const resp = await fetch(current.toString(), {
      method: 'GET',
      redirect: 'manual',
      headers: {
        'User-Agent': '3ADev-DigitalDiagnostic/1.0 (+https://3adev-innovation.com)',
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: AbortSignal.timeout(8000),
    });
    if (resp.status >= 300 && resp.status < 400) {
      const loc = resp.headers.get('location');
      if (!loc) return resp;
      current = new URL(loc, current);
      continue;
    }
    return resp;
  }
  throw new Error('Trop de redirections lors du diagnostic.');
}

export async function runNonIntrusiveWebsiteAudit(rawUrl: string): Promise<{
  url: string;
  reachable: boolean;
  https: boolean;
  httpStatus: number;
  responseTimeMs: number;
  title: string;
  hasMetaDescription: boolean;
  hasViewportMeta: boolean;
  hasContactForm: boolean;
  hasEcommerceSignals: boolean;
  hasBookingSignals: boolean;
  error?: string;
}> {
  let parsed: URL;
  try {
    const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(rawUrl.trim());
    const normalized = hasScheme ? rawUrl.trim() : `https://${rawUrl.trim()}`;
    parsed = new URL(normalized);
  } catch {
    throw new Error('URL invalide pour le diagnostic numérique.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Seuls les protocoles http et https sont autorisés.');
  }
  if (isPrivateOrBlockedHostname(parsed.hostname)) {
    throw new Error('Adresse interne ou non publique bloquée.');
  }

  const start = Date.now();
  try {
    const resp = await fetchPublicHttpSafe(parsed);

    const elapsed = Date.now() - start;
    const finalHttps = (resp.url || parsed.toString()).startsWith('https://') || parsed.protocol === 'https:';
    const html = (await resp.text()).slice(0, 200000);
    const lower = html.toLowerCase();

    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim().slice(0, 300) : '';

    const hasMetaDescription = /<meta[^>]+name=["']description["'][^>]*>/i.test(html);
    const hasViewportMeta = /<meta[^>]+name=["']viewport["'][^>]*>/i.test(html);
    const hasContactForm =
      /<form[\s>]/i.test(html) &&
      (lower.includes('contact') || lower.includes('email') || lower.includes('message') || lower.includes('devis'));
    const hasEcommerceSignals =
      lower.includes('add to cart') ||
      lower.includes('ajouter au panier') ||
      lower.includes('woocommerce') ||
      lower.includes('shopify') ||
      lower.includes('checkout') ||
      lower.includes('panier');
    const hasBookingSignals =
      lower.includes('calendly') ||
      lower.includes('doctolib') ||
      lower.includes('prendre rendez-vous') ||
      lower.includes('réserver en ligne') ||
      lower.includes('book appointment') ||
      lower.includes('booking');

    return {
      url: resp.url || parsed.toString(),
      reachable: resp.ok,
      https: finalHttps,
      httpStatus: resp.status,
      responseTimeMs: elapsed,
      title,
      hasMetaDescription,
      hasViewportMeta,
      hasContactForm,
      hasEcommerceSignals,
      hasBookingSignals,
    };
  } catch (err) {
    return {
      url: parsed.toString(),
      reachable: false,
      https: parsed.protocol === 'https:',
      httpStatus: 0,
      responseTimeMs: Date.now() - start,
      title: '',
      hasMetaDescription: false,
      hasViewportMeta: false,
      hasContactForm: false,
      hasEcommerceSignals: false,
      hasBookingSignals: false,
      error: err instanceof Error ? err.message : 'Site inaccessible',
    };
  }
}
