/**
 * Cloudinary direct (signed) upload.
 *
 * The browser uploads straight to Cloudinary; the file never passes through
 * this app's serverless functions. That keeps uploads off the request-size
 * limit and off the function time budget, and it works on the free tier.
 *
 * There is no fallback. A pasted-URL field used to be the alternative and was
 * taken out on purpose - it invited hotlinks to images that break when
 * somebody else's server changes - so without these three variables the image
 * fields say so and stay disabled. Everything else works regardless: the menu,
 * ordering, offers and the website templates all render without a photograph.
 */
import { createHash } from 'node:crypto';

export type UploadTicket = {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  signature: string;
  uploadUrl: string;
};

export const cloudinaryConfigured = () =>
  !!(
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
  );

export function signUpload(folder: string): UploadTicket | null {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) return null;

  const timestamp = Math.floor(Date.now() / 1000);

  // Cloudinary signs the alphabetically sorted, &-joined parameter list.
  const toSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
  const signature = createHash('sha1').update(toSign).digest('hex');

  return {
    cloudName,
    apiKey,
    timestamp,
    folder,
    signature,
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
  };
}
