/**
 * URL checks for the handful of places an owner can type one.
 *
 * Every one of these is really a Content-Security-Policy question. The browser
 * will refuse an image from a host that is not in `img-src` and an iframe from
 * one not in `frame-src`, and it will do it silently - the owner sees a blank
 * box and blames us. So the same rules are enforced here, where they can be
 * explained in a sentence, and the CSP stays as the thing that makes it true
 * rather than the thing that reports it.
 *
 * Keep the host lists in step with the CSP in next.config.ts.
 */

/** Hosts `img-src` allows. */
const IMAGE_HOSTS = ['res.cloudinary.com', 'images.unsplash.com'];

/** Hosts `frame-src` allows. */
const FRAME_HOSTS = ['www.google.com', 'maps.google.com'];

const parse = (raw: string): URL | null => {
  try {
    return new URL(raw);
  } catch {
    return null;
  }
};

/**
 * A link the owner wants people to follow: their own website, a booking page.
 *
 * Returns the URL to store, or a message. A bare `example.com` is accepted and
 * given a scheme, because that is what people type; anything with a scheme we
 * did not ask for is refused outright, which is what keeps `javascript:` out
 * of an href.
 */
export function normalizeLink(
  raw: string,
): { url: string } | { problem: string } {
  const value = raw.trim();
  if (!value) return { problem: 'Enter a web address.' };
  if (value.length > 500) return { problem: 'That address is too long.' };

  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(value);
  if (hasScheme && !/^https?:\/\//i.test(value)) {
    return { problem: 'Use an http:// or https:// address.' };
  }

  const url = parse(hasScheme ? value : `https://${value}`);
  if (!url || !/^https?:$/.test(url.protocol) || !url.hostname.includes('.') || url.username || url.password) {
    return { problem: 'That does not look like a web address.' };
  }
  return { url: url.toString() };
}

/** An uploaded image. Empty is fine - it means "no picture". */
export function imageUrlProblem(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  const url = parse(value);
  if (!url || url.protocol !== 'https:') {
    return 'Upload the image rather than pasting a link.';
  }
  if (!IMAGE_HOSTS.includes(url.hostname)) {
    return 'Images have to be uploaded here - a link to another site will not load.';
  }
  return null;
}

/**
 * A Google Maps embed.
 *
 * Narrow on purpose: this value lands in an iframe `src`, and the only host
 * the page's CSP will frame is Google's. Anything else would render an empty
 * box, so it is refused with an explanation instead.
 */
export function mapEmbedProblem(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  const url = parse(value);
  if (!url || url.protocol !== 'https:' || url.username || url.password || !FRAME_HOSTS.includes(url.hostname)) {
    return 'Paste the embed address Google Maps gives you under Share → Embed a map.';
  }
  if (!/^\/maps\/embed(?:\/v1\/(?:place|view|directions|streetview|search))?\/?$/.test(url.pathname) &&
      !(url.pathname === '/maps' && url.searchParams.get('output') === 'embed')) {
    return 'That is a Google address, but not a map. Use Share → Embed a map.';
  }
  return null;
}
