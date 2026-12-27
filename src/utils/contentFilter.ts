/**
 * Client-side adult / 18+ content filter and SafeSearch helper.
 *
 * Honest limitation: URL/keyword blocking and SafeSearch reduce exposure to
 * explicit websites and search queries, but cannot guarantee 100% blocking of
 * every image, video, or user-generated post inside third-party platforms.
 */

const BLOCKED_HOST_KEYWORDS = [
  'pornhub',
  'xvideos',
  'xnxx',
  'xhamster',
  'redtube',
  'youporn',
  'tube8',
  'spankbang',
  'chaturbate',
  'stripchat',
  'cam4',
  'bongacams',
  'camsoda',
  'onlyfans',
  'brazzers',
  'bangbros',
  'naughtyamerica',
  'realitykings',
  'eporner',
  'hqporner',
  'tnaflix',
  'motherless',
  'rule34',
  'nhentai',
  'hanime',
  'hentaihaven',
  'e-hentai',
  'exhentai',
  'erome',
  'fapello',
  'coomer',
  'redgifs',
  'pornmd',
  'gotporn',
  'drtuber',
  'txxx',
  'hclips',
  'upornia',
  'beeg',
  'daftsex',
  'sxyprn',
  'xfree',
  'sexvid',
  'porntrex',
  'pornone',
  'pornhat',
  'xxxvideos',
  'adulttime',
  'manyvids',
  'fansly',
  'clips4sale',
  'livejasmin',
  'myfreecams',
  'flirt4free',
  'streamate',
];

const BLOCKED_EXACT_HOSTS = new Set([
  'porn.com',
  'sex.com',
  'xxx.com',
  'x.com.xxx',
  'nsfw.com',
  '18plus.com',
  'javhd.com',
  'jable.tv',
  'missav.com',
  'missav.ws',
  'supjav.com',
  'javguru.com',
  'jav.guru',
]);

const EXPLICIT_TERM_REGEX =
  /\b(porn|porno|pornography|xxx|hentai|nsfw|nudes|naked\s+girls|naked\s+women|explicit\s+video|adult\s+video|adult\s+videos|18\+\s*video|18\+\s*videos|sex\s+video|sex\s+videos|sex\s+tape|hardcore\s+sex|blowjob|handjob|camgirl|webcam\s+sex|escort\s+service|strip\s*club|boobs|pussy|dick\s+pic|erotic\s+video|jav\s+uncensored|onlyfans\s+leak)\b/i;

export function isAdultHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^www\./, '').trim();
  if (!host) return false;
  if (BLOCKED_EXACT_HOSTS.has(host)) return true;

  for (const exact of BLOCKED_EXACT_HOSTS) {
    if (host.endsWith(`.${exact}`)) return true;
  }

  return BLOCKED_HOST_KEYWORDS.some((keyword) => host.includes(keyword));
}

export function isAdultText(raw: string): boolean {
  if (!raw.trim()) return false;
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw.replace(/\+/g, ' '));
  } catch {
    decoded = raw;
  }
  return EXPLICIT_TERM_REGEX.test(decoded);
}

export function isAdultUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (isAdultHost(parsed.hostname)) return true;
    const queryAndPath = `${parsed.pathname} ${parsed.search}`;
    if (isAdultText(queryAndPath)) return true;
    return false;
  } catch {
    return isAdultText(rawUrl);
  }
}

export function enforceSafeSearch(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'duckduckgo.com' || host.endsWith('.duckduckgo.com')) {
      parsed.searchParams.set('kp', '1');
      return parsed.toString();
    }
    if (host === 'google.com' || host.startsWith('google.') || host.endsWith('.google.com')) {
      parsed.searchParams.set('safe', 'active');
      return parsed.toString();
    }
    if (host === 'bing.com' || host.endsWith('.bing.com')) {
      parsed.searchParams.set('adlt', 'strict');
      return parsed.toString();
    }
    return rawUrl;
  } catch {
    return rawUrl;
  }
}

export function resolveSafeDestination(
  rawInput: string,
  adultFilterEnabled: boolean
): {url: string; label: string; blocked: boolean; reason?: string} {
  const input = rawInput.trim();
  const lower = input.toLowerCase();

  let targetUrl = '';
  let label = input;

  if (lower.startsWith('https://')) {
    targetUrl = input;
  } else if (lower.startsWith('http://')) {
    targetUrl = `https://${input.slice(7)}`;
    label = targetUrl;
  } else {
    const looksLikeDomain =
      !input.includes(' ') &&
      input.includes('.') &&
      !input.startsWith('.') &&
      !input.endsWith('.');
    if (looksLikeDomain) {
      targetUrl = `https://${input}`;
    } else {
      const safeParam = adultFilterEnabled ? '&kp=1' : '';
      targetUrl = `https://duckduckgo.com/?q=${encodeURIComponent(input)}${safeParam}`;
      label = `Search: ${input}`;
    }
  }

  if (adultFilterEnabled) {
    if (isAdultText(input) || isAdultUrl(targetUrl)) {
      return {
        url: '',
        label,
        blocked: true,
        reason: 'Blocked by 18+ / Adult Content Filter.',
      };
    }
    targetUrl = enforceSafeSearch(targetUrl);
  }

  return {url: targetUrl, label, blocked: false};
}
