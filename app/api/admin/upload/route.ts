import { fail, handler, ok } from '@/lib/api';
import { adminContext } from '@/lib/auth';
import { signUpload } from '@/lib/cloudinary';

export const dynamic = 'force-dynamic';

const FOLDERS = new Set(['menu', 'offers', 'branding']);

/** Hands the browser a short-lived ticket for a direct Cloudinary upload. */
export const POST = handler(async (req: Request) => {
  const ctx = await adminContext();
  if (!ctx.ok) return ctx.response;

  const folderParam = new URL(req.url).searchParams.get('folder') ?? 'menu';
  const folder = FOLDERS.has(folderParam) ? folderParam : 'menu';

  const ticket = signUpload(`restaurant/${folder}`);
  if (!ticket) {
    return fail(
      501,
      'not_configured',
      'Cloudinary is not configured. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET to .env, then restart the server.',
    );
  }

  return ok(ticket);
});
