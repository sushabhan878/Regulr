/** Where the landing page and its Get started form may answer. */
import { headers } from 'next/headers';
import { platformDomain, platformHost } from '@/lib/hostnames';
import { HOST_ROLE_HEADER } from '@/lib/tenant-headers';

/**
 * The bare platform domain, local development, and a deployment with no
 * platform domain yet. Never a restaurant's own address.
 */
export async function landingAllowedHere(): Promise<boolean> {
  const role = (await headers()).get(HOST_ROLE_HEADER);
  if (role === 'platform' || role === 'local') return true;
  return !platformDomain();
}

/** The sample restaurant's menu, for the "See a live demo" button. */
export function demoMenuUrl(): string {
  const host = platformHost(process.env.DEMO_RESTAURANT_SLUG || 'demo', 'menu');
  return host ? `https://${host}` : '/';
}

/**
 * A landing-page link. On the bare domain middleware maps `/` and `/signup`
 * onto /landing; anywhere else (local development, workers.dev) the pages are
 * reached at /landing itself.
 */
export async function landingHref(path: '/' | '/signup' | `/#${string}`): Promise<string> {
  const onPlatform = (await headers()).get(HOST_ROLE_HEADER) === 'platform';
  if (onPlatform) return path;
  return path === '/' ? '/landing' : path.startsWith('/#') ? `/landing${path.slice(1)}` : `/landing${path}`;
}
