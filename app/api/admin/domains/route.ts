import { badRequest, fail, handler, ok, parseBody } from '@/lib/api';
import { adminContext } from '@/lib/auth';
import { addDomain, listDomains } from '@/lib/data/domains';
import { siteUrls } from '@/lib/data/urls';
import {
  customDomainProblem,
  normalizeHost,
  platformDomain,
  platformHost,
  verificationRecord,
} from '@/lib/hostnames';
import { domainSchema } from '@/lib/validation';

export const dynamic = 'force-dynamic';

/** Both sites' current addresses, plus any custom domains and their state. */
export const GET = handler(async () => {
  const ctx = await adminContext({ ownerOnly: true });
  if (!ctx.ok) return ctx.response;

  const { restaurant } = ctx;
  const [rows, urls] = await Promise.all([
    listDomains(restaurant.id),
    siteUrls({ restaurantId: restaurant.id, slug: restaurant.slug }),
  ]);

  return ok({
    data: {
      slug: restaurant.slug,
      platformDomain: platformDomain() || null,
      provided: {
        menu: platformHost(restaurant.slug, 'menu'),
        admin: platformHost(restaurant.slug, 'admin'),
        site: platformHost(restaurant.slug, 'site'),
      },
      live: { menu: urls.menu, admin: urls.admin, site: urls.site },
      domains: rows.map((d) => ({
        id: d.id,
        hostname: d.hostname,
        surface: d.surface,
        verified: d.verified,
        isPrimary: d.isPrimary,
        record: verificationRecord(d.hostname, d.verificationToken),
      })),
    },
  });
});

export const POST = handler(async (req: Request) => {
  const ctx = await adminContext();
  if (!ctx.ok) return ctx.response;
  if (ctx.session.role !== 'owner') {
    return badRequest('Only an owner can connect a domain.');
  }

  const { data, response } = await parseBody(req, domainSchema);
  if (response) return response;

  const hostname = normalizeHost(data.hostname);
  const problem = customDomainProblem(hostname);
  if (problem) return badRequest(problem, { hostname: problem });

  const result = await addDomain({
    restaurantId: ctx.restaurant.id,
    hostname,
    surface: data.surface,
  });

  if (!result.ok) {
    // Says nothing about who holds it. The unique index is across all tenants,
    // so "already connected" would otherwise confirm another restaurant uses
    // that name.
    return fail(
      409,
      'conflict',
      'That domain is already connected. If it is yours, remove it first or use a different subdomain.',
    );
  }

  return ok(
    {
      status: 'added',
      domain: {
        id: result.row.id,
        hostname: result.row.hostname,
        surface: result.row.surface,
        verified: false,
        isPrimary: result.row.isPrimary,
        record: verificationRecord(result.row.hostname, result.row.verificationToken),
      },
    },
    { status: 201 },
  );
});
