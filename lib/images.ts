/**
 * Ask Cloudinary for a picture the size it will actually be shown at.
 *
 * Uploads are signed with nothing but a folder and a timestamp, so whatever
 * the owner picked is what Cloudinary stores and what every guest downloads:
 * a dish photographed on a phone is commonly four thousand pixels wide and
 * several megabytes, delivered as-is to a 360px screen on mobile data, thirty
 * times over on a full menu. Nothing was wrong with the upload - the delivery
 * URL simply never asked for anything smaller.
 *
 * Cloudinary resizes and re-encodes on the way out when the URL says so, and
 * caches the result, so this costs one transformation per size and then
 * nothing. Transforming on delivery rather than on upload also means the
 * original is kept, and a later change of mind about sizes needs no re-upload.
 *
 *   f_auto   WebP or AVIF where the browser takes it, the original otherwise
 *   q_auto   quality chosen per image rather than a fixed number
 *   c_limit  shrink to fit the width, never enlarge a small picture
 */

/** Only this host has a transformation slot; anything else is returned as-is. */
const CLOUDINARY = 'https://res.cloudinary.com/';
const SLOT = '/image/upload/';

/**
 * Does this path segment already carry a transformation?
 *
 * The segment straight after `upload/` is normally the version (`v1733...`)
 * or the start of the folder. A transformation is a comma-joined list of
 * `key_value` pairs, so either marker is enough to tell us to leave well
 * alone and not stack a second one on top.
 */
const alreadyTransformed = (segment: string): boolean =>
  segment.includes(',') || /^[a-z]{1,2}_[^/]+$/.test(segment);

export function cdnImage(url: string, width: number): string;
export function cdnImage(url: string | null, width: number): string | null;
export function cdnImage(url: string | null, width: number): string | null {
  if (!url || !url.startsWith(CLOUDINARY)) return url;

  const at = url.indexOf(SLOT);
  if (at === -1) return url;

  const after = at + SLOT.length;
  const rest = url.slice(after);
  if (alreadyTransformed(rest.split('/')[0] ?? '')) return url;

  return `${url.slice(0, after)}f_auto,q_auto,c_limit,w_${width}/${rest}`;
}

/**
 * The widths used around the app, named so the call sites read as intentions
 * rather than numbers. Each is roughly twice its CSS size, which covers the
 * 2x screens nearly every guest is holding.
 */
export const IMG = {
  /** A 40px logo in the header. */
  logo: 128,
  /** The ~110px thumbnail on a menu card. */
  thumb: 320,
  /** A 56px row thumbnail in the dashboard. */
  row: 160,
  /** A preview beside an upload field. */
  preview: 400,
  /** A tile in a website's photo grid: a few hundred pixels, never a hero. */
  gallery: 640,
  /** Supporting photographs in the story section. */
  story: 960,
  /** Anything that spans the width of a phone: item sheet, offer banner. */
  full: 800,
  /** Cover photographs and website heroes on a laptop. */
  hero: 1200,
} as const;
