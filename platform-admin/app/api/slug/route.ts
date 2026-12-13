import { route } from '@/lib/api';
import { checkSlug } from '@/lib/data';

export const dynamic = 'force-dynamic';

/** The live "is this address free?" check in the Add restaurant form. */
export const GET = route(null, async ({ req }) => {
  const slug = new URL(req.url).searchParams.get('slug') ?? '';
  return Response.json({ data: await checkSlug(slug.slice(0, 80)) });
});
